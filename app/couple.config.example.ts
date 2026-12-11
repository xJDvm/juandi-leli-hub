/**
 * Everything that makes this instance "yours": names, locale, currency, timezone.
 *
 * `couple.config.ts` is git-ignored (it is created from this file the first time you run
 * `npm run setup`), so your real names never end up in the public repository.
 *
 * About the person ids: `juandi` and `leli` are the two *slots* the data model uses (database
 * columns, JSON arrays, the `users` table). Think of them as "person 1" and "person 2" — only
 * the `name` you set below is ever shown to people. Renaming the ids would require a data
 * migration of an existing database, so they are kept as internal identifiers.
 */
export type PersonId = 'juandi' | 'leli'

export const COUPLE = {
  /** Browser tab title, PWA name, login screen. */
  appName: 'Alex & Sam',
  /** Home-screen label (keep it under ~12 characters). */
  shortName: 'A&S',
  /** One-line description for the PWA manifest. */
  description: 'Our space: plans, memories and decisions.',
  /** Display names. Slot `juandi` is person 1, slot `leli` is person 2. */
  people: { juandi: 'Sam', leli: 'Alex' } satisfies Record<PersonId, string>,
  /** BCP-47 locale used to format money. */
  moneyLocale: 'es-CO',
  /** Offset from UTC of your timezone, used by the daily reminder cron (Bogotá = -5, Madrid = +1). */
  utcOffsetHours: -5,
}
