/**
 * Everything that makes this instance "yours": app name, the two display names and the timezone.
 *
 * `couple.config.ts` is git-ignored (it is created from this file the first time you run
 * `npm run setup`), so your real names never end up in the public repository.
 *
 * The data model stores two *slots*, `p1` and `p2` (see shared/people.ts). Only the names below
 * are ever shown to people.
 */
export const COUPLE = {
  /** Browser tab title, PWA name, login screen. */
  appName: 'Alex & Sam',
  /** Home-screen label (keep it under ~12 characters). */
  shortName: 'A&S',
  /** One-line description for the PWA manifest. */
  description: 'Our space: plans, memories and decisions.',
  /** Display names of person 1 and person 2. */
  people: { p1: 'Sam', p2: 'Alex' },
  /** Offset from UTC of your timezone, used by the daily reminder cron (Bogotá = -5, Madrid = +1). */
  utcOffsetHours: -5,
}
