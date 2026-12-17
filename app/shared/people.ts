/**
 * The two people of an instance.
 *
 * The data model stores *slots*, not names: `p1` (person 1) and `p2` (person 2). They are what the
 * database, the API and the local cache use. Display names only live in `couple.config.ts`.
 *
 * Imported by both the React app (src/) and the Worker (worker/).
 */
export const PERSON_IDS = ['p1', 'p2'] as const

export type PersonId = (typeof PERSON_IDS)[number]

export const isPersonId = (v: unknown): v is PersonId => v === 'p1' || v === 'p2'

/** The other person of the couple. */
export const otherOf = (p: PersonId): PersonId => (p === 'p1' ? 'p2' : 'p1')

/** Per-person rating fields of movies and places. */
export type RatingKey = 'ratingP1' | 'ratingP2'

export const ratingKey = (p: PersonId): RatingKey => (p === 'p1' ? 'ratingP1' : 'ratingP2')
