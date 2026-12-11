/**
 * Búsqueda de portadas para /api/tmdb.
 *  - Con TMDB_TOKEN: TMDB (títulos y sinopsis en español). Es la mejor opción.
 *  - Sin token: Wikipedia. Se busca en la española (entiende títulos como "Mi primer beso") y se
 *    pasa al artículo en inglés, que tiene el póster. No pide clave, pero Wikipedia limita las
 *    consultas: por eso cada búsqueda queda en caché 30 días.
 */

export interface PosterResult {
  tmdbId: number | null
  title: string
  year: number | null
  overview: string | null
  posterUrl: string | null
}

/** Wikipedia pide identificarse con un User-Agent y un contacto (VAPID_SUBJECT). */
const ua = (contact?: string) => ({ 'user-agent': `CoupleHub/1.0 (open-source personal app; ${contact || 'no contact set'})` })
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

interface TmdbMovie {
  id: number
  title: string
  original_title?: string
  release_date?: string
  overview?: string
  poster_path?: string | null
  popularity?: number
}

const toResult = (r: TmdbMovie): PosterResult => ({
  tmdbId: r.id,
  title: r.title,
  year: r.release_date ? Number(r.release_date.slice(0, 4)) : null,
  overview: r.overview || null,
  posterUrl: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : null,
})

async function tmdbGet<T>(token: string, path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`https://api.themoviedb.org/3/${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error(`TMDB ${res.status}`)
  return (await res.json()) as T
}

const tmdbSearch = (token: string, q: string, language: string) =>
  tmdbGet<{ results: TmdbMovie[] }>(token, 'search/movie', { query: q, language, include_adult: 'false' }).then((d) => d.results)

/**
 * TMDB solo busca por el título oficial de cada idioma, así que una película conocida en
 * Latinoamérica con otro nombre ("La sospecha" = Prisoners) o un error de tipeo ("Prisioners")
 * no aparecen. Por eso, además de buscar en español y en inglés:
 *  1. Wikipedia en español, búsqueda de texto completo: los artículos mencionan los títulos de
 *     cada país. De cada artículo se toma su ficha de Wikidata y de ahí el id de TMDB (P4947).
 *  2. Si nada coincide, la corrección ortográfica de Wikipedia ("¿quisiste decir…?") y se repite.
 */
async function tmdb(token: string, q: string, contact?: string, retry = true): Promise<PosterResult[]> {
  const want = norm(q)
  const [es, en, wikiIds] = await Promise.all([
    tmdbSearch(token, q, 'es-MX'),
    tmdbSearch(token, q, 'en-US'),
    q.length >= 4 ? tmdbIdsFromWikipedia(q, contact).catch(() => [] as number[]) : Promise.resolve([] as number[]),
  ])

  // Nada en TMDB: casi siempre es un error de tipeo. Se corrige antes de mirar Wikipedia.
  if (retry && es.length === 0 && en.length === 0) {
    const fixed = await spellSuggestion(q, contact).catch(() => null)
    if (fixed && norm(fixed) !== want) return tmdb(token, fixed, contact, false)
  }

  // Fusiona por id conservando los datos en español; el mejor puesto de cualquier lista manda.
  const byId = new Map<number, { r: TmdbMovie; rank: number }>()
  es.forEach((r, i) => byId.set(r.id, { r, rank: i }))
  en.forEach((r, i) => {
    const cur = byId.get(r.id)
    if (!cur) byId.set(r.id, { r, rank: i + 0.5 })
    else cur.rank = Math.min(cur.rank, i)
  })

  // Las que encontró Wikipedia y TMDB no: se piden en español y entran justo después de las coincidencias exactas.
  const missing = wikiIds.filter((id) => !byId.has(id)).slice(0, 4)
  const extra = await Promise.all(missing.map((id) => tmdbGet<TmdbMovie>(token, `movie/${id}`, { language: 'es-MX' }).catch(() => null)))
  extra.forEach((r, i) => r && byId.set(r.id, { r, rank: 0.75 + i * 0.1 }))
  for (const id of wikiIds) {
    const cur = byId.get(id)
    if (cur) cur.rank = Math.min(cur.rank, 0.75)
  }

  // Primero los títulos idénticos (en español o el original), los más conocidos antes; luego el orden de TMDB.
  const exact = (r: TmdbMovie) => norm(r.title) === want || norm(r.original_title ?? '') === want
  return [...byId.values()]
    .sort((a, b) => {
      const ea = exact(a.r), eb = exact(b.r)
      if (ea !== eb) return ea ? -1 : 1
      if (ea) return (b.r.popularity ?? 0) - (a.r.popularity ?? 0)
      return a.rank - b.rank
    })
    .slice(0, 8)
    .map(({ r }) => toResult(r))
}

/** Wikipedia en español → Wikidata → id de TMDB (P4947) de las películas que mencionan el título. */
async function tmdbIdsFromWikipedia(q: string, contact?: string): Promise<number[]> {
  const search = (await wikiApi(
    'es',
    { action: 'query', generator: 'search', gsrsearch: `"${q.replace(/"/g, '')}" película`, gsrlimit: '6', prop: 'pageprops', ppprop: 'wikibase_item' },
    contact,
  )) as { query?: { pages?: { index?: number; pageprops?: { wikibase_item?: string } }[] } }
  const qids = (search.query?.pages ?? [])
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => p.pageprops?.wikibase_item)
    .filter((x): x is string => !!x)
  if (!qids.length) return []
  const url = `https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: 'wbgetentities', ids: qids.join('|'), props: 'claims', format: 'json' })}`
  const data = (await (await fetch(url, { headers: ua(contact) })).json()) as {
    entities?: Record<string, { claims?: { P4947?: { mainsnak?: { datavalue?: { value?: string } } }[] } }>
  }
  return qids.map((id) => Number(data.entities?.[id]?.claims?.P4947?.[0]?.mainsnak?.datavalue?.value)).filter((n) => Number.isFinite(n) && n > 0)
}

/** "Prisioners" → "Prisoners", con el corrector de búsqueda de Wikipedia en inglés. */
async function spellSuggestion(q: string, contact?: string): Promise<string | null> {
  const r = (await wikiApi('en', { action: 'query', list: 'search', srsearch: `${q} film`, srlimit: '1', srinfo: 'suggestion' }, contact)) as {
    query?: { searchinfo?: { suggestion?: string } }
  }
  const s = r.query?.searchinfo?.suggestion
  return s ? s.replace(/\s*film$/i, '').trim() || null : null
}

interface WikiPage {
  title: string
  index?: number
  pageprops?: { page_image?: string; 'wikibase-shortdesc'?: string }
  langlinks?: { title: string }[]
}

async function wikiApi(host: 'es' | 'en', params: Record<string, string>, contact?: string) {
  const url = `https://${host}.wikipedia.org/w/api.php?format=json&formatversion=2&${new URLSearchParams(params)}`
  const res = await fetch(url, { headers: ua(contact) })
  const text = await res.text()
  try {
    return JSON.parse(text) as { query?: { pages?: WikiPage[] } }
  } catch {
    throw new Error('Wikipedia no respondió (demasiadas búsquedas). Intenta en un rato.')
  }
}

async function wikipedia(q: string, contact?: string): Promise<PosterResult[]> {
  const props = { prop: 'pageprops', ppprop: 'page_image|wikibase-shortdesc' }
  const [es, en] = await Promise.all([
    wikiApi('es', { action: 'query', generator: 'search', gsrsearch: `${q} película`, gsrlimit: '4', prop: 'langlinks', lllang: 'en' }, contact),
    wikiApi('en', { action: 'query', generator: 'search', gsrsearch: `${q} film`, gsrlimit: '5', ...props }, contact),
  ])
  // Título en español de cada artículo en inglés, para reconocer la coincidencia exacta.
  const esTitle = new Map<string, string>()
  for (const p of (es.query?.pages ?? []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))) {
    const t = p.langlinks?.[0]?.title
    if (t) esTitle.set(t, p.title)
  }
  const fromEs = esTitle.size ? await wikiApi('en', { action: 'query', titles: [...esTitle.keys()].join('|'), redirects: '1', ...props }, contact) : null

  const want = norm(q)
  const seen = new Set<string>()
  const pages = [...(fromEs?.query?.pages ?? []), ...(en.query?.pages ?? []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))]
    .filter((p) => {
      const ok = p.pageprops?.page_image && /film|película|movie/i.test(p.pageprops['wikibase-shortdesc'] ?? '') && !seen.has(p.title)
      seen.add(p.title)
      return ok
    })
    .map((p, i) => {
      const es = esTitle.get(p.title)
      const exact = norm(p.title) === want || (es && norm(es) === want)
      return { p, es, score: (exact ? 0 : 10) + i }
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, 6)
  if (!pages.length) return []

  const files = pages.map(({ p }) => `File:${p.pageprops!.page_image}`)
  const info = (await wikiApi('en', { action: 'query', titles: files.join('|'), prop: 'imageinfo', iiprop: 'url', iiurlwidth: '500' }, contact)) as {
    query?: { pages?: { title: string; imageinfo?: { thumburl?: string }[] }[] }
  }
  const urls = new Map((info.query?.pages ?? []).map((f) => [f.title.replace(/^File:/, '').replace(/ /g, '_'), f.imageinfo?.[0]?.thumburl?.split('?')[0]]))

  return pages.map(({ p, es }) => {
    const desc = p.pageprops?.['wikibase-shortdesc'] ?? ''
    const year = desc.match(/\b(19|20)\d{2}\b/)?.[0]
    return {
      tmdbId: null,
      // Si existe, el título en español (así quedó guardada la película).
      title: (es ?? p.title).replace(/\s*\((?:\d{4} )?(?:film|película)\)$/i, ''),
      year: year ? Number(year) : null,
      overview: null,
      posterUrl: urls.get(p.pageprops!.page_image!.replace(/ /g, '_')) ?? null,
    }
  })
}

/** Busca con caché (Cache API del Worker): Wikipedia castiga las consultas repetidas. */
export async function searchPosters(token: string | undefined, query: string, contact?: string): Promise<{ results: PosterResult[]; source: 'tmdb' | 'wikipedia' }> {
  const q = query.trim().slice(0, 100)
  const source = token ? 'tmdb' : 'wikipedia'
  const key = new Request(`https://posters.cache/v2/${source}/${encodeURIComponent(norm(q))}`)
  const cache = caches.default
  const hit = await cache.match(key)
  if (hit) return { results: (await hit.json()) as PosterResult[], source }
  const results = token ? await tmdb(token, q, contact) : await wikipedia(q, contact)
  await cache.put(key, new Response(JSON.stringify(results), { headers: { 'cache-control': 'public, max-age=2592000', 'content-type': 'application/json' } }))
  return { results, source }
}
