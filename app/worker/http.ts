/** Respuestas y validación de entrada que comparten todas las rutas del Worker. */

export type Row = Record<string, unknown>

const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
}

/** Respuesta JSON. `extra` admite pares repetidos (varios Set-Cookie). */
export function json(data: unknown, status = 200, extra: Record<string, string> | [string, string][] = {}) {
  const headers = new Headers(BASE_HEADERS)
  for (const [k, v] of Array.isArray(extra) ? extra : Object.entries(extra)) headers.append(k, v)
  return new Response(JSON.stringify(data), { status, headers })
}

export const notFound = () => json({ error: 'No encontrado' }, 404)

/** 500 genérico: el detalle va a los logs del Worker, nunca al cliente. */
export function internalError(e: unknown) {
  console.error(e)
  return json({ error: 'Error interno' }, 500)
}

/** Lee un cuerpo JSON que sea objeto; cualquier otra cosa (JSON inválido, arreglos, null) da `null`. */
export async function readJson(request: Request): Promise<Row | null> {
  const b: unknown = await request.json().catch(() => null)
  return b && typeof b === 'object' && !Array.isArray(b) ? (b as Row) : null
}

// ---------- Validadores: entrada desconocida → valor limpio o null ----------
export const str = (v: unknown, max = 2000): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)

export const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** YYYY-MM-DD */
export const date = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)

export function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T
export function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T | null): T | null
export function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T | null): T | null {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback
}

/** 0–5 estrellas (se permiten medias). */
export const rating = (v: unknown): number | null => {
  const n = num(v)
  return n === null ? null : Math.min(5, Math.max(0, n))
}

/** Solo se guardan enlaces http(s): nada de javascript:, data:… */
export const httpUrl = (v: unknown): string | null => {
  const s = str(v, 500)
  return s && /^https?:\/\//i.test(s) ? s : null
}

/** Los ids los genera la app (UUID) o las migraciones ("wheel-comida"). */
export const ID = /^[\w-]{1,64}$/
