/*
 * Actualización forzada, una sola vez por dispositivo: esta versión no espera a que toquen
 * "Actualizar", toma el control y recarga lo que esté abierto. La marca queda en Cache Storage,
 * así que los siguientes deploys vuelven a avisar como siempre (UpdatePrompt).
 */
const FORCED = { cache: 'forced-update', key: '/__forced-update/snow' }

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(FORCED.cache)
      if (await cache.match(FORCED.key)) return
      // Sin versión anterior es una instalación nueva: no hay nada que forzar.
      const updating = !!self.registration.active
      await cache.put(FORCED.key, new Response(updating ? 'pending' : 'done'))
      if (updating) await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(FORCED.cache)
      const mark = await cache.match(FORCED.key)
      if (!mark || (await mark.text()) !== 'pending') return
      await cache.put(FORCED.key, new Response('done'))
      await self.clients.claim()
      // Sin await: la recarga espera a que termine esta activación.
      for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url).catch(() => {})
    })(),
  )
})

/* Notificaciones push: se importa dentro del service worker que genera vite-plugin-pwa. */
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Notificación', {
      body: data.body || '',
      tag: data.tag || undefined,
      renotify: !!data.tag,
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      data: { url: data.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin)
  // Solo se abren rutas de la propia app.
  const url = target.origin === self.location.origin ? target.href : self.location.origin + '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          return client.focus().then((c) => (c && 'navigate' in c ? c.navigate(url) : c))
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})

// El navegador puede rotar la suscripción en cualquier momento (sobre todo iOS/Chrome). Se renueva aquí,
// sin sesión: el servidor la autoriza por el endpoint anterior.
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      const old = event.oldSubscription
      const key = (old && old.options && old.options.applicationServerKey) || (event.newSubscription && event.newSubscription.options.applicationServerKey)
      const sub = event.newSubscription || (key ? await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }) : null)
      if (!sub || !old) return
      await fetch('/api/push/renew', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ oldEndpoint: old.endpoint, subscription: sub.toJSON() }),
      })
    })().catch(() => {}),
  )
})
