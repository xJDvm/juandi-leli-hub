/**
 * Notificaciones push en este dispositivo.
 * iPhone: solo funcionan con la app instalada ("Agregar a inicio") y iOS 16.4 o superior.
 */
import { apiFetch } from './http'
import { STORAGE } from './storage'

export interface PushPrefs {
  added: boolean
  reminders: boolean
}

export type PushState = 'unsupported' | 'install' | 'denied' | 'off' | 'on'

const PREFS_KEY = STORAGE.pushPrefs

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function localPrefs(): PushPrefs {
  try {
    return { added: true, reminders: true, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') }
  } catch {
    return { added: true, reminders: true }
  }
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function registration() {
  return navigator.serviceWorker.getRegistration() ?? null
}

export async function pushState(): Promise<PushState> {
  if (!supported()) return isIOS() && !isStandalone() ? 'install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await registration()
  const sub = await reg?.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}

const keyBytes = (b64: string) => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

async function post(path: string, method: string, body?: unknown) {
  const res = await apiFetch(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? `Error ${res.status}`)
  return data
}

/** Debe llamarse desde un toque (iOS solo pide permiso así). */
export async function enablePush(prefs = localPrefs()) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error(permission === 'denied' ? 'Bloqueaste los avisos. Actívalos en Ajustes.' : 'No se activaron los avisos.')
  const reg = (await registration()) ?? (await navigator.serviceWorker.ready)
  const { key } = (await post('push/key', 'GET')) as { key: string | null }
  if (!key) throw new Error('El servidor aún no tiene avisos configurados.')
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
  await post('push', 'PUT', { subscription: sub.toJSON(), prefs })
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
}

export async function updatePushPrefs(prefs: PushPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  const sub = await (await registration())?.pushManager.getSubscription()
  if (sub) await post('push', 'PUT', { subscription: sub.toJSON(), prefs })
}

export async function disablePush() {
  const sub = await (await registration())?.pushManager.getSubscription()
  if (!sub) return
  await post('push/remove', 'POST', { endpoint: sub.endpoint }).catch(() => {})
  await sub.unsubscribe()
}

export const testPush = () => post('push/test', 'POST')

/** Al abrir la app con sesión: si el dispositivo tiene suscripción, la vuelve a registrar (por si el servidor la perdió). */
export async function resyncPush() {
  try {
    if (!supported() || Notification.permission !== 'granted') return
    const sub = await (await registration())?.pushManager.getSubscription()
    if (sub) await post('push', 'PUT', { subscription: sub.toJSON(), prefs: localPrefs() })
  } catch {
    // sin red o sin sesión: se reintenta la próxima vez
  }
}
