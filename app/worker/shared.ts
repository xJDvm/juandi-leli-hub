/**
 * Lo nuevo de "Nosotros": lista compartida, recuerdos, fotos (R2), ideas de regalo privadas,
 * gastos, notas "pensé en ti", suscripciones push y los recordatorios diarios (cron).
 *
 *   PUT/DELETE /api/list/:id       lista compartida
 *   PUT/DELETE /api/moments/:id    recuerdos (línea de tiempo)
 *   PUT/DELETE /api/gifts/:id      ideas de regalo (solo las ve y cambia quien las escribió)
 *   PUT/DELETE /api/expenses/:id   gastos
 *   PUT        /api/notes/:id      nota "pensé en ti" (crearla, o marcarla leída quien la recibe)
 *   POST       /api/photos/:id     multipart { owner, width, height, full, thumb }
 *   GET        /api/photos/:id/(full|thumb)
 *   DELETE     /api/photos/:id
 *   GET        /api/push/key       clave pública VAPID
 *   PUT        /api/push           { subscription, prefs } → guarda este dispositivo
 *   POST       /api/push/remove    { endpoint }
 *   POST       /api/push/test
 */
import { COUPLE } from '../couple.config'
import { sendPush, validEndpoint, type PushEnv } from './push'

export interface SharedEnv extends PushEnv {
  PHOTOS: R2Bucket
}

type Row = Record<string, unknown>

export const PEOPLE = ['juandi', 'leli']
export const NAME: Record<string, string> = COUPLE.people
export const other = (user: string) => (user === 'juandi' ? 'leli' : 'juandi')

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

export const str = (v: unknown, max = 2000): string | null =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null
export const date = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
const oneOf = (v: unknown, allowed: string[], fallback: string) => (typeof v === 'string' && allowed.includes(v) ? v : fallback)
const httpUrl = (v: unknown): string | null => {
  const s = str(v, 500)
  return s && /^https?:\/\//i.test(s) ? s : null
}
const created = (b: Row, now: string) => str(b.createdAt, 40) ?? now

// ---------- Lectura ----------
export const listFromRow = (r: Row) => ({
  id: r.id,
  text: r.text,
  done: !!r.done,
  doneAt: r.done_at,
  doneBy: r.done_by,
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
})

export const momentFromRow = (r: Row) => ({
  id: r.id,
  title: r.title,
  happenedOn: r.happened_on,
  notes: r.notes,
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
})

export const photoFromRow = (r: Row) => ({
  id: r.id,
  owner: r.owner,
  width: r.width,
  height: r.height,
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
})

export const giftFromRow = (r: Row) => ({
  id: r.id,
  title: r.title,
  link: r.link,
  price: r.price,
  status: r.status,
  notes: r.notes,
  createdAt: r.created_at,
})

export const expenseFromRow = (r: Row) => ({
  id: r.id,
  title: r.title,
  amount: r.amount,
  paidBy: r.paid_by,
  split: r.split,
  kind: r.kind,
  spentOn: r.spent_on,
  notes: r.notes,
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
})

export const noteFromRow = (r: Row) => ({
  id: r.id,
  text: r.text,
  from: r.from_user,
  to: r.to_user,
  readAt: r.read_at,
  createdAt: r.created_at,
})

/** Lo que /api/data agrega para estas tablas. Los regalos solo de quien pregunta. */
export function sharedQueries(db: D1Database, user: string) {
  return [
    db.prepare('SELECT * FROM list_items'),
    db.prepare('SELECT * FROM moments'),
    db.prepare('SELECT * FROM photos ORDER BY created_at'),
    db.prepare('SELECT * FROM gifts WHERE owner = ?1').bind(user),
    db.prepare('SELECT * FROM expenses'),
    db.prepare('SELECT * FROM love_notes ORDER BY created_at DESC LIMIT 60'),
  ]
}

export function sharedData(results: D1Result[]) {
  const [list, moments, photos, gifts, expenses, notes] = results.map((r) => r.results as Row[])
  return {
    list: list.map(listFromRow),
    moments: moments.map(momentFromRow),
    photos: photos.map(photoFromRow),
    gifts: gifts.map(giftFromRow),
    expenses: expenses.map(expenseFromRow),
    notes: notes.map(noteFromRow),
  }
}

// ---------- Escritura ----------
/** Devuelve el aviso para el otro si el registro es nuevo, o null. */
type PutResult = { res: Response; push?: { title: string; body?: string; url: string; tag?: string } | null }

async function exists(db: D1Database, table: string, id: string) {
  return !!(await db.prepare(`SELECT 1 FROM ${table} WHERE id = ?1`).bind(id).first())
}

async function putList(db: D1Database, id: string, b: Row, user: string): Promise<PutResult> {
  const text = str(b.text, 200)
  if (!text) return { res: json({ error: 'Falta el texto' }, 400) }
  const isNew = !(await exists(db, 'list_items', id))
  const now = new Date().toISOString()
  const done = b.done === true
  await db
    .prepare(
      `INSERT INTO list_items (id, text, done, done_at, done_by, created_by, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
       ON CONFLICT(id) DO UPDATE SET text = excluded.text, done = excluded.done,
         done_at = excluded.done_at, done_by = excluded.done_by, updated_at = excluded.updated_at`,
    )
    .bind(id, text, done ? 1 : 0, done ? (str(b.doneAt, 40) ?? now) : null, done ? user : null, user, created(b, now), now)
    .run()
  return {
    res: json({ ok: true, updatedAt: now }),
    push: isNew ? { title: `${NAME[user]} agregó a la lista`, body: text, url: '/lista', tag: 'lista' } : null,
  }
}

async function putMoment(db: D1Database, id: string, b: Row, user: string): Promise<PutResult> {
  const title = str(b.title, 160)
  const on = date(b.happenedOn)
  if (!title || !on) return { res: json({ error: 'Falta el título o la fecha' }, 400) }
  const isNew = !(await exists(db, 'moments', id))
  const now = new Date().toISOString()
  await db
    .prepare(
      `INSERT INTO moments (id, title, happened_on, notes, created_by, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, happened_on = excluded.happened_on,
         notes = excluded.notes, updated_at = excluded.updated_at`,
    )
    .bind(id, title, on, str(b.notes, 5000), user, created(b, now), now)
    .run()
  return {
    res: json({ ok: true, updatedAt: now }),
    push: isNew ? { title: `${NAME[user]} guardó un recuerdo`, body: title, url: '/historia', tag: 'recuerdo' } : null,
  }
}

const GIFT_STATUS = ['idea', 'comprado', 'dado']

async function putGift(db: D1Database, id: string, b: Row, user: string): Promise<PutResult> {
  const title = str(b.title, 160)
  if (!title) return { res: json({ error: 'Falta la idea' }, 400) }
  const now = new Date().toISOString()
  // Si el id ya es de la otra persona, no se toca (WHERE en el upsert).
  await db
    .prepare(
      `INSERT INTO gifts (id, owner, title, link, price, status, notes, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, link = excluded.link, price = excluded.price,
         status = excluded.status, notes = excluded.notes, updated_at = excluded.updated_at
       WHERE gifts.owner = excluded.owner`,
    )
    .bind(id, user, title, httpUrl(b.link), str(b.price, 40), oneOf(b.status, GIFT_STATUS, 'idea'), str(b.notes, 3000), created(b, now), now)
    .run()
  return { res: json({ ok: true, updatedAt: now }) }
}

const money = (n: number) => `$${Math.round(n).toLocaleString(COUPLE.moneyLocale)}`

async function putExpense(db: D1Database, id: string, b: Row, user: string): Promise<PutResult> {
  const title = str(b.title, 160)
  const amount = typeof b.amount === 'number' && Number.isFinite(b.amount) ? Math.round(b.amount) : 0
  const on = date(b.spentOn)
  if (!title || amount <= 0 || amount > 1e10 || !on) return { res: json({ error: 'Falta el concepto, el valor o la fecha' }, 400) }
  const isNew = !(await exists(db, 'expenses', id))
  const now = new Date().toISOString()
  const kind = oneOf(b.kind, ['gasto', 'abono'], 'gasto')
  const paidBy = oneOf(b.paidBy, PEOPLE, user)
  await db
    .prepare(
      `INSERT INTO expenses (id, title, amount, paid_by, split, kind, spent_on, notes, created_by, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, amount = excluded.amount, paid_by = excluded.paid_by,
         split = excluded.split, kind = excluded.kind, spent_on = excluded.spent_on, notes = excluded.notes,
         updated_at = excluded.updated_at`,
    )
    .bind(id, title, amount, paidBy, kind === 'abono' ? 'otro' : oneOf(b.split, ['mitad', 'otro'], 'mitad'), kind, on, str(b.notes, 2000), user, created(b, now), now)
    .run()
  return {
    res: json({ ok: true, updatedAt: now }),
    push: isNew
      ? {
          title: kind === 'abono' ? `${NAME[user]} registró un pago` : `${NAME[user]} anotó un gasto`,
          body: `${title} · ${money(amount)}`,
          url: '/gastos',
          tag: 'gastos',
        }
      : null,
  }
}

async function putNote(db: D1Database, id: string, b: Row, user: string): Promise<PutResult> {
  const row = await db.prepare('SELECT * FROM love_notes WHERE id = ?1').bind(id).first<Row>()
  const now = new Date().toISOString()
  if (row) {
    // Lo único que cambia después: quien la recibió la marca como leída.
    if (row.to_user === user && b.readAt && !row.read_at) {
      await db.prepare('UPDATE love_notes SET read_at = ?2 WHERE id = ?1').bind(id, now).run()
    }
    return { res: json({ ok: true }) }
  }
  const text = str(b.text, 280)
  if (!text) return { res: json({ error: 'Falta el mensaje' }, 400) }
  await db
    .prepare('INSERT INTO love_notes (id, text, from_user, to_user, read_at, created_at) VALUES (?1, ?2, ?3, ?4, NULL, ?5)')
    .bind(id, text, user, other(user), created(b, now))
    .run()
  return { res: json({ ok: true }), push: { title: `${NAME[user]} pensó en ti`, body: text, url: '/', tag: 'nota' } }
}

// ---------- Fotos ----------
const OWNER = /^(movie|place|date|moment|poster):[\w-]{1,64}$/
const MAX_PHOTO = 4 * 1024 * 1024

async function uploadPhoto(env: SharedEnv, id: string, request: Request, user: string) {
  const form = await request.formData().catch(() => null)
  const owner = form?.get('owner')
  const full = form?.get('full')
  const thumb = form?.get('thumb')
  if (typeof owner !== 'string' || !OWNER.test(owner) || !(full instanceof File) || !(thumb instanceof File)) {
    return json({ error: 'Foto inválida' }, 400)
  }
  if (full.size > MAX_PHOTO || thumb.size > MAX_PHOTO || !full.type.startsWith('image/')) return json({ error: 'La foto es muy pesada' }, 413)
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM photos WHERE owner = ?1').bind(owner).first<{ n: number }>()
  if ((count?.n ?? 0) >= 12) return json({ error: 'Máximo 12 fotos por recuerdo' }, 400)
  const meta = { httpMetadata: { contentType: 'image/jpeg' } }
  await Promise.all([env.PHOTOS.put(`${id}/full.jpg`, full.stream(), meta), env.PHOTOS.put(`${id}/thumb.jpg`, thumb.stream(), meta)])
  const now = new Date().toISOString()
  const n = (k: string) => {
    const v = Number(form!.get(k))
    return Number.isFinite(v) && v > 0 ? Math.round(v) : null
  }
  await env.DB.prepare('INSERT OR REPLACE INTO photos (id, owner, width, height, created_by, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(id, owner, n('width'), n('height'), user, now)
    .run()
  return json({ ok: true, photo: { id, owner, width: n('width'), height: n('height'), createdBy: user, createdAt: now } })
}

async function getPhoto(env: SharedEnv, id: string, size: string) {
  if (size !== 'full' && size !== 'thumb') return json({ error: 'No encontrado' }, 404)
  const obj = await env.PHOTOS.get(`${id}/${size}.jpg`)
  if (!obj) return json({ error: 'No encontrado' }, 404)
  return new Response(obj.body, {
    headers: {
      'content-type': 'image/jpeg',
      // Privada (requiere sesión) pero inmutable: el id nunca cambia de imagen.
      'cache-control': 'private, max-age=31536000, immutable',
      etag: obj.httpEtag,
    },
  })
}

// ---------- Push ----------
async function savePushSubscription(env: SharedEnv, b: Row, user: string) {
  const sub = b.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined
  const p256dh = str(sub?.keys?.p256dh, 200)
  const auth = str(sub?.keys?.auth, 100)
  if (!sub || !validEndpoint(sub.endpoint) || !p256dh || !auth) return json({ error: 'Suscripción inválida' }, 400)
  const prefs = (b.prefs ?? {}) as Record<string, unknown>
  const clean = { added: prefs.added !== false, reminders: prefs.reminders !== false }
  await env.DB.prepare(
    `INSERT INTO push_subscriptions (endpoint, user, p256dh, auth, prefs, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT(endpoint) DO UPDATE SET user = excluded.user, p256dh = excluded.p256dh, auth = excluded.auth, prefs = excluded.prefs`,
  )
    .bind(sub.endpoint, user, p256dh, auth, JSON.stringify(clean), new Date().toISOString())
    .run()
  return json({ ok: true, prefs: clean })
}

// ---------- Router ----------
const PUTS: Record<string, (db: D1Database, id: string, b: Row, user: string) => Promise<PutResult>> = {
  list: putList,
  moments: putMoment,
  gifts: putGift,
  expenses: putExpense,
  notes: putNote,
}
const DELETES: Record<string, string> = { list: 'list_items', moments: 'moments', gifts: 'gifts', expenses: 'expenses' }
const ID = /^[\w-]{1,64}$/

/** Devuelve null si la ruta no es de este módulo. */
export async function handleShared(
  request: Request,
  env: SharedEnv,
  ctx: ExecutionContext,
  parts: string[],
  user: string,
): Promise<Response | null> {
  const [resource, id, sub] = parts
  const method = request.method

  if (resource === 'push') {
    if (id === 'key' && method === 'GET') return json({ key: env.VAPID_PUBLIC ?? null })
    if (!id && method === 'PUT') return savePushSubscription(env, ((await request.json().catch(() => ({}))) ?? {}) as Row, user)
    if (id === 'remove' && method === 'POST') {
      const b = ((await request.json().catch(() => ({}))) ?? {}) as Row
      if (typeof b.endpoint === 'string') {
        await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?1 AND user = ?2').bind(b.endpoint, user).run()
      }
      return json({ ok: true })
    }
    if (id === 'test' && method === 'POST') {
      const sent = await sendPush(env, [user], 'added', { title: 'Así se ven los avisos', body: 'Funcionan en este dispositivo.', url: '/', tag: 'prueba' })
      return json({ ok: true, sent: sent.length })
    }
    return json({ error: 'No encontrado' }, 404)
  }

  if (resource === 'photos' && id && ID.test(id)) {
    if (method === 'POST' && !sub) return uploadPhoto(env, id, request, user)
    if (method === 'GET' && sub) return getPhoto(env, id, sub)
    if (method === 'DELETE' && !sub) {
      await env.PHOTOS.delete([`${id}/full.jpg`, `${id}/thumb.jpg`])
      await env.DB.prepare('DELETE FROM photos WHERE id = ?1').bind(id).run()
      return json({ ok: true })
    }
    return json({ error: 'No encontrado' }, 404)
  }

  if (!resource || !Object.hasOwn(PUTS, resource)) return null
  if (!id || !ID.test(id)) return json({ error: 'No encontrado' }, 404)

  if (method === 'PUT') {
    const body = (await request.json().catch(() => null)) as Row | null
    if (!body || typeof body !== 'object') return json({ error: 'JSON inválido' }, 400)
    const { res, push } = await PUTS[resource](env.DB, id, body, user)
    if (push) ctx.waitUntil(sendPush(env, [other(user)], 'added', push))
    return res
  }
  if (method === 'DELETE' && Object.hasOwn(DELETES, resource)) {
    const table = DELETES[resource]
    if (table === 'gifts') await env.DB.prepare('DELETE FROM gifts WHERE id = ?1 AND owner = ?2').bind(id, user).run()
    else await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?1`).bind(id).run()
    // Un recuerdo borrado se lleva sus fotos.
    if (table === 'moments') await deletePhotosOf(env, `moment:${id}`)
    return json({ ok: true })
  }
  return json({ error: 'No encontrado' }, 404)
}

export async function deletePhotosOf(env: SharedEnv, owner: string) {
  const { results } = await env.DB.prepare('SELECT id FROM photos WHERE owner = ?1').bind(owner).all<{ id: string }>()
  if (!results.length) return
  await env.PHOTOS.delete(results.flatMap((r) => [`${r.id}/full.jpg`, `${r.id}/thumb.jpg`]))
  await env.DB.prepare('DELETE FROM photos WHERE owner = ?1').bind(owner).run()
}

// ---------- Recordatorios (cron diario) ----------
const DAY = 86_400_000

/** Hoy en tu zona horaria (COUPLE.utcOffsetHours, sin horario de verano) como fecha UTC a medianoche. */
function todayLocal(now = Date.now()) {
  const d = new Date(now + COUPLE.utcOffsetHours * 3600_000)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

function nextOccurrence(iso: string, repeats: boolean, today: number) {
  const [y, m, d] = iso.split('-').map(Number)
  if (!repeats) return { on: Date.UTC(y, m - 1, d), years: 0 }
  const at = (year: number) => {
    const last = new Date(Date.UTC(year, m, 0)).getUTCDate() // 29 feb en años no bisiestos → 28
    return Date.UTC(year, m - 1, Math.min(d, last))
  }
  const year = new Date(today).getUTCFullYear()
  const on = at(year) >= today ? at(year) : at(year + 1)
  return { on, years: new Date(on).getUTCFullYear() - y }
}

const WHEN: Record<number, string> = { 0: 'Hoy', 1: 'Mañana', 7: 'En una semana' }

export async function sendReminders(env: SharedEnv, now = Date.now()) {
  const today = todayLocal(now)
  const { results } = await env.DB.prepare('SELECT * FROM special_dates').all<Row>()
  let sent = 0
  for (const r of results) {
    const { on, years } = nextOccurrence(r.date as string, !!r.repeats, today)
    const days = Math.round((on - today) / DAY)
    if (!(days in WHEN)) continue
    const key = `date:${r.id}:${new Date(on).toISOString().slice(0, 10)}:${days}`
    // Se anota antes de enviar: si el cron corre dos veces, el segundo no repite.
    const fresh = await env.DB.prepare('INSERT OR IGNORE INTO push_log (key, sent_at) VALUES (?1, ?2)').bind(key, new Date(now).toISOString()).run()
    if (!fresh.meta.changes) continue
    const body =
      r.kind === 'cumple' && years > 0
        ? `Cumple ${years}`
        : r.kind === 'aniversario' && years > 0
          ? `Cumplen ${years} ${years === 1 ? 'año' : 'años'}`
          : (str(r.notes, 120) ?? undefined)
    await sendPush(env, PEOPLE, 'reminders', { title: `${WHEN[days]}: ${r.title}`, body, url: '/nosotros', tag: `fecha-${r.id}` })
    sent++
  }
  // El registro solo necesita unos días de memoria.
  await env.DB.prepare('DELETE FROM push_log WHERE sent_at < ?1').bind(new Date(now - 30 * DAY).toISOString()).run()
  return sent
}

/** Aviso al otro cuando se agrega algo en las tablas de siempre (películas, lugares…). */
export function addedPush(resource: string, b: Row, user: string) {
  const n = NAME[user]
  switch (resource) {
    case 'movies':
      return { title: `${n} agregó una película`, body: str(b.title, 120) ?? undefined, url: '/peliculas', tag: 'peliculas' }
    case 'places':
      return { title: `${n} agregó un lugar`, body: str(b.name, 120) ?? undefined, url: '/lugares', tag: 'lugares' }
    case 'dates':
      return { title: `${n} agregó una fecha`, body: str(b.title, 120) ?? undefined, url: '/nosotros', tag: 'fechas' }
    case 'quotes':
      return { title: `${n} guardó una frase`, body: str(b.text, 160) ?? undefined, url: '/frases', tag: 'frases' }
    default:
      return null
  }
}
