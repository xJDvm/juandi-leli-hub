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

const { p1: name1, p2: name2 } = COUPLE.people

type SeedMovie = Pick<Movie, 'title' | 'status' | 'seenBefore'> & Partial<Movie>

const movies: SeedMovie[] = [
  { title: 'La La Land', status: 'vista', seenBefore: 'ambos', watchedOn: iso(-6), place: 'Casa', ratingP1: 4.5, ratingP2: 5, year: 2016, recommendedBy: ['p2'] },
  { title: 'Spirited Away', status: 'vista', seenBefore: 'p2', watchedOn: iso(-20), place: 'Casa', ratingP1: 5, ratingP2: 5, year: 2001, recommendedBy: ['p2'] },
  { title: 'Inception', status: 'vista', seenBefore: 'p1', watchedOn: iso(-41), place: 'Cine', ratingP1: 4, ratingP2: 3.5, year: 2010, recommendedBy: ['p1'] },
  { title: 'Coco', status: 'vista', seenBefore: 'ambos', watchedOn: iso(-63), place: 'Online', ratingP1: 4, ratingP2: 4.5, year: 2017 },
  { title: 'Parasite', status: 'vista', seenBefore: 'nadie', watchedOn: iso(-90), place: 'Casa', ratingP1: 4.5, ratingP2: 4, year: 2019, recommendedBy: ['p1', 'p2'] },
  { title: 'The Grand Budapest Hotel', status: 'vista', seenBefore: 'nadie', watchedOn: iso(-120), place: 'Cine', ratingP1: 3, ratingP2: 4, year: 2014 },
  { title: 'Arrival', status: 'viendo', seenBefore: 'nadie', recommendedBy: ['p1'] },
  { title: 'Amélie', status: 'por_ver', seenBefore: 'p2', recommendedBy: ['p2'] },
  { title: 'Everything Everywhere All at Once', status: 'por_ver', seenBefore: 'nadie', recommendedBy: ['p1'] },
  { title: 'Before Sunrise', status: 'por_ver', seenBefore: 'nadie' },
]

const quotes: Pick<Quote, 'text'>[] = [{ text: 'The world is a peanut.' }]

const now = new Date().toISOString()

export const seedMovies: Movie[] = movies.map((m) => ({
  id: crypto.randomUUID(),
  watchedOn: null,
  place: null,
  ratingP1: null,
  ratingP2: null,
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
  { id: 'd2', title: `Cumple de ${name2}`, date: yearsAgo(25, 14), kind: 'cumple', repeats: true, notes: null, createdAt: now },
  { id: 'd3', title: `Cumple de ${name1}`, date: yearsAgo(24, 174), kind: 'cumple', repeats: true, notes: null, createdAt: now },
  { id: 'd4', title: 'Concierto', date: iso(72), kind: 'plan', repeats: false, notes: 'Comprar boletas antes', createdAt: now },
  { id: 'd5', title: 'Primera cita', date: yearsAgo(2, 39), kind: 'otro', repeats: true, notes: null, createdAt: now },
]

export const seedPlaces: Place[] = [
  { id: 'place-1', name: 'Café del Parque', kind: 'cafe', status: 'por_ir', area: 'Centro', link: null, visitedOn: null, ratingP1: null, ratingP2: null, recommendedBy: ['p2'], notes: null, createdAt: now, createdBy: 'p2' },
  { id: 'place-2', name: 'La Trattoria', kind: 'restaurante', status: 'fuimos', area: 'Zona Rosa', link: null, visitedOn: iso(-14), ratingP1: 4.5, ratingP2: 4, recommendedBy: [], notes: 'Pedir la pasta del día', createdAt: now },
  { id: 'place-3', name: 'Escapada a la montaña', kind: 'viaje', status: 'por_ir', area: null, link: null, visitedOn: null, ratingP1: null, ratingP2: null, recommendedBy: ['p1'], notes: null, createdAt: now },
  { id: 'place-4', name: 'Parque ecológico', kind: 'paseo', status: 'por_ir', area: null, link: null, visitedOn: null, ratingP1: null, ratingP2: null, recommendedBy: [], notes: null, createdAt: now },
]

/** Demo data for the shared list, memories, gifts and an unread note. */
export function seedShared() {
  return {
    list: [
      { id: 'l1', text: 'Leche de almendras', done: false, doneAt: null, createdBy: 'p2' as const, createdAt: now },
      { id: 'l2', text: 'Pilas AA para el control', done: false, doneAt: null, createdBy: 'p1' as const, createdAt: now },
      { id: 'l3', text: 'Café', done: true, doneAt: now, doneBy: 'p2' as const, createdBy: 'p2' as const, createdAt: now },
    ],
    moments: [
      { id: 'mo1', title: 'Picnic en el parque', happenedOn: iso(-12), notes: 'Llevamos sándwiches y se nos olvidó el cuchillo.', createdBy: 'p2' as const, createdAt: now },
    ],
    photos: [],
    gifts: [{ id: 'g1', title: 'Libro de recetas italianas', link: null, price: '$80.000', status: 'idea' as const, notes: null, createdAt: now }],
    notes: [{ id: 'n1', text: 'Estoy en clase y me acordé de ti', from: 'p2' as const, to: 'p1' as const, readAt: null, createdAt: now }],
  }
}
