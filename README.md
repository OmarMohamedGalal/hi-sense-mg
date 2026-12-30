# Hi-sense MG

Store catalog for Hi-sense MG (used laptops & PC parts, Heliopolis, Cairo).
Next.js 16 + TypeScript + Tailwind 4, deployed on Vercel, data in Redis.

Live: https://hi-sense-mg.vercel.app

## How it works

- Public catalog: home, `/laptops`, `/pcs`, `/product/[id]`, `/contact`.
  Arabic (RTL) by default, English toggle in the navbar. Counts and prices
  always come from the live catalog — no hardcoded statistics.
- Admin (`/admin`, login required): the core workflow is uploading an Excel
  file. A **laptop sheet** (name contains "laptop", or first row mentions
  "lap top"/"notebook"; columns: model | specs | price, with section-header
  rows) replaces **laptops only**. Any other sheet (item | price) replaces
  **PC parts only**. Imports are compared smartly (new / removed / unchanged,
  unchanged products keep their IDs), a backup snapshot is taken first, and
  the import is written to the audit log. `.xlsx` and `.csv`, max 5MB.
- Facebook: from the admin panel you choose each time — publish a catalog
  post (server-rendered image + Arabic caption), generate & publish a reel
  (rendered in the browser, uploaded server-side), download post images
  manually (ZIP), or tick "publish after Excel update". Every publish shows
  the exact text and needs confirmation; identical catalogs are refused
  within one hour unless forced.

## Data model (Redis)

| Key | Type | Contents |
| --- | --- | --- |
| `hisense:v2:products` | HASH | field = product id, value = JSON |
| `hisense:v2:users` | HASH | field = lowercase email, value = JSON (bcrypt hash) |
| `hisense:v2:meta` | HASH | last import time, Facebook publish state |
| `hisense:v2:audit` | LIST | last 200 admin actions |
| `hisense:v2:backup:<ts>` | STRING | catalog snapshot before each import (30-day TTL, last 10 kept) |
| `hisense:v2:rl:*` | STRING | rate-limit counters |

Legacy keys `hisense:products` / `hisense:users` (single JSON blobs) are
migrated lazily to v2 on first use and **never deleted**, so rolling back to
the old code keeps working. Category replacement is a single Redis MULTI
after the backup, so a crash cannot half-wipe the catalog. Rollback to the
latest backup is available in the admin panel (current state is backed up
first, so rollback is itself undoable).

Without `REDIS_URL`, production fails closed. In development only, a
file-backed store (`.dev-store.json`, gitignored) seeded from
`public/data/products.json` is used; set `DEV_ADMIN_EMAIL` +
`DEV_ADMIN_PASSWORD` to seed a local admin.

## Environment variables

Names only — set real values in Vercel / `.env.local`, never commit them.
See `.env.example`.

| Name | Required | Purpose |
| --- | --- | --- |
| `REDIS_URL` | production | Redis connection string |
| `JWT_SECRET` | yes | Session signing secret, **min 32 chars, no fallback**. Rotate it if it was ever shared. |
| `FACEBOOK_PAGE_ID` | for publishing | Facebook Page id |
| `FACEBOOK_PAGE_ACCESS_TOKEN` | for publishing | Page access token (server-only, never exposed) |
| `NEXT_PUBLIC_SITE_URL` | no | Public site URL used in post text |
| `ADMIN_EMAILS` | no | Comma-separated admin allowlist (extra check on top of DB role) |
| `ALLOW_REGISTRATION` | no | Customer registration is open by default (cart + WhatsApp checkout); `false` closes it |
| `DEV_ADMIN_EMAIL` / `DEV_ADMIN_PASSWORD` | dev only | Seed a local admin in the dev file store |
| `ADMIN_RESET_TOKEN` | temporary | One-time admin password reset token (min 32 chars) for `/admin-reset`; burned after first use — remove it from the env afterwards |
| `ADMIN_RESET_EMAIL` | no | Admin email for the reset flow (default `admin@hisense.com`) |

## Security notes

- No hardcoded JWT fallback (the old one was in this public repo — rotate
  `JWT_SECRET` on deploy). Sessions: HS256 via `jose`, iss/aud checked, 24h,
  `httpOnly` + `SameSite=strict` cookie.
- Admin routes re-check the user in the DB (role must still be `Admin`), plus
  optional `ADMIN_EMAILS` allowlist, origin/CSRF check, and Redis rate limits
  on login/register/upload/publish.
- Login returns a generic error with a dummy bcrypt compare (no user
  enumeration). Customer registration is open (role forced to `User`
  server-side; `ALLOW_REGISTRATION=false` is the kill switch).
- Uploads: size/extension/magic-byte checks, sheet/row/column/cell limits,
  price bounds, dedupe. Parsed with `exceljs` + a safe CSV parser (the old
  `xlsx@0.18.5` had known vulnerabilities).
- Security headers (CSP, frame denial, nosniff, referrer/permissions policy,
  HSTS in production) via `next.config.ts`.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in values
npm run dev
```

Create/reset the admin:

```bash
REDIS_URL=... ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long-password' npm run create-admin
# or: node --env-file=.env.local scripts/create-admin.mjs
```

Regenerate the import test files: `npm run create-test-excel`
(`test-files/test-laptops-only.xlsx`, `test-files/test-pcs-only.xlsx`).

Checks: `npm run typecheck`, `npm run lint`, `npm run build`.
