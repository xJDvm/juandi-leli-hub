import { fromLegacy, fromLegacyPerson } from '../../shared/legacy'

/** Todo lo que la app guarda en localStorage. */
export const STORAGE = {
  /** Copia local de los datos: la app abre al instante y sin conexión. */
  data: 'hub:data:v1',
  /** Cambios que aún no llegan al servidor. */
  outbox: 'hub:outbox:v1',
  /** Quién entró. */
  me: 'hub:me:v1',
  /** Quién tiene passkey en este dispositivo: así el login abre Face ID directo. */
  device: 'hub:passkey:v1',
  pushPrefs: 'hub:push:v1',
  /** Ya se mostró la invitación a activar avisos. */
  pushHint: 'hub:pushhint:v1',
  /** Ya se mostró la nevada de bienvenida. */
  snowIntro: 'hub:snowintro:v1',
} as const

/** `snowIntro` es nueva: no existía en las versiones anteriores. */
type Key = Exclude<keyof typeof STORAGE, 'snowIntro'>

/** Claves de las versiones anteriores y cómo se traduce cada valor al formato actual. */
const LEGACY: Record<Key, [string, (raw: string) => string]> = {
  data: ['lj:data:v1', (raw) => JSON.stringify(fromLegacy(JSON.parse(raw)))],
  outbox: ['lj:outbox:v1', (raw) => JSON.stringify(fromLegacy(JSON.parse(raw)))],
  me: ['lj:me:v1', (raw) => JSON.stringify(fromLegacy(JSON.parse(raw)))],
  device: ['lj:passkey:v1', fromLegacyPerson],
  pushPrefs: ['lj:push:v1', (raw) => raw],
  pushHint: ['lj:pushhint:v1', (raw) => raw],
}

/** Una sola vez, al primer arranque después de actualizar: pasa lo guardado a las claves nuevas. */
export function migrateStorage() {
  for (const key of Object.keys(LEGACY) as Key[]) {
    const [old, convert] = LEGACY[key]
    const raw = localStorage.getItem(old)
    if (raw === null) continue
    try {
      if (localStorage.getItem(STORAGE[key]) === null) localStorage.setItem(STORAGE[key], convert(raw))
    } catch {
      // Valor ilegible: se descarta (los datos se vuelven a descargar del servidor).
    }
    localStorage.removeItem(old)
  }
}
