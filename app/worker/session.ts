/** Contraseñas, sesiones, retos de passkey y límite de intentos (sobre D1). */

import type { PersonId } from '../shared/people'

export interface AuthEnv {
  DB: D1Database
}

/**
 * Nombre de la cookie de sesión. En HTTPS lleva el prefijo __Host- (el navegador exige Secure,
 * Path=/ y sin Domain, así ningún subdominio puede fijarla ni leerla); en http://localhost no se puede.
 */
const cookieName = (request: Request) => (new URL(request.url).protocol === 'https:' ? '__Host-session' : 'session')
/** Nombre que usaban las versiones anteriores: se sigue aceptando hasta que esas sesiones venzan (12 h). */
const LEGACY_COOKIE = 'lj_session'
const MIN = 60 * 1000
/** Sin usar la app este tiempo, la sesión vence y se vuelve a pedir Face ID. */
export const SESSION_IDLE = 30 * MIN
/** Aunque la usen sin parar, a las 12 h hay que volver a identificarse. */
export const SESSION_MAX = 12 * 60 * MIN

// ---------- base64url ----------
export function toB64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

const randomB64 = (n: number) => toB64url(crypto.getRandomValues(new Uint8Array(n)))

async function sha256(text: string): Promise<string> {
  return toB64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
}

// ---------- Contraseñas (PBKDF2-SHA256; 100 000 es el máximo que permite Workers) ----------
async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return new Uint8Array(bits)
}

/** Compara en tiempo constante para no filtrar información por la duración. */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, iter, salt, hash] = stored.split('$')
  if (algo !== 'pbkdf2-sha256' || !iter || !salt || !hash) return false
  const derived = await pbkdf2(password, fromB64url(salt), Number(iter))
  return sameBytes(derived, fromB64url(hash))
}

/** Hash de relleno para que un usuario sin contraseña tarde lo mismo que uno con contraseña. */
export const DUMMY_HASH = 'pbkdf2-sha256$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

// ---------- Intentos fallidos ----------
const WINDOW = 15 * MIN
const LIMITS = { ip: 10, user: 8 }

export function clientIp(request: Request): string {
  return request.headers.get('cf-connecting-ip') ?? 'local'
}

export async function isBlocked(env: AuthEnv, ip: string, user?: string): Promise<boolean> {
  const since = Date.now() - WINDOW
  await env.DB.prepare('DELETE FROM auth_failures WHERE at < ?').bind(since).run()
  const count = async (key: string) =>
    ((await env.DB.prepare('SELECT COUNT(*) AS n FROM auth_failures WHERE key = ? AND at >= ?').bind(key, since).first<{ n: number }>())?.n ?? 0)
  if ((await count(`ip:${ip}`)) >= LIMITS.ip) return true
  if (user && (await count(`user:${user}`)) >= LIMITS.user) return true
  return false
}

export async function recordFailure(env: AuthEnv, ip: string, user?: string) {
  const now = Date.now()
  const stmts = [env.DB.prepare('INSERT INTO auth_failures (key, at) VALUES (?, ?)').bind(`ip:${ip}`, now)]
  if (user) stmts.push(env.DB.prepare('INSERT INTO auth_failures (key, at) VALUES (?, ?)').bind(`user:${user}`, now))
  await env.DB.batch(stmts)
}

export async function clearFailures(env: AuthEnv, ip: string, user: string) {
  await env.DB.prepare('DELETE FROM auth_failures WHERE key IN (?, ?)').bind(`ip:${ip}`, `user:${user}`).run()
}

// ---------- Sesiones ----------
function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie') ?? ''
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return v.join('=')
  }
  return null
}

function cookie(request: Request, value: string, maxAge: number, name = cookieName(request)): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

/** Crea la sesión y devuelve el encabezado Set-Cookie. */
export async function createSession(env: AuthEnv, request: Request, user: PersonId, method: 'password' | 'passkey') {
  const token = randomB64(32)
  const now = Date.now()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, method, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').bind(
      await sha256(token),
      user,
      method,
      now,
      now + SESSION_IDLE,
    ),
  ])
  return cookie(request, token, SESSION_MAX / 1000)
}

export interface Session {
  user: PersonId
  tokenHash: string
}

/** Lee la sesión de la cookie. Cada uso la extiende otros 30 min, sin pasar de 12 h desde que entró. */
export async function getSession(env: AuthEnv, request: Request): Promise<Session | null> {
  const token = readCookie(request, cookieName(request)) ?? readCookie(request, LEGACY_COOKIE)
  if (!token || token.length > 100) return null
  const tokenHash = await sha256(token)
  const row = await env.DB.prepare('SELECT user_id, created_at, expires_at FROM sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ user_id: PersonId; created_at: number; expires_at: number }>()
  if (!row) return null
  const now = Date.now()
  if (row.expires_at < now) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run()
    return null
  }
  const next = Math.min(now + SESSION_IDLE, row.created_at + SESSION_MAX)
  // Se escribe como mucho una vez por minuto, no en cada petición.
  if (next - row.expires_at > MIN) {
    await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').bind(next, tokenHash).run()
  }
  return { user: row.user_id, tokenHash }
}

/** Borra la sesión y devuelve los Set-Cookie que la eliminan del navegador (también la de nombre antiguo). */
export async function destroySession(env: AuthEnv, request: Request, session: Session | null) {
  if (session) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(session.tokenHash).run()
  return [cookie(request, '', 0), cookie(request, '', 0, LEGACY_COOKIE)]
}

// ---------- Retos WebAuthn ----------
export async function saveChallenge(env: AuthEnv, challenge: string, kind: 'register' | 'login', user: PersonId | null) {
  const id = randomB64(16)
  const now = Date.now()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM auth_challenges WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO auth_challenges (id, challenge, kind, user_id, expires_at) VALUES (?, ?, ?, ?, ?)').bind(
      id,
      challenge,
      kind,
      user,
      now + 5 * 60 * 1000,
    ),
  ])
  return id
}

/** Devuelve el reto y lo borra (un solo uso). */
export async function takeChallenge(env: AuthEnv, id: unknown, kind: 'register' | 'login') {
  if (typeof id !== 'string' || id.length > 64) return null
  const row = await env.DB.prepare('DELETE FROM auth_challenges WHERE id = ? AND kind = ? RETURNING challenge, user_id, expires_at')
    .bind(id, kind)
    .first<{ challenge: string; user_id: PersonId | null; expires_at: number }>()
  if (!row || row.expires_at < Date.now()) return null
  return { challenge: row.challenge, user: row.user_id }
}
