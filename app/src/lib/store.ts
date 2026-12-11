import { useSyncExternalStore } from 'react'
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import type { Expense, Gift, ListItem, LoveNote, Moment, Movie, Person, Photo, Place, Quote, SpecialDate, Wheel } from './types'

/**
 * Store global, local primero.
 * - Siempre guarda una copia en localStorage: la app abre al instante y sin conexión.
 * - Si existe la API de Cloudflare (/api), cada cambio entra a una cola ("outbox") que se envía
 *   en orden; si no hay internet se reintenta después. Cada 20 s (y al volver a la app) se
 *   descargan los datos del servidor, así ven los cambios del otro.
 * - En `npm run dev` sin wrangler no hay API: la app funciona solo en local con datos de ejemplo.
 * - Login propio: la contraseña identifica a la persona y enseguida se crea una passkey; desde
 *   entonces se entra con Face ID. La sesión vence a los 30 min sin uso (máximo 12 h).
 *   Aquí solo se guarda quién entró y si este dispositivo tiene passkey.
 */

export interface Passkey {
  id: string
  label: string | null
  createdAt: number
  lastUsedAt: number | null
}

export interface Me {
  user: Person
  passkeys: Passkey[]
}

export interface Data {
  movies: Movie[]
  quotes: Quote[]
  wheels: Wheel[]
  dates: SpecialDate[]
  places: Place[]
  list: ListItem[]
  moments: Moment[]
  photos: Photo[]
  gifts: Gift[]
  expenses: Expense[]
  notes: LoveNote[]
}
/** Tablas que se sincronizan por la cola (las fotos van directo, ver lib/photos.ts). */
type Table = Exclude<keyof Data, 'photos'>
type Row = Data[Table][number]
type Op = { kind: 'put'; table: Table; id: string; body: Row } | { kind: 'del'; table: Table; id: string }
const TABLE_KEYS: (keyof Data)[] = ['movies', 'quotes', 'wheels', 'dates', 'places', 'list', 'moments', 'photos', 'gifts', 'expenses', 'notes']
const emptyData = (): Data => ({ movies: [], quotes: [], wheels: [], dates: [], places: [], list: [], moments: [], photos: [], gifts: [], expenses: [], notes: [] })

interface State extends Data {
  backend: 'unknown' | 'api' | 'local'
  pending: number
  error: string | null
  auth: 'unknown' | 'in' | 'out'
  me: Me | null
  /** Recién entró con contraseña en un dispositivo sin passkey: se le pide crear una. */
  offerPasskey: boolean
  /** Aviso breve abajo ("Película borrada · Deshacer"). */
  toast: Toast | null
}

export interface Toast {
  id: number
  text: string
  undo?: () => void
}

const CACHE_KEY = 'lj:data:v1'
const OUTBOX_KEY = 'lj:outbox:v1'
const ME_KEY = 'lj:me:v1'
/** Quién tiene passkey en este dispositivo: así el login abre Face ID directo. */
const DEVICE_KEY = 'lj:passkey:v1'

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

const cached = load<Partial<Data>>(CACHE_KEY)
let outbox: Op[] = load<Op[]>(OUTBOX_KEY) ?? []
const cachedMe = load<Me>(ME_KEY)

let state: State = {
  ...emptyData(),
  ...cached,
  backend: 'unknown',
  pending: outbox.length,
  error: null,
  // Siempre se confirma con el servidor antes de mostrar nada (la sesión pudo vencer).
  auth: 'unknown',
  me: cachedMe,
  offerPasskey: false,
  toast: null,
}

const listeners = new Set<() => void>()

function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  const data = Object.fromEntries(TABLE_KEYS.map((k) => [k, state[k]]))
  localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** El selector debe devolver una referencia estable (un campo del estado), no un arreglo nuevo. */
export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state))
}

// ---------- Red ----------
class NoBackend extends Error {}

class Unauthorized extends Error {}

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`/api/${path}`, {
    ...init,
    headers: { 'content-type': 'application/json' },
    credentials: 'same-origin',
  })
  // Sin Functions (vite dev) llega index.html en vez de JSON.
  if (!res.headers.get('content-type')?.includes('application/json')) throw new NoBackend()
  const data = await res.json()
  if (res.status === 401 && !path.startsWith('auth/')) throw new Unauthorized()
  if (!res.ok) throw new Error(data?.error ?? `Error ${res.status}`)
  return data
}

/** La cookie venció o la borraron: se pide entrar de nuevo, sin perder los cambios pendientes. */
function signedOut() {
  localStorage.removeItem(ME_KEY)
  set({ auth: 'out', me: null })
}

function saveOutbox() {
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox))
  set({ pending: outbox.length })
}

/** Aplica sobre los datos del servidor los cambios que aún no se han enviado. */
function applyOps(data: Data, ops: Op[]): Data {
  const tables = emptyData()
  for (const k of TABLE_KEYS) (tables[k] as Row[]) = [...((data[k] as Row[] | undefined) ?? [])]
  for (const op of ops) {
    const list = tables[op.table] as Row[]
    const i = list.findIndex((x) => x.id === op.id)
    if (op.kind === 'del') {
      if (i >= 0) list.splice(i, 1)
    } else if (i >= 0) list[i] = op.body
    else if (op.table === 'wheels') list.push(op.body)
    else list.unshift(op.body)
  }
  return tables
}

let flushing: Promise<void> | null = null

async function flush() {
  if (state.backend === 'local') return
  while (outbox.length) {
    const op = outbox[0]
    const path = `${op.table}/${op.id}`
    try {
      if (op.kind === 'put') await api(path, { method: 'PUT', body: JSON.stringify(op.body) })
      else await api(path, { method: 'DELETE' })
    } catch (e) {
      if (e instanceof NoBackend) {
        outbox = []
        saveOutbox()
        set({ backend: 'local' })
        return
      }
      if (e instanceof TypeError) return // sin internet: se reintenta luego
      if (e instanceof Unauthorized) {
        signedOut()
        return
      }
      // El servidor rechazó el cambio: se descarta para no bloquear la cola.
      set({ error: (e as Error).message })
    }
    outbox.shift()
    saveOutbox()
  }
}

/** En desarrollo sin API, arranca con datos de ejemplo (no se incluyen en producción). */
async function loadDevSeed() {
  if (!import.meta.env.DEV || state.movies.length || state.quotes.length) return
  const seed = await import('./seed')
  set({
    movies: seed.seedMovies,
    quotes: seed.seedQuotes,
    wheels: seed.seedWheels,
    dates: seed.seedDates,
    places: seed.seedPlaces,
    ...seed.seedShared(),
  })
}

export async function sync() {
  if (state.backend === 'local' || state.auth === 'out') return
  if (flushing) return flushing
  flushing = (async () => {
    await flush()
    try {
      const merged = applyOps((await api('data')) as Data, outbox)
      set({ ...merged, backend: 'api', auth: 'in' })
    } catch (e) {
      if (e instanceof NoBackend) {
        set({ backend: 'local', auth: 'in' })
        await loadDevSeed()
      } else if (e instanceof Unauthorized) signedOut()
      else if (e instanceof TypeError && state.auth === 'unknown') set({ auth: cachedMe ? 'in' : 'out' }) // sin internet
      else if (!(e instanceof TypeError)) set({ error: (e as Error).message })
    }
  })().finally(() => {
    flushing = null
  })
  return flushing
}

function enqueue(op: Op) {
  if (state.backend === 'local') return
  outbox.push(op)
  saveOutbox()
  void sync()
}

let started = false
export function startSync() {
  if (started) return
  started = true
  void sync().then(() => state.auth === 'in' && state.backend === 'api' && void refreshMe())
  setInterval(() => document.visibilityState === 'visible' && void sync(), 20_000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void sync())
  window.addEventListener('online', () => void sync())
}

// ---------- Películas ----------
export function newMovie(partial: Partial<Movie> & { title: string }): Movie {
  return {
    id: crypto.randomUUID(),
    status: 'por_ver',
    seenBefore: 'nadie',
    watchedOn: null,
    place: null,
    ratingJuandi: null,
    ratingLeli: null,
    recommendedBy: [],
    notes: null,
    posterUrl: null,
    tmdbId: null,
    year: null,
    overview: null,
    createdAt: new Date().toISOString(),
    ...partial,
  }
}

export function saveMovie(input: Movie) {
  const exists = state.movies.some((m) => m.id === input.id)
  const movie = withAuthor(input, exists)
  set({ movies: exists ? state.movies.map((m) => (m.id === movie.id ? movie : m)) : [movie, ...state.movies] })
  enqueue({ kind: 'put', table: 'movies', id: movie.id, body: movie })
}

export function deleteMovie(id: string) {
  const old = state.movies.find((m) => m.id === id)
  set({ movies: state.movies.filter((m) => m.id !== id) })
  enqueue({ kind: 'del', table: 'movies', id })
  if (old) notify('Película borrada', () => saveMovie(old))
}

// ---------- Frases ----------
export function saveQuote(input: Quote) {
  const exists = state.quotes.some((q) => q.id === input.id)
  const quote = withAuthor(input, exists)
  set({ quotes: exists ? state.quotes.map((q) => (q.id === quote.id ? quote : q)) : [quote, ...state.quotes] })
  enqueue({ kind: 'put', table: 'quotes', id: quote.id, body: quote })
}

export function deleteQuote(id: string) {
  const old = state.quotes.find((q) => q.id === id)
  set({ quotes: state.quotes.filter((q) => q.id !== id) })
  enqueue({ kind: 'del', table: 'quotes', id })
  if (old) notify('Frase borrada', () => saveQuote(old))
}

// ---------- Ruedas de la ruleta ----------
export function saveWheel(wheel: Wheel) {
  const exists = state.wheels.some((w) => w.id === wheel.id)
  set({ wheels: exists ? state.wheels.map((w) => (w.id === wheel.id ? wheel : w)) : [...state.wheels, wheel] })
  enqueue({ kind: 'put', table: 'wheels', id: wheel.id, body: wheel })
}

export function deleteWheel(id: string) {
  const old = state.wheels.find((w) => w.id === id)
  set({ wheels: state.wheels.filter((w) => w.id !== id) })
  enqueue({ kind: 'del', table: 'wheels', id })
  if (old) notify('Ruleta borrada', () => saveWheel(old))
}

// ---------- Fechas especiales ----------
export function saveDate(input: SpecialDate) {
  const exists = state.dates.some((x) => x.id === input.id)
  const d = withAuthor(input, exists)
  set({ dates: exists ? state.dates.map((x) => (x.id === d.id ? d : x)) : [d, ...state.dates] })
  enqueue({ kind: 'put', table: 'dates', id: d.id, body: d })
}

export function deleteDate(id: string) {
  const old = state.dates.find((x) => x.id === id)
  set({ dates: state.dates.filter((x) => x.id !== id) })
  enqueue({ kind: 'del', table: 'dates', id })
  if (old) notify('Fecha borrada', () => saveDate(old))
}

// ---------- Lugares ----------
export function newPlace(partial: Partial<Place> & { name: string }): Place {
  return {
    id: crypto.randomUUID(),
    kind: 'restaurante',
    status: 'por_ir',
    area: null,
    link: null,
    visitedOn: null,
    ratingJuandi: null,
    ratingLeli: null,
    recommendedBy: [],
    notes: null,
    createdAt: new Date().toISOString(),
    ...partial,
  }
}

export function savePlace(input: Place) {
  const exists = state.places.some((x) => x.id === input.id)
  const p = withAuthor(input, exists)
  set({ places: exists ? state.places.map((x) => (x.id === p.id ? p : x)) : [p, ...state.places] })
  enqueue({ kind: 'put', table: 'places', id: p.id, body: p })
}

export function deletePlace(id: string) {
  const old = state.places.find((x) => x.id === id)
  set({ places: state.places.filter((x) => x.id !== id) })
  enqueue({ kind: 'del', table: 'places', id })
  if (old) notify('Lugar borrado', () => savePlace(old))
}

// ---------- Tablas nuevas (genérico) ----------
type Item<T extends Table> = Data[T][number]

function upsert<T extends Table>(table: T, input: Item<T>, atEnd = false) {
  const list = state[table] as Item<T>[]
  const exists = list.some((x) => x.id === input.id)
  const item = 'createdBy' in input || table === 'gifts' || table === 'notes' ? input : withAuthor(input as Item<T> & { createdBy?: Person | null }, exists)
  const next = exists ? list.map((x) => (x.id === item.id ? item : x)) : atEnd ? [...list, item] : [item, ...list]
  set({ [table]: next } as Partial<State>)
  enqueue({ kind: 'put', table, id: item.id, body: item as Row })
  return item
}

function remove<T extends Table>(table: T, id: string, text?: string, restore?: (old: Item<T>) => void) {
  const list = state[table] as Item<T>[]
  const old = list.find((x) => x.id === id)
  set({ [table]: list.filter((x) => x.id !== id) } as Partial<State>)
  enqueue({ kind: 'del', table, id })
  if (old && text) notify(text, () => (restore ?? ((o: Item<T>) => upsert(table, o)))(old))
}

export const saveListItem = (item: ListItem) => upsert('list', item)
export const deleteListItem = (id: string) => remove('list', id, 'Borrado de la lista')
export function toggleListItem(item: ListItem) {
  const done = !item.done
  upsert('list', { ...item, done, doneAt: done ? new Date().toISOString() : null, doneBy: done ? currentUser() : null })
  if (done) notify(`Tachaste “${item.text}”`, () => upsert('list', { ...item, done: false, doneAt: null, doneBy: null }))
}
export function clearDoneItems() {
  const done = state.list.filter((x) => x.done)
  done.forEach((x) => remove('list', x.id))
  notify(done.length === 1 ? '1 tachada borrada' : `${done.length} tachadas borradas`, () => done.forEach((x) => upsert('list', x)))
}

export const saveMoment = (m: Moment) => upsert('moments', m)
export const deleteMoment = (id: string) => remove('moments', id, 'Recuerdo borrado')

export const saveGift = (g: Gift) => upsert('gifts', g)
export const deleteGift = (id: string) => remove('gifts', id, 'Idea borrada')

export const saveExpense = (e: Expense) => upsert('expenses', e)
export const deleteExpense = (id: string) => remove('expenses', id, 'Gasto borrado')

export function sendLoveNote(text: string) {
  const me = currentUser()
  if (!me) return
  upsert('notes', {
    id: crypto.randomUUID(),
    text,
    from: me,
    to: me === 'juandi' ? 'leli' : 'juandi',
    readAt: null,
    createdAt: new Date().toISOString(),
  })
}
export const markNoteRead = (n: LoveNote) => upsert('notes', { ...n, readAt: new Date().toISOString() })

// ---------- Fotos (no pasan por la cola: necesitan internet) ----------
export function addPhotoLocal(photo: Photo) {
  set({ photos: [...state.photos, photo] })
}
export function removePhotoLocal(id: string) {
  set({ photos: state.photos.filter((p) => p.id !== id) })
}
export const getState = () => state

// ---------- Avisos con deshacer ----------
let toastTimer = 0

export function notify(text: string, undo?: () => void) {
  window.clearTimeout(toastTimer)
  const id = Date.now()
  set({ toast: { id, text, undo } })
  toastTimer = window.setTimeout(() => state.toast?.id === id && set({ toast: null }), 5000)
}

export function dismissToast() {
  window.clearTimeout(toastTimer)
  set({ toast: null })
}

/** Quien está usando la app (en desarrollo sin login, nadie). */
export const currentUser = () => state.me?.user ?? null

/** A lo nuevo se le pone el autor localmente; el servidor guarda el suyo con la sesión. */
function withAuthor<T extends { createdBy?: Person | null }>(item: T, exists: boolean): T {
  return exists || item.createdBy !== undefined ? item : { ...item, createdBy: currentUser() }
}

export function clearError() {
  set({ error: null })
}

// ---------- Sesión ----------
export const passkeysSupported = () => browserSupportsWebAuthn()

function signedIn(me: Me, offerPasskey = false) {
  localStorage.setItem(ME_KEY, JSON.stringify(me))
  set({ auth: 'in', me, offerPasskey, error: null })
  void sync()
}

export async function refreshMe() {
  try {
    const me = (await api('auth/me')) as Me
    localStorage.setItem(ME_KEY, JSON.stringify(me))
    set({ me })
  } catch {
    // sin internet o sesión vencida: lo resuelve sync()
  }
}

export const deviceHasPasskey = () => !!localStorage.getItem(DEVICE_KEY)

export async function login(password: string) {
  const me = (await api('auth/login', { method: 'POST', body: JSON.stringify({ password }) })) as Me
  signedIn(me, passkeysSupported() && localStorage.getItem(DEVICE_KEY) !== me.user)
}

/** Pasa de "el usuario canceló" a null, para no mostrarlo como error. */
const cancelled = (e: unknown) => e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError')

export async function loginWithPasskey(): Promise<boolean> {
  const { challengeId, options } = await api('auth/passkey/login/options', { method: 'POST' })
  let response
  try {
    response = await startAuthentication({ optionsJSON: options })
  } catch (e) {
    if (cancelled(e)) return false
    throw e
  }
  let me: Me
  try {
    me = (await api('auth/passkey/login/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId, response }),
    })) as Me
  } catch (e) {
    localStorage.removeItem(DEVICE_KEY) // la passkey ya no sirve: que entre con contraseña y cree otra
    throw e
  }
  localStorage.setItem(DEVICE_KEY, me.user)
  signedIn(me)
  return true
}

export async function registerPasskey(): Promise<boolean> {
  const { challengeId, options } = await api('auth/passkey/register/options', { method: 'POST' })
  let response
  try {
    response = await startRegistration({ optionsJSON: options })
  } catch (e) {
    if (cancelled(e)) return false
    if (e instanceof Error && e.name === 'InvalidStateError') {
      // Este dispositivo ya tenía una passkey de esta persona: sirve igual.
      if (state.me) localStorage.setItem(DEVICE_KEY, state.me.user)
      set({ offerPasskey: false })
      return true
    }
    throw e
  }
  const me = (await api('auth/passkey/register/verify', {
    method: 'POST',
    body: JSON.stringify({ challengeId, response }),
  })) as Me
  localStorage.setItem(ME_KEY, JSON.stringify(me))
  localStorage.setItem(DEVICE_KEY, me.user)
  set({ me, offerPasskey: false })
  return true
}

export async function removePasskey(id: string) {
  const me = (await api(`auth/passkey/${encodeURIComponent(id)}`, { method: 'DELETE' })) as Me
  localStorage.setItem(ME_KEY, JSON.stringify(me))
  set({ me })
}

export function dismissPasskeyOffer() {
  set({ offerPasskey: false })
}

/** Cierra sesión y borra la copia local (el teléfono puede no ser solo de ustedes). */
export async function logout() {
  try {
    await api('auth/logout', { method: 'POST' })
  } catch {
    // aunque falle la red, se borra todo localmente
  }
  outbox = []
  localStorage.removeItem(OUTBOX_KEY)
  localStorage.removeItem(ME_KEY)
  localStorage.removeItem(CACHE_KEY)
  // DEVICE_KEY se conserva: la próxima vez Face ID se abre solo (y pide la cara de esa persona).
  state = { ...state, ...emptyData(), toast: null, pending: 0, auth: 'out', me: null, offerPasskey: false }
  listeners.forEach((l) => l())
}
