import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { COUPLE } from './couple.config.ts'

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export default defineConfig({
  plugins: [
    react(),
    // Pone el nombre de la app (couple.config.ts) en <title>.
    { name: 'app-name', transformIndexHtml: (html: string) => html.replaceAll('%APP_NAME%', escapeHtml(COUPLE.appName)) },
    VitePWA({
      // Al haber versión nueva la app muestra un aviso (src/components/UpdatePrompt.tsx)
      // y se actualiza cuando la tocas, en vez de esperar a que la cierres.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: COUPLE.appName,
        short_name: COUPLE.shortName,
        description: COUPLE.description,
        lang: 'es',
        theme_color: '#150c0c',
        background_color: '#150c0c',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Avisos push (public/push-sw.js).
        importScripts: ['push-sw.js'],
        navigateFallback: '/index.html',
        // /api siempre va a la red
        navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://image.tmdb.org' || url.origin === 'https://upload.wikimedia.org',
            handler: 'CacheFirst',
            options: {
              cacheName: 'posters',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: ({ url }) =>
              url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fonts' },
          },
        ],
      },
    }),
  ],
})
