#!/usr/bin/env node
/**
 * Creates your private, git-ignored config files from the committed examples — only if they do
 * not exist yet, so it is safe to run on every build (`prebuild` / `predev` call it).
 *
 *   couple.config.example.ts → couple.config.ts   names, locale, timezone
 *   wrangler.example.jsonc   → wrangler.jsonc     Cloudflare resources (D1, R2, cron, vars)
 *   .dev.vars.example        → .dev.vars          local secrets
 */
import { copyFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('..', import.meta.url)
const files = [
  ['couple.config.example.ts', 'couple.config.ts'],
  ['wrangler.example.jsonc', 'wrangler.jsonc'],
  ['.dev.vars.example', '.dev.vars'],
]

for (const [from, to] of files) {
  const dest = new URL(to, root)
  if (existsSync(dest)) continue
  copyFileSync(new URL(from, root), dest)
  console.log(`setup: created ${fileURLToPath(dest).split('/').pop()} from ${from} — edit it with your own values.`)
}
