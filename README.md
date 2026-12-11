# Couple Hub

A private, installable web app (PWA) for two people: shared movies, places to visit, special dates, a decision wheel, a shared list, memories with photos, private gift ideas, shared expenses and small "thinking of you" notes — with push notifications.

It runs entirely on the **Cloudflare free tier**: one Worker serves the React app and the API, data lives in D1, photos in R2. No servers, no third‑party backend.

> Built as a real product for my partner and me, then open‑sourced as a portfolio project. The UI is in Spanish; names, language‑neutral settings and Cloudflare resources are all configurable (see [Make it yours](#make-it-yours)).

## Features

- **Home** with a countdown to the next special date and a "who added what" activity feed
- **Movies** — to‑watch / watched, 0–5 star ratings (half stars) per person, poster search (TMDB, with a Wikipedia fallback) or your own upload
- **Places** — restaurants, cafés, trips and walks to visit, rated once you go
- **Special dates** — anniversaries, birthdays, plans; export to calendar (.ics); daily push reminders (cron)
- **Decision wheel** — spin for anything ("what do we eat?")
- **Shared list, memories timeline with photos, private gift ideas, shared expenses with balance**
- **Local‑first**: a copy lives on the phone, works offline and syncs through an outbox queue
- **Auth without third parties**: one password per person (PBKDF2), then passkey / Face ID (WebAuthn), short sessions
- **Web Push** implemented from scratch on WebCrypto (VAPID ES256 + aes128gcm), no dependencies

## Architecture

| Piece | What it does |
|---|---|
| `src/` | React 19 + Vite + TypeScript PWA (`vite-plugin-pwa`), local‑first store built on `useSyncExternalStore` |
| `worker/` | A single Cloudflare Worker: static assets + `/api/*`, auth, push, photos, poster search, cron |
| D1 (`migrations/`) | SQLite database |
| R2 | Private photo storage, served only through the authenticated API |

Security notes: session cookie is `HttpOnly; SameSite=Lax` and only its SHA‑256 is stored; failed logins are rate‑limited; every non‑GET request must carry a same‑origin `Origin`; passkeys are bound to the hostname.

## Run it locally

```bash
cd app
npm install
npm run dev                # frontend only, with demo data, no login
```

Full stack (Worker + local D1) at http://localhost:8788:

```bash
npm run setup              # creates couple.config.ts, wrangler.jsonc and .dev.vars from the examples
npm run db:migrate:local
npm run set-password -- juandi --local   # slot 1
npm run set-password -- leli --local     # slot 2
npm run worker:dev
```

## Deploy your own

```bash
cd app
npx wrangler login
npm run setup
npx wrangler d1 create couple-hub          # paste the database_id into wrangler.jsonc
npx wrangler r2 bucket create couple-hub-photos
npm run gen-vapid                          # public key → wrangler.jsonc, private key → secret
npx wrangler secret put VAPID_PRIVATE_JWK
npx wrangler secret put TMDB_TOKEN        # optional, better posters
npm run db:migrate
npm run deploy
npm run set-password -- juandi             # hidden prompt; only the hash reaches D1
npm run set-password -- leli
```

## CI/CD (GitHub Actions)

`.github/workflows/ci.yml` runs lint + typecheck + build on every push and pull request. The `deploy` job runs only on pushes to `main`, only when the repository variable `CF_WORKER_NAME` exists (so forks stay inert), and waits for manual approval on the `production` environment. It restores nothing from the repo that is personal: `scripts/render-config.mjs` generates `couple.config.ts` and `wrangler.ci.jsonc` from variables.

| Where | Name | What |
|---|---|---|
| Environment `production` → **Secret** | `CLOUDFLARE_API_TOKEN` | Token with Workers Scripts:Edit, D1:Edit, Workers R2 Storage:Edit, Account Settings:Read. One token per project, so each can be revoked alone |
| Repository → **Variables** | `CLOUDFLARE_ACCOUNT_ID` | Your account id (not secret) |
| | `CF_WORKER_NAME`, `CF_D1_NAME`, `CF_D1_ID`, `CF_R2_BUCKET` | Your Cloudflare resources |
| | `CF_VAPID_PUBLIC`, `CF_VAPID_SUBJECT` | Public push key and contact |
| | `COUPLE_APP_NAME`, `COUPLE_SHORT_NAME`, `COUPLE_DESCRIPTION`, `COUPLE_PERSON1`, `COUPLE_PERSON2`, `COUPLE_MONEY_LOCALE`, `COUPLE_UTC_OFFSET` | Contents of `couple.config.ts` |
| | `PUBLIC_URL` (optional) | Enables a smoke test after deploy |

Runtime secrets (`VAPID_PRIVATE_JWK`, `TMDB_TOKEN`) stay only in Cloudflare (`wrangler secret put`); the pipeline never touches them. The deploy prints a D1 time-travel bookmark before applying migrations (no backups are uploaded as artifacts, since the repo is public). Set the token with `gh secret set CLOUDFLARE_API_TOKEN --env production` (it prompts for the value) and the rest with `gh variable set NAME`.

## Make it yours

Everything personal is in two git‑ignored files created by `npm run setup`:

- `couple.config.ts` — app name, the two display names, money locale, timezone offset for reminders
- `wrangler.jsonc` — your Cloudflare resource ids and public VAPID key

The internal person ids are `juandi` and `leli`. Treat them as *slot 1* and *slot 2*: they are what the database stores, and only the display names from `couple.config.ts` are ever shown.

## Secrets & what is (not) in this repository

- No credentials are committed. Secrets are Worker secrets (`VAPID_PRIVATE_JWK`, `TMDB_TOKEN`) or live in the git‑ignored `.dev.vars`.
- `wrangler.jsonc`, `couple.config.ts`, `.dev.vars` and `private/` are git‑ignored; only `*.example` templates are committed.
- Passwords are never stored: only a salted PBKDF2 hash in D1.

## License

[MIT](LICENSE)
