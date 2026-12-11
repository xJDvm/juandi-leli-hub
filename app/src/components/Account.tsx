import { useState } from 'react'
import { Sheet } from './Sheet'
import { IconKey } from './icons'
import { PushSettings } from './PushSettings'
import { PEOPLE } from '../lib/types'
import { logout, passkeysSupported, registerPasskey, removePasskey, useStore } from '../lib/store'

const NAME = PEOPLE

const fmt = (ms: number | null) =>
  ms ? new Date(ms).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : 'nunca'

function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof TypeError ? 'Sin conexión.' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

export function AccountSheet({ onClose }: { onClose: () => void }) {
  const me = useStore((s) => s.me)
  const { busy, error, run } = useAction()
  if (!me) return null
  return (
    <Sheet title={NAME[me.user]} onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 16 }}>
        La sesión se cierra sola tras 30 min sin usar la app; para volver entras con Face ID.
      </p>
      <h3 className="section-title">Avisos</h3>
      <PushSettings />
      <h3 className="section-title" style={{ marginTop: 24 }}>Face ID en tus dispositivos</h3>
      {me.passkeys.length === 0 ? (
        <p className="muted" style={{ margin: '8px 0 16px' }}>
          Todavía no tienes ninguno.
        </p>
      ) : (
        <div className="rows" style={{ marginBottom: 8 }}>
          {me.passkeys.map((p) => (
            <div key={p.id} className="row">
              <span className="row-ico">
                <IconKey />
              </span>
              <span className="row-main">
                <strong>{p.label ?? 'Passkey'}</strong>
                <span>Último uso {fmt(p.lastUsedAt)}</span>
              </span>
              <button className="link danger" disabled={busy} onClick={() => run(() => removePasskey(p.id))}>
                Quitar
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="sheet-actions" style={{ marginTop: 8 }}>
        {passkeysSupported() && (
          <button className="btn ghost block" disabled={busy} onClick={() => run(registerPasskey)}>
            <IconKey /> Activar Face ID aquí
          </button>
        )}
        {error && <p className="login-error">{error}</p>}
        <div className="links">
          <button className="link" disabled={busy} onClick={() => run(logout)}>
            Cerrar sesión
          </button>
        </div>
      </div>
    </Sheet>
  )
}
