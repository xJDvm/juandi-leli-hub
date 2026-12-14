/**
 * Worker de la app: sirve la PWA (dist/) y la API en /api.
 *
 * - Los archivos estáticos los entrega Cloudflare directo (binding ASSETS); las rutas de la app
 *   que no son archivos devuelven index.html (single-page-application en wrangler.jsonc).
 * - Solo /api/* pasa por este código (run_worker_first).
 * - Toda ruta de /api exige la cookie de sesión, salvo las de entrar. Las peticiones que cambian
 *   algo deben venir de la propia app (mismo origen).
 */
import { handleApi, type Env as DataEnv } from './api'
import { handleAuth } from './auth'
import { getSession } from './session'
import { sendPush } from './push'
import { renewPushSubscription, sendReminders } from './shared'

export interface Env extends DataEnv {
  ASSETS: Fetcher
  /** Token para enviar avisos push sin sesión (POST /api/push/admin). Sin él, la ruta no existe. */
  PUSH_ADMIN_TOKEN?: string
}

const PUBLIC = new Set(['/api/auth/login', '/api/auth/passkey/login/options', '/api/auth/passkey/login/verify'])

const json = (data: unknown, status: number) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

async function sha256(s: string) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
}

/** Envía un aviso a una persona con un token en vez de sesión (para pruebas y mantenimiento). */
async function pushAdmin(request: Request, env: Env): Promise<Response> {
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  if (!env.PUSH_ADMIN_TOKEN || !crypto.subtle.timingSafeEqual(await sha256(given), await sha256(env.PUSH_ADMIN_TOKEN))) {
    return json({ error: 'Sin sesión' }, 401)
  }
  const b = ((await request.json().catch(() => ({}))) ?? {}) as { user?: unknown; title?: unknown; body?: unknown; url?: unknown }
  if (typeof b.user !== 'string' || typeof b.title !== 'string' || !b.title) return json({ error: 'Faltan user y title' }, 400)
  const body = typeof b.body === 'string' ? b.body.slice(0, 300) : undefined
  const url = typeof b.url === 'string' && b.url.startsWith('/') && !b.url.startsWith('//') ? b.url : '/'
  const sent = await sendPush(env, [b.user], 'added', { title: b.title.slice(0, 100), body, url, tag: 'admin' })
  return json({ ok: true, statuses: sent }, 200)
}

async function api(request: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  if (url.pathname === '/api/push/admin' && request.method === 'POST') return pushAdmin(request, env)
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.headers.get('origin') !== url.origin) {
    return json({ error: 'Origen no permitido' }, 403)
  }
  // El service worker renueva su suscripción push sin sesión (la autoriza el endpoint anterior, que es secreto).
  if (url.pathname === '/api/push/renew' && request.method === 'POST') return renewPushSubscription(request, env)
  const session = PUBLIC.has(url.pathname) ? null : await getSession(env, request)
  if (!session && !PUBLIC.has(url.pathname)) return json({ error: 'Sin sesión' }, 401)

  const parts = url.pathname.slice('/api/'.length).split('/').filter(Boolean).map(decodeURIComponent)
  if (parts[0] === 'auth') return handleAuth(request, env, parts.slice(1).join('/'), session)
  return handleApi(request, env, ctx, parts, session!.user)
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try {
        return await api(request, env, ctx, url)
      } catch (e) {
        console.error(e)
        return json({ error: 'Error interno' }, 500)
      }
    }
    return env.ASSETS.fetch(request)
  },
  // Recordatorios de fechas especiales (cron de wrangler.jsonc).
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(sendReminders(env).then((n) => console.log(`recordatorios enviados: ${n}`)))
  },
} satisfies ExportedHandler<Env>
