import { useState } from 'react'
import { IconKey } from '../components/icons'
import { dismissPasskeyOffer, registerPasskey, useStore } from '../lib/store'
import { PEOPLE } from '../lib/types'

/** Paso que sigue a la contraseña: crear la passkey para entrar con Face ID desde ahora. */
export function EnrollPasskey() {
  const me = useStore((s) => s.me)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function create() {
    setBusy(true)
    setError(null)
    try {
      await registerPasskey()
    } catch (e) {
      setError(e instanceof TypeError ? 'Sin conexión.' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <div className="login-mark">
        <IconKey />
      </div>
      <h1 className="title">Hola, {me ? PEOPLE[me.user] : ''}</h1>
      <p className="muted" style={{ margin: '-8px 0 16px' }}>
        Desde ahora entras con tu cara o tu huella. La contraseña solo la necesitas en un dispositivo nuevo.
      </p>
      <button className="btn block" onClick={create} disabled={busy}>
        <IconKey /> {busy ? 'Esperando Face ID…' : 'Activar Face ID'}
      </button>
      <button className="link login-link" onClick={dismissPasskeyOffer} disabled={busy}>
        Ahora no
      </button>
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
