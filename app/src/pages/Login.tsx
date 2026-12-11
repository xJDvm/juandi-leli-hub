import { useEffect, useRef, useState, type FormEvent } from 'react'
import { COUPLE } from '../../couple.config'
import { IconHeart, IconKey } from '../components/icons'
import { deviceHasPasskey, login, loginWithPasskey, passkeysSupported } from '../lib/store'

const message = (e: unknown) =>
  e instanceof TypeError ? 'Sin conexión. Revisa el internet e intenta otra vez.' : (e as Error).message

/**
 * Una sola entrada: la contraseña (dice quién eres).
 * Face ID siempre está disponible si el teléfono lo soporta: la passkey vive en el llavero de
 * iCloud y la app instalada no comparte el almacenamiento de Safari, así que no se puede saber
 * de antemano si existe. Si este dispositivo ya entró con Face ID, se abre solo al llegar aquí.
 */
export function Login() {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<'password' | 'passkey' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const canPasskey = passkeysSupported()
  const hasPasskey = canPasskey && deviceHasPasskey()
  const tried = useRef(false)

  async function passkey() {
    setBusy('passkey')
    setError(null)
    try {
      await loginWithPasskey()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(null)
    }
  }

  useEffect(() => {
    if (hasPasskey && !tried.current) {
      tried.current = true
      void passkey()
    }
  }, [hasPasskey])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!password) return
    setBusy('password')
    setError(null)
    try {
      await login(password)
    } catch (err) {
      setError(message(err))
      setPassword('')
    } finally {
      setBusy(null)
    }
  }

  return (
    <main className="login">
      <div className="login-mark">
        <IconHeart />
      </div>
      <h1 className="title">{COUPLE.appName}</h1>

      <form onSubmit={submit} className="login-form">
        <label className="field">
          <span>Contraseña</span>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            autoFocus={!hasPasskey}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="btn block" type="submit" disabled={!password || busy === 'password'}>
          {busy === 'password' ? 'Entrando…' : 'Entrar'}
        </button>
      </form>

      {canPasskey && (
        <button className="btn ghost block login-passkey" onClick={passkey} disabled={busy !== null}>
          <IconKey />
          {busy === 'passkey' ? 'Esperando Face ID…' : 'Entrar con Face ID'}
        </button>
      )}

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
