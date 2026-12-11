import { COUPLE } from '../../couple.config'
import type { SpecialDate } from './types'

/** Todo en fechas locales a medianoche, para que "faltan N días" no dependa de la hora. */
const DAY = 86_400_000

export function startOfToday(): Date {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function parse(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Fecha en un año dado; el 29 de feb cae el 28 en años no bisiestos. */
function inYear(iso: string, year: number): Date {
  const [, m, d] = iso.split('-').map(Number)
  const date = new Date(year, m - 1, d)
  return date.getMonth() === m - 1 ? date : new Date(year, m, 0)
}

export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY)

export interface Occurrence {
  item: SpecialDate
  on: Date
  /** Días desde hoy (negativo si ya pasó: solo fechas de una vez). */
  days: number
  /** Años que se cumplen en esa ocurrencia (aniversarios y cumpleaños). */
  years: number | null
}

export function occurrence(item: SpecialDate, today = startOfToday()): Occurrence {
  const original = parse(item.date)
  let on = original
  if (item.repeats && original <= today) {
    on = inYear(item.date, today.getFullYear())
    if (on < today) on = inYear(item.date, today.getFullYear() + 1)
  }
  const years = item.repeats ? on.getFullYear() - original.getFullYear() : null
  return { item, on, days: daysBetween(today, on), years: years && years > 0 ? years : null }
}

/** Próximas (de la más cercana a la más lejana) y pasadas (solo las de una vez). */
export function timeline(dates: SpecialDate[], today = startOfToday()) {
  const all = dates.map((d) => occurrence(d, today))
  return {
    upcoming: all.filter((o) => o.days >= 0).sort((a, b) => a.days - b.days),
    past: all.filter((o) => o.days < 0).sort((a, b) => b.days - a.days),
  }
}

/** El aniversario más antiguo que ya pasó: desde cuándo están juntos. */
export function togetherSince(dates: SpecialDate[], today = startOfToday()): { since: Date; days: number } | null {
  const first = dates
    .filter((d) => d.kind === 'aniversario')
    .map((d) => parse(d.date))
    .filter((d) => d <= today)
    .sort((a, b) => a.getTime() - b.getTime())[0]
  return first ? { since: first, days: daysBetween(first, today) } : null
}

export function countdown(days: number): string {
  if (days === 0) return '¡Hoy!'
  if (days === 1) return 'Mañana'
  if (days === -1) return 'Ayer'
  return days > 0 ? `En ${days} días` : `Hace ${-days} días`
}

/** "Cumplen 2 años", "Cumple 25"… según el tipo. */
export function yearsLabel(o: Occurrence): string | null {
  if (!o.years) return null
  if (o.item.kind === 'cumple') return `Cumple ${o.years}`
  return o.years === 1 ? 'Cumplen 1 año' : `Cumplen ${o.years} años`
}

const longFmt = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short' })
const weekdayFmt = new Intl.DateTimeFormat('es', { weekday: 'long' })
const monthFmt = new Intl.DateTimeFormat('es', { month: 'short' })

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const fmtLong = (d: Date) => cap(longFmt.format(d).replace(/\./g, ''))
export const fmtMonth = (d: Date) => monthFmt.format(d).replace('.', '')
export const fmtWeekday = (d: Date) => cap(weekdayFmt.format(d))

const pad = (n: number) => String(n).padStart(2, '0')
const icsDate = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
const icsText = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')

/**
 * Descarga un .ics de día completo: en el iPhone abre "Agregar al calendario".
 * Aniversarios y cumpleaños se repiten cada año desde la fecha original.
 */
export function downloadIcs(item: SpecialDate) {
  const start = parse(item.date)
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${COUPLE.appName}//ES`,
    'BEGIN:VEVENT',
    `UID:${item.id}@couple-hub`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${icsDate(start)}`,
    `DTEND;VALUE=DATE:${icsDate(end)}`,
    `SUMMARY:${icsText(item.title)}`,
    ...(item.repeats ? ['RRULE:FREQ=YEARLY'] : []),
    ...(item.notes ? [`DESCRIPTION:${icsText(item.notes)}`] : []),
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(item.title)} es mañana`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${item.title.replace(/[^\p{L}\p{N} ]/gu, '').trim() || 'fecha'}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const fullFmt = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const fmtFull = (d: Date) => cap(fullFmt.format(d))
export const parseDate = parse

// ---------- Calendario ----------
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1)

/** Todas las veces que cae una fecha entre `from` y `to` (incluidos). */
export function occurrencesIn(item: SpecialDate, from: Date, to: Date): Date[] {
  const original = parse(item.date)
  if (!item.repeats) return original >= from && original <= to ? [original] : []
  const out: Date[] = []
  for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
    const d = inYear(item.date, y)
    if (d >= original && d >= from && d <= to) out.push(d)
  }
  return out
}

/** Años que se cumplen en una ocurrencia concreta. */
export function yearsAt(item: SpecialDate, on: Date): number | null {
  if (!item.repeats) return null
  const y = on.getFullYear() - parse(item.date).getFullYear()
  return y > 0 ? y : null
}

const monthLongFmt = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' })
export const fmtMonthYear = (d: Date) => cap(monthLongFmt.format(d))
export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** El próximo sábado (hoy si ya es sábado): atajo para planes de fin de semana. */
export function nextSaturday(today = startOfToday()): Date {
  return addDays(today, (6 - today.getDay() + 7) % 7)
}
