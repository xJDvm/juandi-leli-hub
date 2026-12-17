/**
 * Backward compatibility with the format used before migration 0009.
 *
 * Until then the two person slots had hard-coded ids. Migration 0009 renamed them to `p1`/`p2` in
 * the database, but copies of the PWA installed before that release keep speaking the old format
 * (field names, ids in their local cache and offline queue) until they accept the update.
 *
 *  - The Worker treats any request without the `x-api-version: 2` header as a legacy client and
 *    translates its request bodies (`fromLegacy`) and JSON responses (`toLegacy`).
 *  - The app migrates its own localStorage once, on first start after the update.
 *
 * Translation is field-aware: only fields that hold a person slot (or a watch-place code) are
 * touched, so free text such as titles or notes is never rewritten.
 *
 * Safe to delete (with worker/legacy.ts and migrateStorage() in src/lib/storage.ts) once every installed copy has
 * updated and no session older than 12 h can exist.
 */

export const API_VERSION_HEADER = 'x-api-version'
export const API_VERSION = '2'

type Dict = Record<string, string>

const PERSON: Dict = { juandi: 'p1', leli: 'p2' }
const WATCH_PLACE: Dict = { casa_juandi: 'casa_p1', casa_leli: 'casa_p2' }
const KEYS: Dict = { ratingJuandi: 'ratingP1', ratingLeli: 'ratingP2' }

const invert = (d: Dict): Dict => Object.fromEntries(Object.entries(d).map(([k, v]) => [v, k]))

/** Fields whose value (or array of values) is a person slot. */
const PERSON_FIELDS = new Set(['user', 'seenBefore', 'saidBy', 'createdBy', 'doneBy', 'from', 'to', 'recommendedBy'])

interface Mapping {
  keys: Dict
  person: Dict
  place: Dict
}

const FROM: Mapping = { keys: KEYS, person: PERSON, place: WATCH_PLACE }
const TO: Mapping = { keys: invert(KEYS), person: invert(PERSON), place: invert(WATCH_PLACE) }

function mapValue(v: unknown, dict: Dict): unknown {
  if (typeof v === 'string') return Object.hasOwn(dict, v) ? dict[v] : v
  if (Array.isArray(v)) return v.map((x) => mapValue(x, dict))
  return v
}

function translate(v: unknown, m: Mapping): unknown {
  if (Array.isArray(v)) return v.map((x) => translate(x, m))
  if (!v || typeof v !== 'object') return v
  const out: Record<string, unknown> = {}
  const renamed: [string, unknown][] = []
  for (const [k, x] of Object.entries(v)) {
    if (Object.hasOwn(m.keys, k)) renamed.push([m.keys[k], x])
    else if (PERSON_FIELDS.has(k)) out[k] = mapValue(x, m.person)
    else if (k === 'place') out[k] = mapValue(x, m.place)
    else out[k] = translate(x, m)
  }
  // A renamed field wins over one already in the new format: it is the one the old client edited.
  for (const [k, x] of renamed) out[k] = x
  return out
}

/** Old format → current format. */
export const fromLegacy = <T>(v: T): T => translate(v, FROM) as T

/** Current format → old format. */
export const toLegacy = <T>(v: T): T => translate(v, TO) as T

/** An old person id ("slot" before 0009) → current id; anything else is returned unchanged. */
export const fromLegacyPerson = (v: string): string => (Object.hasOwn(PERSON, v) ? PERSON[v] : v)
