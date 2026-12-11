import { useEffect, useState } from 'react'
import { disablePush, enablePush, localPrefs, pushState, testPush, updatePushPrefs, type PushPrefs, type PushState } from '../lib/push'

/** Activar avisos en este dispositivo y elegir cuáles. */
export function PushSettings() {
  const [state, setState] = useState<PushState | null>(null)
  const [prefs, setPrefs] = useState<PushPrefs>(localPrefs)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void pushState().then(setState)
  }, [])

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
      setState(await pushState())
      if (ok) setMsg(ok)
    } catch (e) {
      setMsg(e instanceof TypeError ? 'Sin conexión.' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const toggle = (k: keyof PushPrefs) => {
    const next = { ...prefs, [k]: !prefs[k] }
    setPrefs(next)
    void run(() => updatePushPrefs(next))
  }

  if (state === null) return null

  return (
    <div className="push-settings">
      {state === 'install' && (
        <p className="muted small">
          En iPhone los avisos solo funcionan con la app instalada: toca Compartir y luego “Agregar a inicio”. Ábrela desde ahí y vuelve aquí.
        </p>
      )}
      {state === 'unsupported' && <p className="muted small">Este navegador no permite avisos.</p>}
      {state === 'denied' && <p className="muted small">Bloqueaste los avisos para esta app. Actívalos en los ajustes del teléfono.</p>}
      {state === 'off' && (
        <button className="btn ghost block" disabled={busy} onClick={() => run(() => enablePush(prefs), 'Listo: te llegarán aquí.')}>
          Activar avisos en este dispositivo
        </button>
      )}
      {state === 'on' && (
        <>
          <label className="switch-row">
            <span>
              <strong>Lo que agrega el otro</strong>
              <small>Películas, lugares, la lista, recuerdos, notas</small>
            </span>
            <input type="checkbox" role="switch" checked={prefs.added} onChange={() => toggle('added')} disabled={busy} />
          </label>
          <label className="switch-row">
            <span>
              <strong>Recordatorios de fechas</strong>
              <small>Una semana antes, el día anterior y el mismo día</small>
            </span>
            <input type="checkbox" role="switch" checked={prefs.reminders} onChange={() => toggle('reminders')} disabled={busy} />
          </label>
          <div className="links" style={{ justifyContent: 'flex-start', marginTop: 4 }}>
            <button className="link" disabled={busy} onClick={() => run(testPush, 'Enviado. Debería llegarte en unos segundos.')}>
              Probar
            </button>
            <button className="link danger" disabled={busy} onClick={() => run(disablePush)}>
              Desactivar aquí
            </button>
          </div>
        </>
      )}
      {msg && <p className="muted small" style={{ marginTop: 8 }}>{msg}</p>}
    </div>
  )
}
