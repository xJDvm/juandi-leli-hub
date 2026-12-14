/**
 * Web Push sin dependencias (WebCrypto del Worker).
 *  - VAPID (RFC 8292): un JWT ES256 firmado con la clave privada del servidor.
 *  - Cifrado del mensaje aes128gcm (RFC 8291 + RFC 8188).
 * En iPhone solo funciona con la app instalada en la pantalla de inicio (iOS 16.4+).
 */

export interface PushEnv {
  DB: D1Database
  VAPID_PUBLIC?: string
  VAPID_PRIVATE_JWK?: string
  /** Contacto del remitente (mailto: o https://), lo exige el estándar VAPID. */
  VAPID_SUBJECT?: string
}

export interface PushMessage {
  title: string
  body?: string
  /** Ruta de la app que se abre al tocar la notificación. */
  url?: string
  /** Las notificaciones con el mismo tag se reemplazan en vez de acumularse. */
  tag?: string
}

export type PushKind = 'added' | 'reminders'

const enc = new TextEncoder()

const b64url = (bytes: Uint8Array) => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const fromB64url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of parts) {
    out.set(p, i)
    i += p.length
  }
  return out
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8))
}

/** Cifra el contenido para una suscripción (RFC 8291). Exportada para las pruebas. */
export async function encryptPayload(payload: Uint8Array, p256dh: string, authSecret: string, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const uaPublic = fromB64url(p256dh)
  const auth = fromB64url(authSecret)
  const local = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const asPublic = new Uint8Array((await crypto.subtle.exportKey('raw', local.publicKey)) as ArrayBuffer)
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey } as SubtleCryptoDeriveKeyAlgorithm, local.privateKey, 256))

  const ikm = await hkdf(auth, ecdh, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32)
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12)

  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  // Un solo registro: el contenido y el delimitador 0x02 de "último registro".
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(payload, new Uint8Array([2]))))

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length)
  header.set(salt, 0)
  new DataView(header.buffer).setUint32(16, 4096)
  header[20] = asPublic.length
  header.set(asPublic, 21)
  return concat(header, cipher)
}

const signingKeys = new Map<string, Promise<CryptoKey>>()

/** JWT de VAPID para el servicio de push de esa suscripción (FCM, Apple, Mozilla…). */
export async function vapidAuth(env: PushEnv, endpoint: string) {
  const jwk = env.VAPID_PRIVATE_JWK!
  if (!signingKeys.has(jwk)) {
    signingKeys.set(jwk, crypto.subtle.importKey('jwk', JSON.parse(jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']))
  }
  const key = await signingKeys.get(jwk)!
  const head = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = b64url(
    enc.encode(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: Math.floor(Date.now() / 1000) + 12 * 3600,
        sub: env.VAPID_SUBJECT || 'mailto:admin@example.com',
      }),
    ),
  )
  // WebCrypto entrega la firma ECDSA ya en formato r||s, el que pide JWT.
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${claims}`)))
  return `vapid t=${head}.${claims}.${b64url(sig)}, k=${env.VAPID_PUBLIC}`
}

/** Servicios de push conocidos: el Worker no hace fetch a cualquier URL que le manden. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/]

export function validEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return false
  try {
    const u = new URL(endpoint)
    return u.protocol === 'https:' && PUSH_HOSTS.some((h) => h.test(u.hostname))
  } catch {
    return false
  }
}

interface SubRow {
  endpoint: string
  user: string
  p256dh: string
  auth: string
  prefs: string
}

async function sendOne(env: PushEnv, sub: SubRow, msg: PushMessage) {
  const body = await encryptPayload(enc.encode(JSON.stringify(msg)), sub.p256dh, sub.auth)
  const headers: Record<string, string> = {
    authorization: await vapidAuth(env, sub.endpoint),
    'content-encoding': 'aes128gcm',
    'content-type': 'application/octet-stream',
    ttl: String(24 * 3600),
    urgency: 'normal',
  }
  // Topic: si aún no se entregó, un mensaje nuevo con el mismo tema reemplaza al anterior.
  // Apple (BadWebPushTopic) exige un valor base64url válido: se usa un hash corto y estable del tag.
  if (msg.tag) headers.topic = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(msg.tag))).slice(0, 16))
  const res = await fetch(sub.endpoint, { method: 'POST', headers, body })
  // 404/410: la suscripción ya no existe (desinstalaron la app o quitaron el permiso).
  if (res.status === 404 || res.status === 410) {
    await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?1').bind(sub.endpoint).run()
  } else if (!res.ok) {
    console.error('push', res.status, await res.text().catch(() => ''))
  }
  return res.status
}

/** Envía a todos los dispositivos de esas personas que tengan activado ese tipo de aviso. */
export async function sendPush(env: PushEnv, users: string[], kind: PushKind, msg: PushMessage) {
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC || !users.length) return []
  const { results } = await env.DB.prepare(
    `SELECT * FROM push_subscriptions WHERE user IN (${users.map((_, i) => `?${i + 1}`).join(',')})`,
  )
    .bind(...users)
    .all<SubRow>()
  const subs = results.filter((s) => {
    try {
      return (JSON.parse(s.prefs) as Record<string, boolean>)[kind] !== false
    } catch {
      return true
    }
  })
  return Promise.all(subs.map((s) => sendOne(env, s, msg).catch((e) => (console.error('push', e), 0))))
}
