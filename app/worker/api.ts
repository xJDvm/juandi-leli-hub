/**
 * API de datos de la pareja (Worker + D1).
 * La sesión ya la validó worker/index.ts: aquí solo llegan las dos personas de la instancia.
 *
 *   GET    /api/data           → { movies, quotes, wheels, dates, places }
 *   PUT    /api/movies/:id     → crea o actualiza
 *   DELETE /api/movies/:id
 *   PUT    /api/quotes/:id
 *   DELETE /api/quotes/:id
 *   PUT    /api/wheels/:id     → ruedas de la ruleta { name, options[] }
 *   DELETE /api/wheels/:id
 *   PUT    /api/dates/:id      → fechas especiales
 *   DELETE /api/dates/:id
 *   PUT    /api/places/:id     → lugares por visitar
 *   DELETE /api/places/:id
 *   GET    /api/tmdb?q=titulo → búsqueda en TMDB (el token queda en el servidor)
 *   …y lo de worker/shared.ts (lista, recuerdos, fotos, regalos, notas, push).
 */
import { otherOf, PERSON_IDS, type PersonId } from '../shared/people'
import { date, httpUrl, ID, internalError, json, notFound, num, oneOf, rating, readJson, str, type Row } from './http'
import { addedPush, deletePhotosOf, handleShared, sharedData, sharedQueries, type SharedEnv } from './shared'
import { sendPush } from './push'
import { searchPosters } from './posters'

export interface Env extends SharedEnv {
  TMDB_TOKEN?: string
}

const STATUS = ['por_ver', 'viendo', 'vista'] as const
const SEEN = ['nadie', ...PERSON_IDS, 'ambos'] as const
const AUTHORS = [...PERSON_IDS, 'ambos'] as const
const DATE_KINDS = ['aniversario', 'cumple', 'plan', 'otro'] as const
const PLACE_KINDS = ['restaurante', 'cafe', 'bar', 'paseo', 'viaje', 'otro'] as const
const PLACE_STATUS = ['por_ir', 'fuimos'] as const

/** Quién la recomendó: arreglo JSON de personas, sin repetidos ni valores desconocidos. */
const recommendedBy = (v: unknown) =>
  JSON.stringify(Array.isArray(v) ? [...new Set(v.filter((p): p is PersonId => (PERSON_IDS as readonly unknown[]).includes(p)))] : [])

const movieFromRow = (r: Row) => ({
  id: r.id,
  title: r.title,
  status: r.status,
  seenBefore: r.seen_before,
  watchedOn: r.watched_on,
  place: r.place,
  ratingP1: r.rating_p1,
  ratingP2: r.rating_p2,
  recommendedBy: JSON.parse((r.recommended_by as string) || '[]'),
  notes: r.notes,
  posterUrl: r.poster_url,
  tmdbId: r.tmdb_id,
  year: r.year,
  overview: r.overview,
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

const quoteFromRow = (r: Row) => ({
  id: r.id,
  text: r.text,
  saidBy: r.said_by,
  saidOn: r.said_on,
  context: r.context,
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

async function searchTmdb(env: Env, query: string) {
  if (query.trim().length < 2) return json({ results: [], source: env.TMDB_TOKEN ? 'tmdb' : 'wikipedia' })
  try {
    return json(await searchPosters(env.TMDB_TOKEN, query, env.VAPID_SUBJECT))
  } catch (e) {
    console.error(e)
    return json({ error: 'No se pudo buscar' }, 502)
  }
}

async function putMovie(db: D1Database, id: string, b: Row, user: PersonId) {
  const title = str(b.title, 300)
  if (!title) return json({ error: 'Falta el título' }, 400)
  const now = new Date().toISOString()
  await db
    .prepare(
      `INSERT INTO movies (id, title, status, seen_before, watched_on, place, rating_p1, rating_p2,
         recommended_by, notes, poster_url, tmdb_id, year, overview, created_at, updated_at, created_by)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title, status = excluded.status, seen_before = excluded.seen_before,
         watched_on = excluded.watched_on, place = excluded.place, rating_p1 = excluded.rating_p1,
         rating_p2 = excluded.rating_p2, recommended_by = excluded.recommended_by, notes = excluded.notes,
         poster_url = excluded.poster_url, tmdb_id = excluded.tmdb_id, year = excluded.year,
         overview = excluded.overview, updated_at = excluded.updated_at`,
    )
    .bind(
      id,
      title,
      oneOf(b.status, STATUS, 'por_ver'),
      oneOf(b.seenBefore, SEEN, 'nadie'),
      date(b.watchedOn),
      str(b.place, 100),
      rating(b.ratingP1),
      rating(b.ratingP2),
      recommendedBy(b.recommendedBy),
      str(b.notes, 5000),
      str(b.posterUrl, 500),
      num(b.tmdbId),
      num(b.year),
      str(b.overview, 3000),
      str(b.createdAt, 40) ?? now,
      now,
      user,
    )
    .run()
  return json({ ok: true, updatedAt: now })
}

async function putQuote(db: D1Database, id: string, b: Row, user: PersonId) {
  const text = str(b.text, 1000)
  if (!text) return json({ error: 'Falta la frase' }, 400)
  const now = new Date().toISOString()
  await db
    .prepare(
      `INSERT INTO quotes (id, text, said_by, said_on, context, created_at, updated_at, created_by)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
       ON CONFLICT(id) DO UPDATE SET
         text = excluded.text, said_by = excluded.said_by, said_on = excluded.said_on,
         context = excluded.context, updated_at = excluded.updated_at`,
    )
    .bind(id, text, oneOf(b.saidBy, AUTHORS, null), date(b.saidOn), str(b.context, 500), str(b.createdAt, 40) ?? now, now, user)
    .run()
  return json({ ok: true, updatedAt: now })
}

const wheelFromRow = (r: Row) => ({
  id: r.id,
  name: r.name,
  options: JSON.parse((r.options as string) || '[]'),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

async function putWheel(db: D1Database, id: string, b: Row) {
  const name = str(b.name, 80)
  if (!name) return json({ error: 'Falta el nombre' }, 400)
  const options = Array.isArray(b.options)
    ? [...new Set(b.options.map((o) => str(o, 80)).filter((o): o is string => !!o))].slice(0, 40)
    : []
  const now = new Date().toISOString()
  await db
    .prepare(
      `INSERT INTO wheels (id, name, options, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, options = excluded.options, updated_at = excluded.updated_at`,
    )
    .bind(id, name, JSON.stringify(options), str(b.createdAt, 40) ?? now, now)
    .run()
  return json({ ok: true, updatedAt: now })
}

const dateFromRow = (r: Row) => ({
  id: r.id,
  title: r.title,
  date: r.date,
  kind: r.kind,
  repeats: !!r.repeats,
  notes: r.notes,
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

async function putDate(db: D1Database, id: string, b: Row, user: PersonId) {
  const title = str(b.title, 120)
  const d = date(b.date)
  if (!title || !d) return json({ error: 'Falta el nombre o la fecha' }, 400)
  const now = new Date().toISOString()
  await db
    .prepare(
      `INSERT INTO special_dates (id, title, date, kind, repeats, notes, created_at, updated_at, created_by)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, date = excluded.date, kind = excluded.kind,
         repeats = excluded.repeats, notes = excluded.notes, updated_at = excluded.updated_at`,
    )
    .bind(id, title, d, oneOf(b.kind, DATE_KINDS, 'otro'), b.repeats === false ? 0 : 1, str(b.notes, 2000), str(b.createdAt, 40) ?? now, now, user)
    .run()
  return json({ ok: true, updatedAt: now })
}

const placeFromRow = (r: Row) => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  status: r.status,
  area: r.area,
  link: r.link,
  visitedOn: r.visited_on,
  ratingP1: r.rating_p1,
  ratingP2: r.rating_p2,
  recommendedBy: JSON.parse((r.recommended_by as string) || '[]'),
  notes: r.notes,
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

async function putPlace(db: D1Database, id: string, b: Row, user: PersonId) {
  const name = str(b.name, 160)
  if (!name) return json({ error: 'Falta el nombre' }, 400)
  const now = new Date().toISOString()
  await db
    .prepare(
      `INSERT INTO places (id, name, kind, status, area, link, visited_on, rating_p1, rating_p2,
         recommended_by, notes, created_at, updated_at, created_by)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, kind = excluded.kind, status = excluded.status,
         area = excluded.area, link = excluded.link, visited_on = excluded.visited_on,
         rating_p1 = excluded.rating_p1, rating_p2 = excluded.rating_p2,
         recommended_by = excluded.recommended_by, notes = excluded.notes, updated_at = excluded.updated_at`,
    )
    .bind(
      id,
      name,
      oneOf(b.kind, PLACE_KINDS, 'otro'),
      oneOf(b.status, PLACE_STATUS, 'por_ir'),
      str(b.area, 120),
      httpUrl(b.link),
      date(b.visitedOn),
      rating(b.ratingP1),
      rating(b.ratingP2),
      recommendedBy(b.recommendedBy),
      str(b.notes, 5000),
      str(b.createdAt, 40) ?? now,
      now,
      user,
    )
    .run()
  return json({ ok: true, updatedAt: now })
}

type Put = (db: D1Database, id: string, b: Row, user: PersonId) => Promise<Response>

/** Recurso de la URL → tabla y función que guarda. */
const RESOURCES: Record<string, { table: string; put: Put }> = {
  movies: { table: 'movies', put: putMovie },
  quotes: { table: 'quotes', put: putQuote },
  wheels: { table: 'wheels', put: (db, id, b) => putWheel(db, id, b) },
  dates: { table: 'special_dates', put: putDate },
  places: { table: 'places', put: putPlace },
}

/** Fotos de cada registro (owner "<tipo>:<id>"); una película además puede tener portada propia ("poster:<id>"). */
const PHOTO_OWNER: Record<string, string> = { movies: 'movie', places: 'place', dates: 'date' }

/** `parts` es la ruta sin /api: ["movies", ":id"], ["data"]… */
export async function handleApi(request: Request, env: Env, ctx: ExecutionContext, parts: string[], user: PersonId): Promise<Response> {
  const [resource, id] = parts
  const method = request.method

  try {
    if (resource === 'data' && method === 'GET') {
      const [movies, quotes, wheels, dates, places, ...rest] = await env.DB.batch([
        env.DB.prepare('SELECT * FROM movies'),
        env.DB.prepare('SELECT * FROM quotes'),
        env.DB.prepare('SELECT * FROM wheels ORDER BY created_at'),
        env.DB.prepare('SELECT * FROM special_dates'),
        env.DB.prepare('SELECT * FROM places'),
        ...sharedQueries(env.DB, user),
      ])
      return json({
        ...sharedData(rest),
        movies: (movies.results as Row[]).map(movieFromRow),
        quotes: (quotes.results as Row[]).map(quoteFromRow),
        wheels: (wheels.results as Row[]).map(wheelFromRow),
        dates: (dates.results as Row[]).map(dateFromRow),
        places: (places.results as Row[]).map(placeFromRow),
      })
    }

    const shared = await handleShared(request, env, ctx, parts, user)
    if (shared) return shared

    if (resource === 'tmdb' && method === 'GET') {
      return searchTmdb(env, new URL(request.url).searchParams.get('q') ?? '')
    }

    if (resource && Object.hasOwn(RESOURCES, resource) && id && ID.test(id)) {
      const { table, put } = RESOURCES[resource]
      if (method === 'PUT') {
        const body = await readJson(request)
        if (!body) return json({ error: 'JSON inválido' }, 400)
        const isNew = !(await env.DB.prepare(`SELECT 1 FROM ${table} WHERE id = ?1`).bind(id).first())
        const res = await put(env.DB, id, body, user)
        // Las ruedas de la ruleta no avisan (addedPush devuelve null).
        const push = isNew && res.ok ? addedPush(resource, body, user) : null
        if (push) ctx.waitUntil(sendPush(env, [otherOf(user)], 'added', push))
        return res
      }
      if (method === 'DELETE') {
        await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?1`).bind(id).run()
        if (PHOTO_OWNER[resource]) await deletePhotosOf(env, `${PHOTO_OWNER[resource]}:${id}`)
        if (resource === 'movies') await deletePhotosOf(env, `poster:${id}`)
        return json({ ok: true })
      }
    }

    return notFound()
  } catch (e) {
    return internalError(e)
  }
}
