const dateFmt = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const shortFmt = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** "26 sept"; con año solo si no es el año en curso ("9 oct 2025"). */
export function formatDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso.slice(0, 10) + 'T00:00:00Z')
  const fmt = d.getUTCFullYear() === new Date().getFullYear() ? shortFmt : dateFmt
  return fmt.format(d).replace(/\./g, '')
}

/** Fecha completa, siempre con año. */
export function formatDateLong(iso: string | null): string {
  if (!iso) return ''
  return dateFmt.format(new Date(iso.slice(0, 10) + 'T00:00:00Z')).replace(/\./g, '')
}

/** "hace 2 días", "hoy", "ayer". */
export function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'hoy'
  if (days === 1) return 'ayer'
  return `hace ${days} días`
}

export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Fecha de hace `n` días, YYYY-MM-DD en hora local. */
export function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function fmtScore(n: number | null): string {
  if (n === null || Number.isNaN(n)) return '–'
  // Coma decimal: 3,5
  return (Math.round(n * 10) / 10).toLocaleString('es', { maximumFractionDigits: 1 })
}

export function avg(nums: (number | null)[]): number | null {
  const v = nums.filter((n): n is number => n !== null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

/** Puntaje final de una película: la suma de las dos notas (sobre 10). Sin las dos notas no hay puntaje. */
export const movieScore = (m: { ratingP1: number | null; ratingP2: number | null }): number | null =>
  m.ratingP1 === null || m.ratingP2 === null ? null : m.ratingP1 + m.ratingP2

/** Solo enlaces http(s): nunca javascript:, data:… (el servidor aplica la misma regla). */
export const isHttpUrl = (s: string | null | undefined): s is string => !!s && /^https?:\/\//i.test(s.trim())
