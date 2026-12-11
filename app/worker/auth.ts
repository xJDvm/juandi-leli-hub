/**
 * Login propio de la app.
 *
 *   GET    /api/auth/me                         → { user, passkeys }        (con sesión)
 *   POST   /api/auth/login                      { password }  (la contraseña dice quién es)
 *   POST   /api/auth/logout
 *   POST   /api/auth/passkey/register/options   → { challengeId, options }  (con sesión)
 *   POST   /api/auth/passkey/register/verify    { challengeId, response }   (con sesión)
 *   POST   /api/auth/passkey/login/options      → { challengeId, options }
 *   POST   /api/auth/passkey/login/verify       { challengeId, response }
 *   DELETE /api/auth/passkey/:id                                             (con sesión)
 */
import { COUPLE } from '../couple.config'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import {
  clearFailures,
  clientIp,
  createSession,
  destroySession,
  DUMMY_HASH,
  fromB64url,
  isBlocked,
  recordFailure,
  saveChallenge,
  takeChallenge,
  toB64url,
  USERS,
  verifyPassword,
  type AuthEnv,
  type Session,
  type UserId,
} from './session'

const NAMES: Record<UserId, string> = COUPLE.people

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })

const TOO_MANY = () => json({ error: 'Demasiados intentos. Espera 15 minutos.' }, 429)

async function body(request: Request): Promise<Record<string, unknown>> {
  try {
    const b = await request.json()
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Nombre del dispositivo a partir del navegador, solo para reconocer cada passkey. */
function deviceLabel(ua: string): string {
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua)) return 'iPad'
  if (/Android/.test(ua)) return 'Android'
  if (/Macintosh/.test(ua)) return 'Mac'
  if (/Windows/.test(ua)) return 'Windows'
  return 'Dispositivo'
}

async function me(env: AuthEnv, user: UserId) {
  const { results } = await env.DB.prepare(
    'SELECT id, label, created_at, last_used_at FROM passkeys WHERE user_id = ? ORDER BY created_at',
  )
    .bind(user)
    .all<{ id: string; label: string | null; created_at: number; last_used_at: number | null }>()
  return {
    user,
    passkeys: results.map((p) => ({ id: p.id, label: p.label, createdAt: p.created_at, lastUsedAt: p.last_used_at })),
  }
}

/** `path` es la ruta sin /api/auth/: "login", "passkey/login/options"… */
export async function handleAuth(request: Request, env: AuthEnv, path: string, session: Session | null): Promise<Response> {
  const method = request.method
  const url = new URL(request.url)
  const rpID = url.hostname
  const origin = url.origin
  const ip = clientIp(request)

  // ----- Sesión -----
  if (path === 'me' && method === 'GET') return json(await me(env, session!.user))

  if (path === 'logout' && method === 'POST') {
    return json({ ok: true }, 200, { 'set-cookie': await destroySession(env, request, session) })
  }

  // ----- Contraseña -----
  if (path === 'login' && method === 'POST') {
    const b = await body(request)
    const password = typeof b.password === 'string' ? b.password.slice(0, 200) : ''
    if (!password) return json({ error: 'Escribe tu contraseña' }, 400)
    if (await isBlocked(env, ip)) return TOO_MANY()
    // Se prueba contra las dos personas (siempre ambas, para tardar lo mismo).
    const { results } = await env.DB.prepare('SELECT id, password_hash FROM users').all<{ id: UserId; password_hash: string }>()
    const rows = USERS.map((u) => results.find((r) => r.id === u))
    const checks = await Promise.all(rows.map((r) => verifyPassword(password, r?.password_hash ?? DUMMY_HASH)))
    const matches = USERS.filter((_, i) => checks[i] && rows[i])
    if (matches.length !== 1) {
      await recordFailure(env, ip)
      return json({ error: 'Contraseña incorrecta' }, 401)
    }
    const user = matches[0]
    await clearFailures(env, ip, user)
    const cookie = await createSession(env, request, user, 'password')
    return json(await me(env, user), 200, { 'set-cookie': cookie })
  }

  // ----- Passkeys: registrar (con sesión) -----
  if (path === 'passkey/register/options' && method === 'POST') {
    const user = session!.user
    const { results } = await env.DB.prepare('SELECT id, transports FROM passkeys WHERE user_id = ?')
      .bind(user)
      .all<{ id: string; transports: string }>()
    const options = await generateRegistrationOptions({
      rpName: COUPLE.appName,
      rpID,
      userName: NAMES[user],
      userDisplayName: NAMES[user],
      userID: new TextEncoder().encode(user),
      attestationType: 'none',
      excludeCredentials: results.map((p) => ({ id: p.id, transports: JSON.parse(p.transports) })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    })
    const challengeId = await saveChallenge(env, options.challenge, 'register', user)
    return json({ challengeId, options })
  }

  if (path === 'passkey/register/verify' && method === 'POST') {
    const user = session!.user
    const b = await body(request)
    const ch = await takeChallenge(env, b.challengeId, 'register')
    if (!ch || ch.user !== user) return json({ error: 'El reto venció, intenta de nuevo' }, 400)
    let verification
    try {
      verification = await verifyRegistrationResponse({
        response: b.response as RegistrationResponseJSON,
        expectedChallenge: ch.challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: false,
      })
    } catch (e) {
      return json({ error: `No se pudo verificar la passkey: ${(e as Error).message}` }, 400)
    }
    if (!verification.verified) return json({ error: 'No se pudo verificar la passkey' }, 400)
    const { credential } = verification.registrationInfo
    await env.DB.prepare(
      'INSERT INTO passkeys (id, user_id, public_key, counter, transports, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        credential.id,
        user,
        toB64url(credential.publicKey),
        credential.counter,
        JSON.stringify(credential.transports ?? []),
        deviceLabel(request.headers.get('user-agent') ?? ''),
        Date.now(),
      )
      .run()
    return json(await me(env, user))
  }

  // ----- Passkeys: entrar (sin sesión) -----
  if (path === 'passkey/login/options' && method === 'POST') {
    if (await isBlocked(env, ip)) return TOO_MANY()
    const options = await generateAuthenticationOptions({ rpID, userVerification: 'preferred' })
    const challengeId = await saveChallenge(env, options.challenge, 'login', null)
    return json({ challengeId, options })
  }

  if (path === 'passkey/login/verify' && method === 'POST') {
    if (await isBlocked(env, ip)) return TOO_MANY()
    const b = await body(request)
    const response = b.response as AuthenticationResponseJSON | undefined
    const ch = await takeChallenge(env, b.challengeId, 'login')
    if (!ch || !response || typeof response.id !== 'string') return json({ error: 'El reto venció, intenta de nuevo' }, 400)
    const pk = await env.DB.prepare('SELECT id, user_id, public_key, counter, transports FROM passkeys WHERE id = ?')
      .bind(response.id)
      .first<{ id: string; user_id: UserId; public_key: string; counter: number; transports: string }>()
    if (!pk) {
      await recordFailure(env, ip)
      return json({ error: 'Esta passkey ya no está registrada. Entra con tu contraseña.' }, 401)
    }
    let verification
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: ch.challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: {
          id: pk.id,
          publicKey: fromB64url(pk.public_key),
          counter: pk.counter,
          transports: JSON.parse(pk.transports),
        },
        requireUserVerification: false,
      })
    } catch (e) {
      await recordFailure(env, ip, pk.user_id)
      return json({ error: `No se pudo verificar la passkey: ${(e as Error).message}` }, 401)
    }
    if (!verification.verified) {
      await recordFailure(env, ip, pk.user_id)
      return json({ error: 'No se pudo verificar la passkey' }, 401)
    }
    await env.DB.prepare('UPDATE passkeys SET counter = ?, last_used_at = ? WHERE id = ?')
      .bind(verification.authenticationInfo.newCounter, Date.now(), pk.id)
      .run()
    const cookie = await createSession(env, request, pk.user_id, 'passkey')
    return json(await me(env, pk.user_id), 200, { 'set-cookie': cookie })
  }

  const del = path.match(/^passkey\/([A-Za-z0-9_-]{1,1400})$/)
  if (del && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM passkeys WHERE id = ? AND user_id = ?').bind(del[1], session!.user).run()
    return json(await me(env, session!.user))
  }

  return json({ error: 'No encontrado' }, 404)
}
