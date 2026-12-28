# KINETIQ — Adaptive Fitness Platform

KINETIQ is a full-stack adaptive workout web app and PWA built with **React 19**, **Vite**, **Wouter**, **TanStack Query**, **tRPC v11**, **Express 4**, **Drizzle ORM**, and **Neon PostgreSQL**. It combines a deterministic server-owned workout engine with an optional guardrailed AI session coach, interval timer cues, offline set queueing, and wearable recovery imports.

## Stack

- **Frontend:** React 19, TypeScript, Vite 7, Tailwind CSS 4, Radix UI, Wouter, TanStack Query, Recharts, Framer Motion
- **Backend:** Single Express 4 + tRPC v11 server (bundled via `esbuild` for Node or Vercel serverless function `api/index.js`)
- **Database:** PostgreSQL (Neon serverless HTTP driver on `*.neon.tech` / `*.neon.build`, `postgres-js` TCP otherwise) with Drizzle ORM
- **Storage:** Vercel Blob (`BLOB_READ_WRITE_TOKEN`) for profile avatars, with inline fallback
- **Auth:** Custom httpOnly JWT sessions (`jose`, 7-day expiry, `sameSite: "lax"`, `sessionVersion` revocation), scrypt password hashing (`N=2^17, r=8, p=1`), HMAC-SHA256 6-digit OTP challenges, Google OAuth 2.0, SMTP email delivery (`nodemailer`), optional Resend/Twilio
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) running `pnpm check`, `pnpm test`, `pnpm build`, `pnpm run build:api`, and verifying `dist/__fitness__` does not exist

## Architecture

- `client/` — SPA routes (lazy-loaded except `Home`), PWA shell (`manifest.webmanifest`, release-versioned `sw.js`), guest preview mode (clearly marked **Demo data** banner)
- `server/` — Express entrypoint (`_core/index.ts`), Vercel serverless handler (`vercelApp.ts`), tRPC router (`routers.ts`), deterministic planner (`workoutEngine.ts`, `recommendations.ts`), auth & providers (`auth/`), DB queries (`db.ts`), rate limiting (`rateLimit.ts`)
- `drizzle/` — PostgreSQL schema (`schema.ts`) and SQL migrations (`0000_worthless_groot.sql`, `0001_integrity_and_indexes.sql`)
- `shared/` — Shared constants and error helpers

## Quick Start

```bash
pnpm install
cp .env.example .env   # fill DATABASE_URL, JWT_SECRET (32+ chars), SMTP_*, GOOGLE_*
pnpm db:push           # or apply drizzle/0001_integrity_and_indexes.sql against an existing DB
pnpm dev               # http://localhost:3000
```

## Scripts

| Command | Purpose |
| :--- | :--- |
| `pnpm dev` | Local Express + Vite dev server |
| `pnpm check` | TypeScript strict check (`tsc --noEmit`) |
| `pnpm test` | Vitest unit and integration tests |
| `pnpm build` | Vite client build + `esbuild` server bundle (`dist/server.js`) |
| `pnpm run build:api` | Bundles `server/vercelApp.ts` into `api/index.js` for Vercel |
| `pnpm db:push` | Drizzle Kit migration generate + migrate |

## Environment Variables

Required in production (`NODE_ENV=production` fails closed on missing values or `AUTH_*_MODE=mock`):

- `DATABASE_URL` — **Use Neon's pooled connection string** (`-pooler`) for serverless deployments
- `JWT_SECRET` — Random secret, minimum 32 characters
- `AUTH_EMAIL_MODE` — `smtp` (recommended) or `resend`
- `SMTP_HOST`, `SMTP_PORT` (`465` + `SMTP_SECURE=true`, or `587` + `false`), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` (`AUTH_MODE=production`, `AUTH_OTP_MODE=production`), `BLOB_READ_WRITE_TOKEN`, `AI_GATEWAY_API_KEY` / `OPENAI_API_KEY` / `GEMINI_API_KEY`
- Optional analytics (only injected when both are set): `VITE_ANALYTICS_ENDPOINT`, `VITE_ANALYTICS_WEBSITE_ID`
- Optional self-hosted proxy trust: `TRUST_PROXY=true` (`VERCEL=1` is trusted automatically)

## Security & Data Notes

- **Sessions & CSRF:** 7-day HS256 JWTs stored in `httpOnly`, `sameSite: "lax"` cookies (`secure` on HTTPS). Changing/resetting a password or calling `auth.logoutAll` increments `users.sessionVersion`, invalidating all existing tokens.
- **Rate limiting:** In-memory sliding window in `server/rateLimit.ts` (per-IP API/auth limits, per-email login throttling, per-user AI coach limit). In multi-instance serverless production, back with Upstash Redis or Cloudflare Rate Limiting.
- **Health data & retention:** Profile metrics (age, height, weight, sleep, fatigue, notes) are restricted to the authenticated owner via tRPC ownership checks and never logged in error formatters. Users can delete their account and cascade-delete all workout/profile/coach records via **Profile → Delete account** (`profile.deleteAccount`).
- **Database safety:** Foreign keys, lowercased unique email index, `workout_sets.clientEventId` idempotency for offline retries, and hot-path indexes live in `drizzle/0001_integrity_and_indexes.sql`. Enable Neon point-in-time recovery (PITR), statement timeouts, and separate dev/prod branches before onboarding users.
- **Scheduled reminders/streaks:** `/api/scheduled/reminders` and `/api/scheduled/streak-alerts` are intentionally disabled until wired to Vercel Cron (or Cloudflare Cron Triggers) with `CRON_SECRET`.

## Deployment (Vercel)

- Live URL: `https://heuristic-workout-app-seven.vercel.app`
- `vercel.json` runs `vite build && pnpm run build:api`, serves `dist/`, applies security headers (`CSP-Report-Only`, `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`) to all routes, and routes `/api/*` to the bundled `api/index.js`.
- Health check: `GET /api/health` (returns `200` when healthy, `503` if `DATABASE_URL` is configured but unreachable).

## License

MIT
