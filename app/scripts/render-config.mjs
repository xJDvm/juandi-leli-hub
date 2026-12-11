#!/usr/bin/env node
/**
 * CI only: builds the two git-ignored instance files from environment variables, so a deploy
 * pipeline needs no personal file in the repository.
 *
 *   couple.config.ts   ← COUPLE_* variables (names, locale, timezone)
 *   wrangler.ci.jsonc  ← CF_* variables (Worker name, D1, R2, VAPID public key + contact)
 *
 * Values are validated and never printed. Missing required variables abort the run.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const env = (name, pattern, { optional = false } = {}) => {
  const v = process.env[name]
  if (!v) {
    if (optional) return undefined
    console.error(`render-config: missing variable ${name}`)
    process.exit(1)
  }
  if (!pattern.test(v)) {
    console.error(`render-config: ${name} has an invalid format`)
    process.exit(1)
  }
  return v
}

const text = /^[^\n\r\\`$"]{1,80}$/u // single line, no characters that could break out of a string
const ident = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const b64url = /^[A-Za-z0-9_-]{60,120}$/
const contact = /^(mailto:[^\s"\\]+@[^\s"\\]+|https:\/\/[^\s"\\]+)$/

// ---- couple.config.ts
const couple = {
  appName: env('COUPLE_APP_NAME', text),
  shortName: env('COUPLE_SHORT_NAME', /^[^\n\r\\`$"]{1,12}$/u),
  description: env('COUPLE_DESCRIPTION', text),
  juandi: env('COUPLE_PERSON1', text),
  leli: env('COUPLE_PERSON2', text),
  moneyLocale: env('COUPLE_MONEY_LOCALE', /^[a-z]{2,3}(-[A-Z]{2})?$/),
  utcOffsetHours: Number(env('COUPLE_UTC_OFFSET', /^-?\d{1,2}(\.\d)?$/)),
}
writeFileSync(
  new URL('../couple.config.ts', import.meta.url),
  `// Generated in CI by scripts/render-config.mjs — do not edit.
export type PersonId = 'juandi' | 'leli'
export const COUPLE = ${JSON.stringify(
    {
      appName: couple.appName,
      shortName: couple.shortName,
      description: couple.description,
      people: { juandi: couple.juandi, leli: couple.leli },
      moneyLocale: couple.moneyLocale,
      utcOffsetHours: couple.utcOffsetHours,
    },
    null,
    2,
  )}
`,
)

// ---- wrangler.ci.jsonc (from the committed template; JSONC comments are stripped safely)
const stripComments = (src) => {
  let out = ''
  let inStr = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (inStr) {
      out += c
      if (c === '\\') out += src[++i]
      else if (c === '"') inStr = false
    } else if (c === '"') {
      inStr = true
      out += c
    } else if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++
      out += '\n'
    } else out += c
  }
  return out
}
const cfg = JSON.parse(stripComments(readFileSync(new URL('../wrangler.example.jsonc', import.meta.url), 'utf8')))
cfg.name = env('CF_WORKER_NAME', ident)
cfg.d1_databases[0].database_name = env('CF_D1_NAME', ident)
cfg.d1_databases[0].database_id = env('CF_D1_ID', uuid)
cfg.r2_buckets[0].bucket_name = env('CF_R2_BUCKET', ident)
cfg.vars.VAPID_PUBLIC = env('CF_VAPID_PUBLIC', b64url)
cfg.vars.VAPID_SUBJECT = env('CF_VAPID_SUBJECT', contact)
writeFileSync(new URL('../wrangler.ci.jsonc', import.meta.url), JSON.stringify(cfg, null, 2) + '\n')
console.log('render-config: couple.config.ts and wrangler.ci.jsonc written (values not shown)')
