import { COUPLE } from '../../couple.config'
import type { Movie, Place, Quote, SpecialDate, Wheel } from './types'

/**
 * Demo data, only loaded by `npm run dev` when there is no API behind the app (so the UI is never
 * empty while you work on it). In production every table starts empty.
 * All dates are relative to today, so the demo always looks alive.
 */
const iso = (offsetDays: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** Same month/day as `offsetDays` from today, but `years` years ago (birthdays, anniversaries). */
const yearsAgo = (years: number, offsetDays: number) => `${Number(iso(offsetDays).slice(0, 4)) - years}${iso(offsetDays).slice(4)}`

const { juandi: p1, leli: p2 } = COUPLE.people

type SeedMovie = Pick<Movie, 'title' | 'status' | 'seenBefore'> & Partial<Movie>

const movies: SeedMovie[] = [
  { title: 'La La Land', status: 'vista', seenBefore: 'ambos', watchedOn: iso(-6), place: 'Casa', ratingJuandi: 4.5, ratingLeli: 5, year: 2016, recommendedBy: ['leli'] },
  { title: 'Spirited Away', status: 'vista', seenBefore: 'leli', watchedOn: iso(-20), place: 'Casa', ratingJuandi: 5, ratingLeli: 5, year: 2001, recommendedBy: ['leli'] },
  { title: 'Inception', status: 'vista', seenBefore: 'juandi', watchedOn: iso(-41), place: 'Cine', ratingJuandi: 4, ratingLeli: 3.5, year: 2010, recommendedBy: ['juandi'] },
  { title: 'Coco', status: 'vista', seenBefore: 'ambos', watchedOn: iso(-63), place: 'Online', ratingJuandi: 4, ratingLeli: 4.5, year: 2017 },
  { title: 'Parasite', status: 'vista', seenBefore: 'nadie', watchedOn: iso(-90), place: 'Casa', ratingJuandi: 4.5, ratingLeli: 4, year: 2019, recommendedBy: ['juandi', 'leli'] },
  { title: 'The Grand Budapest Hotel', status: 'vista', seenBefore: 'nadie', watchedOn: iso(-120), place: 'Cine', ratingJuandi: 3, ratingLeli: 4, year: 2014 },
  { title: 'Arrival', status: 'viendo', seenBefore: 'nadie', recommendedBy: ['juandi'] },
  { title: 'Amélie', status: 'por_ver', seenBefore: 'leli', recommendedBy: ['leli'] },
  { title: 'Everything Everywhere All at Once', status: 'por_ver', seenBefore: 'nadie', recommendedBy: ['juandi'] },
  { title: 'Before Sunrise', status: 'por_ver', seenBefore: 'nadie' },
]

const quotes: Pick<Quote, 'text'>[] = [{ text: 'The world is a peanut.' }]

const now = new Date().toISOString()

export const seedMovies: Movie[] = movies.map((m) => ({
  id: crypto.randomUUID(),
  watchedOn: null,
  place: null,
  ratingJuandi: null,
  ratingLeli: null,
  recommendedBy: [],
  notes: null,
  posterUrl: null,
  tmdbId: null,
  year: null,
  overview: null,
  createdAt: now,
  ...m,
}))

export const seedQuotes: Quote[] = quotes.map((q) => ({
  id: crypto.randomUUID(),
  saidBy: null,
  saidOn: null,
  context: null,
  createdAt: now,
  ...q,
}))

export const seedWheels: Wheel[] = [
  { id: 'wheel-comida', name: '¿Qué comemos?', options: ['Sushi', 'Tacos', 'Pizza', 'Hamburguesas', 'Comida casera', 'Arepas'], createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'wheel-plan', name: '¿Qué hacemos hoy?', options: ['Ver una peli', 'Salir a caminar', 'Cocinar juntos', 'Juego de mesa', 'Ir por un café'], createdAt: '2026-01-01T00:00:01.000Z' },
]

export const seedDates: SpecialDate[] = [
  { id: 'd1', title: 'Nuestro aniversario', date: yearsAgo(2, 94), kind: 'aniversario', repeats: true, notes: null, createdAt: now },
  { id: 'd2', title: `Cumple de ${p2}`, date: yearsAgo(25, 14), kind: 'cumple', repeats: true, notes: null, createdAt: now },
  { id: 'd3', title: `Cumple de ${p1}`, date: yearsAgo(24, 174), kind: 'cumple', repeats: true, notes: null, createdAt: now },
  { id: 'd4', title: 'Concierto', date: iso(72), kind: 'plan', repeats: false, notes: 'Comprar boletas antes', createdAt: now },
  { id: 'd5', title: 'Primera cita', date: yearsAgo(2, 39), kind: 'otro', repeats: true, notes: null, createdAt: now },
]

export const seedPlaces: Place[] = [
  { id: 'p1', name: 'Café del Parque', kind: 'cafe', status: 'por_ir', area: 'Centro', link: null, visitedOn: null, ratingJuandi: null, ratingLeli: null, recommendedBy: ['leli'], notes: null, createdAt: now, createdBy: 'leli' },
  { id: 'p2', name: 'La Trattoria', kind: 'restaurante', status: 'fuimos', area: 'Zona Rosa', link: null, visitedOn: iso(-14), ratingJuandi: 4.5, ratingLeli: 4, recommendedBy: [], notes: 'Pedir la pasta del día', createdAt: now },
  { id: 'p3', name: 'Escapada a la montaña', kind: 'viaje', status: 'por_ir', area: null, link: null, visitedOn: null, ratingJuandi: null, ratingLeli: null, recommendedBy: ['juandi'], notes: null, createdAt: now },
  { id: 'p4', name: 'Parque ecológico', kind: 'paseo', status: 'por_ir', area: null, link: null, visitedOn: null, ratingJuandi: null, ratingLeli: null, recommendedBy: [], notes: null, createdAt: now },
]

/** Demo data for the shared list, memories, gifts, expenses and an unread note. */
export function seedShared() {
  return {
    list: [
      { id: 'l1', text: 'Leche de almendras', done: false, doneAt: null, createdBy: 'leli' as const, createdAt: now },
      { id: 'l2', text: 'Pilas AA para el control', done: false, doneAt: null, createdBy: 'juandi' as const, createdAt: now },
      { id: 'l3', text: 'Café', done: true, doneAt: now, doneBy: 'leli' as const, createdBy: 'leli' as const, createdAt: now },
    ],
    moments: [
      { id: 'mo1', title: 'Picnic en el parque', happenedOn: iso(-12), notes: 'Llevamos sándwiches y se nos olvidó el cuchillo.', createdBy: 'leli' as const, createdAt: now },
    ],
    photos: [],
    gifts: [{ id: 'g1', title: 'Libro de recetas italianas', link: null, price: '$80.000', status: 'idea' as const, notes: null, createdAt: now }],
    expenses: [
      { id: 'e1', title: 'Cena en La Trattoria', amount: 180000, paidBy: 'juandi' as const, split: 'mitad' as const, kind: 'gasto' as const, spentOn: iso(-3), notes: null, createdBy: 'juandi' as const, createdAt: now },
      { id: 'e2', title: 'Boletas de cine', amount: 42000, paidBy: 'leli' as const, split: 'mitad' as const, kind: 'gasto' as const, spentOn: iso(-9), notes: null, createdBy: 'leli' as const, createdAt: now },
    ],
    notes: [{ id: 'n1', text: 'Estoy en clase y me acordé de ti', from: 'leli' as const, to: 'juandi' as const, readAt: null, createdAt: now }],
  }
}
