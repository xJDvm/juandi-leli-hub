import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { IconSpark } from './icons'

/** Cada cuánto preguntar al servidor si hay versión nueva mientras la app está abierta. */
const CHECK_EVERY = 30 * 60 * 1000

/**
 * Aviso de "Nueva versión disponible".
 *
 * Tras un deploy, el service worker nuevo se descarga pero queda en espera; aquí se avisa y,
 * al tocar "Actualizar", toma el control y la app se recarga ya con lo nuevo. En iPhone la PWA
 * casi nunca se cierra de verdad, así que también se busca la versión nueva al volver a ella.
 */
export function UpdatePrompt() {
  const [reg, setReg] = useState<ServiceWorkerRegistration | null>(null)
  const [updating, setUpdating] = useState(false)
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, r) => r && setReg(r),
  })

  useEffect(() => {
    if (!reg) return
    const check = () => {
      if (!navigator.onLine || reg.installing) return
      reg.update().catch(() => {})
    }
    const onVisible = () => document.visibilityState === 'visible' && check()
    const timer = window.setInterval(check, CHECK_EVERY)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reg])

  if (!needRefresh) return null

  return (
    <div className="update-prompt" role="alert">
      <span className="update-ico">
        <IconSpark />
      </span>
      <span className="update-text">
        <strong>Nueva versión disponible</strong>
        <span>Toca actualizar para verla</span>
      </span>
      <button className="update-later" onClick={() => setNeedRefresh(false)} aria-label="Más tarde">
        Luego
      </button>
      <button
        className="btn update-go"
        disabled={updating}
        onClick={() => {
          setUpdating(true)
          void updateServiceWorker(true)
          // Si la página no estaba controlada por el service worker (p. ej. la primera visita),
          // no llega el aviso de "ya controla": recarga igual para mostrar lo nuevo.
          window.setTimeout(() => window.location.reload(), 2500)
        }}
      >
        {updating ? 'Actualizando…' : 'Actualizar'}
      </button>
    </div>
  )
}
