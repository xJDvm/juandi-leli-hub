import { COUPLE } from '../../couple.config'

export type Person = 'juandi' | 'leli'

/** Nombres que se muestran (se configuran en couple.config.ts). */
export const PEOPLE: Record<Person, string> = COUPLE.people

export type MovieStatus = 'por_ver' | 'viendo' | 'vista'

export const STATUS_LABEL: Record<MovieStatus, string> = {
  por_ver: 'Por ver',
  viendo: 'Viendo',
  vista: 'Ya vista',
}

/** Quién la había visto antes. */
export type SeenBefore = 'nadie' | 'juandi' | 'leli' | 'ambos'

export const SEEN_LABEL: Record<SeenBefore, string> = {
  nadie: 'Nunca vista',
  juandi: `Vista por ${COUPLE.people.juandi}`,
  leli: `Vista por ${COUPLE.people.leli}`,
  ambos: 'Vista por los dos',
}

export interface Movie {
  id: string
  title: string
  status: MovieStatus
  seenBefore: SeenBefore
  watchedOn: string | null // YYYY-MM-DD
  place: string | null
  ratingJuandi: number | null // 0–5
  ratingLeli: number | null // 0–5
  recommendedBy: Person[]
  notes: string | null
  posterUrl: string | null
  tmdbId: number | null
  year: number | null
  overview: string | null
  /** Quién lo agregó (lo pone el servidor; los registros viejos no tienen). */
  createdBy?: Person | null
  createdAt: string
}

export type QuoteAuthor = Person | 'ambos'

export interface Quote {
  id: string
  text: string
  saidBy: QuoteAuthor | null
  saidOn: string | null // YYYY-MM-DD
  context: string | null
  /** Quién lo agregó (lo pone el servidor; los registros viejos no tienen). */
  createdBy?: Person | null
  createdAt: string
}

/**
 * Dónde vieron una película. Se guardan códigos (así el nombre se puede configurar) o, con
 * "Otro", el texto libre que escriban.
 */
export const WATCH_PLACES = [
  { id: 'cine', label: 'Cine' },
  { id: 'casa_leli', label: `Casa de ${COUPLE.people.leli}` },
  { id: 'casa_juandi', label: `Casa de ${COUPLE.people.juandi}` },
] as const
export const isWatchPlace = (p: string | null) => WATCH_PLACES.some((x) => x.id === p)
export const placeLabel = (p: string | null) => (p ? (WATCH_PLACES.find((x) => x.id === p)?.label ?? p) : '')

/** Rueda de la ruleta: una lista de opciones para decidir cualquier cosa. */
export interface Wheel {
  id: string
  name: string
  options: string[]
  createdAt: string
}

// ---------- Fechas especiales ----------
export type DateKind = 'aniversario' | 'cumple' | 'plan' | 'otro'

export const DATE_KIND_LABEL: Record<DateKind, string> = {
  aniversario: 'Aniversario',
  cumple: 'Cumpleaños',
  plan: 'Plan',
  otro: 'Otra',
}

export interface SpecialDate {
  id: string
  title: string
  date: string // YYYY-MM-DD, la fecha original
  kind: DateKind
  /** Se repite cada año (aniversarios, cumpleaños). Si no, es una sola vez (un viaje, un concierto). */
  repeats: boolean
  notes: string | null
  /** Quién lo agregó (lo pone el servidor; los registros viejos no tienen). */
  createdBy?: Person | null
  createdAt: string
}

// ---------- Lugares ----------
export type PlaceKind = 'restaurante' | 'cafe' | 'bar' | 'paseo' | 'viaje' | 'otro'

export const PLACE_KIND_LABEL: Record<PlaceKind, string> = {
  restaurante: 'Restaurante',
  cafe: 'Café',
  bar: 'Bar',
  paseo: 'Paseo',
  viaje: 'Viaje',
  otro: 'Otro',
}

export type PlaceStatus = 'por_ir' | 'fuimos'

export interface Place {
  id: string
  name: string
  kind: PlaceKind
  status: PlaceStatus
  area: string | null
  link: string | null
  visitedOn: string | null
  ratingJuandi: number | null
  ratingLeli: number | null
  recommendedBy: Person[]
  notes: string | null
  /** Quién lo agregó (lo pone el servidor; los registros viejos no tienen). */
  createdBy?: Person | null
  createdAt: string
}

// ---------- Lista compartida ----------
export interface ListItem {
  id: string
  text: string
  done: boolean
  doneAt: string | null
  doneBy?: Person | null
  createdBy?: Person | null
  createdAt: string
}

// ---------- Recuerdos y fotos ----------
export interface Moment {
  id: string
  title: string
  happenedOn: string // YYYY-MM-DD
  notes: string | null
  createdBy?: Person | null
  createdAt: string
}

/** owner: "movie:<id>", "place:<id>", "date:<id>" o "moment:<id>". */
export interface Photo {
  id: string
  owner: string
  width: number | null
  height: number | null
  createdBy?: Person | null
  createdAt: string
}

// ---------- Ideas de regalo (privadas) ----------
export type GiftStatus = 'idea' | 'comprado' | 'dado'

export const GIFT_STATUS_LABEL: Record<GiftStatus, string> = {
  idea: 'Idea',
  comprado: 'Comprado',
  dado: 'Ya se lo di',
}

export interface Gift {
  id: string
  title: string
  link: string | null
  price: string | null
  status: GiftStatus
  notes: string | null
  createdAt: string
}

// ---------- Notas "pensé en ti" ----------
export interface LoveNote {
  id: string
  text: string
  from: Person
  to: Person
  readAt: string | null
  createdAt: string
}

export const otherOf = (p: Person): Person => (p === 'juandi' ? 'leli' : 'juandi')
