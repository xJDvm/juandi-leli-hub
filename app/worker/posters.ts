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

async function tmdb(token: string, q: string): Promise<PosterResult[]> {
  const url = new URL('https://api.themoviedb.org/3/search/movie')
  url.searchParams.set('query', q)
  url.searchParams.set('language', 'es-MX')
  url.searchParams.set('include_adult', 'false')
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error(`TMDB ${res.status}`)
  const data = (await res.json()) as {
    results: { id: number; title: string; release_date?: string; overview?: string; poster_path?: string | null }[]
  }
  return data.results.slice(0, 6).map((r) => ({
    tmdbId: r.id,
    title: r.title,
    year: r.release_date ? Number(r.release_date.slice(0, 4)) : null,
    overview: r.overview || null,
    posterUrl: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : null,
  }))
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
  const key = new Request(`https://posters.cache/${source}/${encodeURIComponent(norm(q))}`)
  const cache = caches.default
  const hit = await cache.match(key)
  if (hit) return { results: (await hit.json()) as PosterResult[], source }
  const results = token ? await tmdb(token, q) : await wikipedia(q, contact)
  await cache.put(key, new Response(JSON.stringify(results), { headers: { 'cache-control': 'public, max-age=2592000', 'content-type': 'application/json' } }))
  return { results, source }
}
