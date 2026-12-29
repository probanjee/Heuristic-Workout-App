# KINETIQ — Adaptive Fitness Platform

> *"VENI, VIDI, VICI"*

[![Live App](https://img.shields.io/badge/Live-heuristic--workout--app--seven.vercel.app-b4f135?style=flat&labelColor=0b0c0e&logo=vercel&logoColor=white)](https://heuristic-workout-app-seven.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-4cc38a?style=flat&labelColor=0b0c0e)](#author--license)
[![React 19](https://img.shields.io/badge/React-19.2-f4f4f5?style=flat&labelColor=0b0c0e&logo=react&logoColor=f4f4f5)](https://react.dev/)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-f4f4f5?style=flat&labelColor=0b0c0e&logo=typescript&logoColor=f4f4f5)](https://www.typescriptlang.org/)
[![Vite 7](https://img.shields.io/badge/Vite-7-b4f135?style=flat&labelColor=0b0c0e&logo=vite&logoColor=b4f135)](https://vite.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-d4d4d8?style=flat&labelColor=0b0c0e&logo=tailwindcss&logoColor=d4d4d8)](https://tailwindcss.com/)
[![tRPC 11](https://img.shields.io/badge/tRPC-11-e4e4e7?style=flat&labelColor=0b0c0e&logo=trpc&logoColor=e4e4e7)](https://trpc.io/)
[![Express 4](https://img.shields.io/badge/Express-4-d4d4d8?style=flat&labelColor=0b0c0e&logo=express&logoColor=d4d4d8)](https://expressjs.com/)
[![Neon PostgreSQL](https://img.shields.io/badge/Neon-PostgreSQL-4cc38a?style=flat&labelColor=0b0c0e&logo=postgresql&logoColor=4cc38a)](https://neon.tech/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.44-b4f135?style=flat&labelColor=0b0c0e&logo=drizzle&logoColor=b4f135)](https://orm.drizzle.team/)
[![Gemini AI](https://img.shields.io/badge/AI_Coach-Gemini_2.5_Flash-e4e4e7?style=flat&labelColor=0b0c0e&logo=googlegemini&logoColor=e4e4e7)](https://ai.google.dev/)
[![Cloudflare Turnstile](https://img.shields.io/badge/Security-Cloudflare_Turnstile-f4f4f5?style=flat&labelColor=0b0c0e&logo=cloudflare&logoColor=f4f4f5)](https://www.cloudflare.com/application-services/products/turnstile/)
[![PWA Offline-First](https://img.shields.io/badge/PWA-Offline--First-b4f135?style=flat&labelColor=0b0c0e)](client/public/manifest.webmanifest)
[![Tests](https://img.shields.io/badge/Tests-115_passing-4cc38a?style=flat&labelColor=0b0c0e&logo=vitest&logoColor=4cc38a)](https://vitest.dev/)
[![Hosted Free Tier](https://img.shields.io/badge/Cost-%240_Free_Tier-4cc38a?style=flat&labelColor=0b0c0e)](#environment-variables) means **I came, I saw, I conquered** in **Latin**

**KINETIQ** is a production-ready, full-stack adaptive workout web application and installable Progressive Web App (PWA). It pairs a **deterministic, server-owned training engine** with a guardrailed **multi-provider AI Session Coach**, a **Female / Male voice coach**, real locally hosted exercise GIFs, and **offline-first set logging** backed by **Neon Serverless PostgreSQL**.

- **Live App:** <https://heuristic-workout-app-seven.vercel.app>
- **Repository:** <https://github.com/probanjee/Heuristic-Workout-App>
- **Created & Maintained by:** [Prosun Banerjee](https://probanjee.vercel.app/)
- **Health Endpoint:** `GET /api/health`

---

## Table of Contents

1. [Project Proposal & Why I Built It](#project-proposal--why-i-built-it)
2. [Before vs. After — Previous App vs. New KINETIQ](#before-vs-after--previous-app-vs-new-kinetiq)
3. [What Was Implemented](#what-was-implemented)
4. [Tech Stack](#tech-stack)
5. [System Architecture](#system-architecture)
6. [Database Architecture](#database-architecture)
7. [Problems Faced & How I Fixed Them](#problems-faced--how-i-fixed-them)
8. [Local Setup & Scripts](#local-setup--scripts)
9. [Environment Variables](#environment-variables)
10. [Security & Deployment Notes](#security--deployment-notes)
11. [Author & License](#author--license)

---

## Project Proposal & Why I Built It

Most fitness apps fall into one of two traps:

1. **Rigid static templates** that prescribe the exact same sets and reps even when sleep drops, soreness spikes, or equipment is missing.
2. **Unconstrained LLM workout generators** that hallucinate unsafe volume, forget prior sessions, or break completely without an API key or strong gym Wi-Fi.

**KINETIQ solves both problems with a hybrid design:**

- **Deterministic server core (`workoutEngine.ts`):** Owns exercise selection, equipment filtering, fatigue/recovery volume scaling, rest intervals, and transparent reason codes (`GOAL_ALIGNMENT`, `EQUIPMENT_CONSTRAINT`, `TIME_CONSTRAINT`, `RECOVERY_ADJUSTMENT`, `PROGRESSIVE_OVERLOAD`).
- **Guardrailed AI phrasing (`invokeLLM`):** Explains *why* today's plan looks the way it does, gives form cues, and answers pacing questions strictly grounded in the user's real PostgreSQL profile and workout plan—never overwriting the planner.
- **Offline-first gym ergonomics:** Installable PWA with cached app shell, local animated exercise GIFs, rapid `+/-` set logging, interval timers with audio/haptic/voice cues, and a `localStorage` offline queue that flushes duplicate-safely (`clientEventId`) when connectivity returns.

---

## Before vs. After — Previous App vs. New KINETIQ

| Area | Previous Application (`Heuristic`) | New Production **KINETIQ** |
| :--- | :--- | :--- |
| **Brand & Identity** | Generic `Heuristic` text + Lucide `Zap` icon | Full **KINETIQ** rebrand with custom 3-path geometric **K** lightning emblem, `VENI, VIDI, VICI` slogan, matched PWA icons (`180`, `192`, `512`, maskable), and `Prosun Banerjee` portfolio footer button |
| **Landing & Onboarding UX** | Auth-wall first visit with heavy demo/sandbox banners | Open-first dark showcase landing page with dismissible sign-in modal, direct guest browsing of `/exercises`, and zero fake demo records or `"Demo data"` banners |
| **Visual System & Contrast** | Competing limes (`#c6ff38` + `#b4f135`), full-width neon header slab, stray blues (`#60a5fa`, `#4285F4`), WCAG contrast failures (`3.6:1–4.49:1`), sidebar clipped behind top bar | Rebalanced **60-30-10** obsidian/graphite design with quiet frosted header pill, centered logo, unified `#b4f135` lime accent, **zero blue colors**, all text/buttons passing **WCAG 2.1 AA/AAA** (`6.21:1–17.80:1`), raised `z-50` sidebar + scrim |
| **Exercise Media & Video** | `/fitness-storage/*.gif` proxy fell back to static photos or stick figures; `486.91 MB` raw recording blocked Git push | **8 local Public Domain animated GIFs** (`yuhonas/free-exercise-db`, `311–468 KB` each) with exact `#b4f135` tempo/breathing bars + compact **`2.03 MB` silent merged showcase MP4** with the new **K** + slogan outro |
| **Authentication** | Apple button, loose password rules, optional email verification, mock fallback risk, broken OAuth/env parsing | **Apple UI removed**; 5-rule strong password policy + live checklist; **mandatory email OTP** + production confirmation/welcome mail via **Nodemailer SMTP**; **Google OAuth** + welcome mail; **Cloudflare Turnstile**; fail-closed production env checks; `sessionVersion` revocation |
| **AI Coach** | Single provider (`AI_GATEWAY_API_KEY`) failed with `403`, fell back to static text; cluttered keyboard-hint bar | **Multi-provider failover** (**Gemini 2.5 Flash** → OpenAI → Vercel AI Gateway → deterministic fallback) with instant skip on `400/401/403/404/422`; clean prompt footer (`Enter`/`Shift+Enter` hint removed) |
| **Voice Coaching** | No selectable voice gender; initial Speech API stuttered/flickered on Chrome & Edge | Synced **Female / Male** voice coach across `/workout` & `/assistant` (`localStorage`), prefers local OS voices, retains active utterance ref, `80ms` post-`cancel()` delay, sentence chunking (`≤ 180` chars) for smooth flicker-free playback |
| **Database & Integrity** | Unmigrated schema, missing FKs, no email-case uniqueness or idempotency key, missing hot-path indexes | **Neon Serverless PostgreSQL** with `0000` + `0001` migrations applied: 9 normalized tables, `ON DELETE cascade`/`restrict` FKs, lowercased unique email index, `sessionVersion`, `clientEventId` idempotency, and 5 hot-path indexes |
| **Performance & Bundle** | Dev Vite plugins leaked into prod; `dist/__fitness__` assets shipped; `~2.1 MB` monolithic JS bundle | Stripped dev plugins in prod + `closeBundle()` guard asserting no `dist/__fitness__`; route-level `React.lazy()` code-splitting + vendor chunks (`index` shrunk to **`~545 kB`**) |
| **Vercel Serverless** | `TS2339` Express type errors; `500 ERR_MODULE_NOT_FOUND` on cold start; `/api/health` returned `index.html` | Hoisted `@types/*` via `.npmrc`; bundled `server/vercelApp.ts` → `build/vercel-api.js` via `esbuild`; committed 3-line `api/index.js` wrapper; tightened SPA rewrite to `/((?!api/).*)` |

---

## What Was Implemented

### Authentication & Security

- Email sign-up/sign-in with live 5-rule strong password validation (8+ chars, uppercase, lowercase, number, special character).
- Mandatory 6-digit email OTP verification (HMAC-SHA256 hashed in `auth_challenges`), resend cooldown, and SMTP welcome/confirmation emails via `nodemailer`.
- Google OAuth 2.0 with automatic welcome email delivery on first sign-in.
- Phone + OTP flow (configurable via Twilio / production mode).
- Cloudflare Turnstile bot protection on signup, password reset request/confirm, email OTP resend, and phone OTP endpoints.
- 7-day HTTP-only HS256 JWT sessions (`jose`, `sameSite: "lax"`) with `users.sessionVersion` revocation (`auth.logoutAll`, password change/reset).
- OWASP scrypt password hashing (`N=131072, r=8, p=1`), non-enumerating signup responses, sliding-window rate limiting (`server/rateLimit.ts`), CSP-Report-Only & hardening headers (`vercel.json`, `server/security.ts`).

### Adaptive Training & Active Workout Execution

- Deterministic workout generation (`server/workoutEngine.ts`) adapting sets, rest, and movement selection to goal, duration, level, equipment toggles, exclusions, sleep, and fatigue.
- Spotlight workout stage + session sequence with **real animated GIF demonstrations**, form cues, rapid `+/-` steppers for reps, load (kg), and RPE.
- Session elapsed timer (persisted in `localStorage`, pause/resume), timed-hold interval rings, audio/haptic cues, `aria-live="polite"` announcements, and synced **Female / Male** voice coach callouts (`session start`, `halfway`, `3-2-1`, `interval complete`, `set logged`, `workout complete`).
- **Offline-first logging:** `localStorage` queue with automatic reconnect replay and `clientEventId` deduplication.

### AI Session Coach, Analytics & Platform Modules

- Grounded **Session Coach** (`/assistant`) backed by `coach_messages` persistence, focus-exercise chips, Markdown rendering (`streamdown`), **multi-provider LLM failover** (verified live on `gemini-2.5-flash`), and synced **Female / Male** voice auto-read.
- **Exercise Library** (`/exercises`), **Recommendations** (`/recommendations`), **Progress Analytics** (`/progress` with Recharts), **History** (`/history`), **Consistency** (`/consistency`), **Notifications & Reminders** (`/notifications`), **Onboarding** (`/onboarding`), and **Profile / Settings / Wearable Recovery Imports** (`/profile`, `/settings` supporting Apple Health, Google Health Connect, Garmin).
- Full account deletion (`profile.deleteAccount`) cascading cleanly through user data.

### Branding, Accessibility & PWA

- Custom geometric **K** vector mark (`KinetiqLogo.tsx`) + `VENI, VIDI, VICI` slogan in footer & video outro; regenerated PNG/SVG PWA icons.
- WCAG 2.1 AA/AAA contrast across dark obsidian (`#0b0c0e`), charcoal (`#111215`), graphite (`#17191e` / `#1f2229`), silver (`#e4e4e7`), muted (`#a1a1aa`), emerald (`#4cc38a`), destructive (`#f87171`), and unified lime (`#b4f135`).
- Skip-to-content link, route-change focus/title management, `prefers-reduced-motion` + `saveData` video gating, 44px touch targets, and release-versioned Service Worker (`sw.js`).
- GitHub Actions CI (`.github/workflows/ci.yml`) and **42 test files / 115 passing tests**.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19 (`19.2.1`), TypeScript `5.9`, Vite `7`, Wouter `3` (routing) |
| **Styling & UI** | Tailwind CSS `v4`, Radix UI primitives, Lucide icons, Framer Motion `12`, Recharts `2`, Sonner, `input-otp`, Streamdown |
| **Data & Forms** | TanStack Query `5`, tRPC `11` (`client`, `react-query`, `server`), React Hook Form `7`, Zod `4`, SuperJSON |
| **Backend / API** | Node.js (ESM), Express `4`, tRPC `11`, bundled with `esbuild` (`dist/server.js` standalone & `build/vercel-api.js` via `api/index.js`) |
| **Database & ORM** | **Neon Serverless PostgreSQL** (`@neondatabase/serverless`, `postgres-js` fallback), Drizzle ORM `0.44`, `drizzle-kit` `0.31` |
| **Auth & Security** | Custom JWT (`jose 6`), OWASP `scrypt`, HMAC-SHA256 OTP, Google OAuth 2.0, Nodemailer `11` (SMTP), Cloudflare Turnstile, custom rate limiter |
| **Storage, AI & Media** | Vercel Blob `3`, **Gemini 2.5 Flash** / OpenAI / Vercel AI Gateway failover, Web Speech API voice coach, local Public Domain GIFs, muted H.264 showcase MP4 |
| **PWA & Offline** | Web App Manifest, release-versioned Service Worker (`sw.js`), `localStorage` offline set queue |
| **Testing & CI** | Vitest `2`, jsdom `30`, Testing Library, `tsc --noEmit`, Prettier `3`, `tsx`, `pnpm 10`, GitHub Actions CI |
| **Hosting** | Vercel (static `dist/` + serverless `/api/*`) |

---

## System Architecture

KINETIQ uses a **deterministic-core, AI-phraser** architecture across a clean SPA + serverless API boundary:

```mermaid
flowchart LR
  subgraph Client["Client · React 19 PWA"]
    UI["Lazy-Loaded Routes & Active Workout Stage"]
    SW["sw.js Shell Cache + localStorage Offline Queue"]
    VC["Voice Coach (Web Speech API · Local OS Voices)"]
    MEDIA["Local GIFs (/exercises/*) & Muted MP4"]
  end

  subgraph API["Vercel Serverless API · Express 4 + tRPC 11"]
    SEC["Security Headers + Rate Limiter + Turnstile"]
    AUTH["JWT (jose) + sv Revocation + OAuth + SMTP OTP"]
    ENG["Deterministic Workout Engine (workoutEngine.ts)"]
    LLM["LLM Failover (Gemini → OpenAI → AI Gateway)"]
    CRON["Disabled Scheduled Hooks (reminders / streaks)"]
  end

  subgraph Data["Cloud Storage & Persistence"]
    DB[("Neon Serverless PostgreSQL · 9 Tables")]
    BLOB[("Vercel Blob · Avatars")]
  end

  UI --> SW
  UI --> VC
  UI --> MEDIA
  SW -- "HTTPS + SuperJSON (clientEventId)" --> SEC
  SEC --> AUTH
  AUTH --> ENG
  AUTH --> LLM
  CRON --> DB
  ENG --> DB
  LLM --> DB
  AUTH --> DB
  AUTH --> BLOB
```

### Repository Structure

```text
client/
  public/
    exercises/        # 8 local Public Domain animated exercise GIFs
    icons/            # K-emblem SVG & PNG PWA icons (180/192/512/maskable)
    images/           # Hero/stage studio imagery & showcase poster
    videos/           # Muted 17s merged kinetiq-showcase.mp4
    manifest.webmanifest
    sw.js
  src/
    components/       # AuthEntry, AIChatBox, DashboardLayout, KinetiqLogo, TurnstileField, ui/
    contexts/         # PreviewContext
    lib/              # authValidation, offlineQueue, trpc, voiceCoach
    pages/            # Home, Workout, Assistant, History, Progress, Onboarding, PlatformModules
server/
  _core/              # index.ts, oauth.ts, cookies.ts, env.ts, llm.ts, sdk.ts, trpc.ts, storageProxy.ts
  auth/               # router.ts, service.ts, providers.ts, turnstile.ts
  db.ts               # Neon/TCP Drizzle client & typed queries
  rateLimit.ts        # Sliding-window IP, email, and user rate limiters
  routers.ts          # 12 tRPC routers (auth, exercises, profile, workout, assistant, etc.)
  security.ts         # CSP & response security headers
  vercelApp.ts        # Express app bundled to build/vercel-api.js
  workoutEngine.ts    # Authoritative deterministic workout planner & exercise catalog
api/index.js          # Committed 3-line Vercel entrypoint re-exporting build/vercel-api.js
drizzle/
  schema.ts           # Canonical 9-table PostgreSQL schema
  0000_worthless_groot.sql
  0001_integrity_and_indexes.sql
shared/               # Shared constants & error helpers
```

---

## Database Architecture

Persisted in **Neon Serverless PostgreSQL** (pooled `-pooler` endpoint over `@neondatabase/serverless` HTTP/WebSocket driver in serverless, `postgres-js` TCP fallback for self-hosted Postgres) and managed via **Drizzle ORM**.

### Entity-Relationship Diagram (9 Tables)

```mermaid
erDiagram
  USERS ||--o| USER_PROFILES : "has profile (cascade)"
  USERS ||--o{ AUTH_CHALLENGES : "triggers (cascade)"
  USERS ||--o{ DAILY_WORKOUTS : "owns (cascade)"
  USERS ||--o{ COACH_MESSAGES : "sends/receives (cascade)"
  DAILY_WORKOUTS ||--o{ WORKOUT_EXERCISES : "contains (cascade)"
  EXERCISES ||--o{ WORKOUT_EXERCISES : "referenced by (restrict)"
  WORKOUT_EXERCISES ||--o{ WORKOUT_SETS : "logs (cascade)"
  DAILY_WORKOUTS ||--o| WORKOUT_FEEDBACK : "rated by (cascade)"

  USERS {
    serial id PK
    varchar openId UK
    varchar email "unique lower(email)"
    text passwordHash "OWASP scrypt"
    int sessionVersion "JWT revocation"
    varchar phoneNumber UK
    timestamp emailVerifiedAt
    timestamp phoneVerifiedAt
    text role "user | admin"
  }
  USER_PROFILES {
    serial id PK
    int userId FK, UK
    int onboardingCompleted
    varchar primaryGoal
    varchar fitnessLevel
    int workoutDaysPerWeek
    int workoutDurationMinutes
    text equipment
    text exerciseExclusions
    int sleepQuality
    int fatigueLevel
    varchar recoveryFeeling
  }
  AUTH_CHALLENGES {
    serial id PK
    int userId FK "nullable"
    varchar identifier
    text channel "phone | email"
    text purpose "phone_login | email_verification | password_reset"
    varchar challengeHash "HMAC-SHA256"
    int attemptCount
    timestamp expiresAt
    timestamp consumedAt
  }
  EXERCISES {
    serial id PK
    varchar slug UK
    varchar name
    varchar primaryMuscle
    varchar equipment
    text difficulty
    varchar movementPattern
    int defaultSets
    varchar defaultReps
    int restSeconds
  }
  DAILY_WORKOUTS {
    serial id PK
    int userId FK
    varchar workoutDate "YYYY-MM-DD"
    varchar title
    varchar goal
    int durationMinutes
    text reasonCodes
    text status "planned | in_progress | completed | skipped"
  }
  WORKOUT_EXERCISES {
    serial id PK
    int workoutId FK
    int exerciseId FK
    int position
    int sets
    varchar reps
    int restSeconds
  }
  WORKOUT_SETS {
    serial id PK
    int workoutExerciseId FK
    int setNumber
    varchar targetReps
    int actualReps
    int loadKg
    int perceivedExertion
    varchar clientEventId UK "offline idempotency"
  }
  WORKOUT_FEEDBACK {
    serial id PK
    int workoutId FK, UK
    int energy
    int difficulty
    text notes
  }
  COACH_MESSAGES {
    serial id PK
    int userId FK
    text role "user | assistant"
    text content
    varchar focusExerciseSlug
    timestamp createdAt
  }
```

### Integrity Constraints & Hot-Path Indexes (`0001_integrity_and_indexes.sql`)

| Constraint / Index | Table | Purpose |
| :--- | :--- | :--- |
| `users_email_lower_idx` (unique) | `users` | Prevents duplicate accounts differing only by email casing |
| `workout_sets_clientEventId_unique` | `workout_sets` | Guarantees idempotent replay when offline set queues flush |
| `auth_challenges_identifier_purpose_idx` | `auth_challenges` | Fast OTP lookup and rate/expiry checks |
| `daily_workouts_user_date_idx` | `daily_workouts` | Instant lookup of today's plan and workout history |
| `workout_exercises_workout_idx` | `workout_exercises` | Fast join of ordered exercises for a session |
| `workout_sets_exercise_idx` | `workout_sets` | Fast retrieval of logged sets and progress aggregation |
| `coach_messages_user_created_idx` | `coach_messages` | Ordered AI Coach history hydration |
| `ON DELETE cascade` / `restrict` | All 8 FKs | Clean GDPR-style account deletion (`profile.deleteAccount`) while preventing accidental deletion of referenced system exercises |

---

## Problems Faced & How I Fixed Them

| Problem | Root Cause | Fix Applied |
| :--- | :--- | :--- |
| **Vercel build `TS2339` Express & `CookieOptions` errors** | `pnpm` strict isolation prevented `@types/express-serve-static-core` from resolving cleanly on Vercel | Added `.npmrc` (`public-hoist-pattern[]=@types/*`), pinned `@types/express-serve-static-core@4.19.6`, regenerated `node_modules` |
| **Live `500 ERR_MODULE_NOT_FOUND` on Vercel & `/api/health` returning `index.html`** | Node 24 ESM could not resolve unbundled relative TS imports, and gitignored `api/index.js` did not exist when Vercel CLI scanned `api/` before `buildCommand` | Moved Express app to `server/vercelApp.ts`, bundled via `esbuild` (`build:api`) into `build/vercel-api.js`, committed a 3-line `api/index.js` wrapper, tightened SPA rewrite to `/((?!api/).*)` |
| **GitHub push rejected (`GH001: 486.91 MB > 100 MB`)** | A large raw screen-recording `.mp4` was committed in git history | Replaced with a compact, muted `2.03 MB` H.264 showcase reel (`client/public/videos/kinetiq-showcase.mp4`) |
| **Database unreachable / `42P01 relation "exercises" does not exist`** | Neon PostgREST Data API URL was confused with the PostgreSQL connection string, and the new Neon DB had 0 tables | Configured the pooled `postgresql://...` `DATABASE_URL`, applied `0000_worthless_groot.sql` and `0001_integrity_and_indexes.sql`, verified `/api/health` returns `200 connected: true` |
| **Google OAuth `Error 400: redirect_uri_mismatch` & stale UI banner** | Missing callback URIs in Google Cloud Console, and `AuthEntry.tsx` discarded JSON returned on `503` `/api/health` | Registered `http://localhost:3000/api/auth/google/callback` and `https://heuristic-workout-app-seven.vercel.app/api/auth/google/callback`; updated `AuthEntry.tsx` to parse `res.ok \|\| res.status === 503` |
| **AI Coach showed `"Live LLM phrasing failed"`** | `resolveLlmTransport()` selected `AI_GATEWAY_API_KEY` first with zero fallback; probing returned `403 customer_verification_required` while `GEMINI_API_KEY` returned `200 OK` | Reordered transports (`forge` → `gemini` → `openai` → `ai-gateway`), added multi-provider failover, skipped retries on `400/401/403/404/422`, and normalized bare model names for AI Gateway; verified live `gemini-2.5-flash` response |
| **Broken stick-figure placeholders instead of exercise GIFs** | `server/workoutEngine.ts` pointed to `/fitness-storage/*.gif`, which silently redirected to static JPEGs when legacy Forge storage wasn't configured | Built 8 crisp Public Domain (`yuhonas/free-exercise-db`) local animated GIFs in `client/public/exercises/` with palette-reserved `#b4f135` tempo bars (no dither bleed, full head-to-toe 3:2 framing) |
| **AI voice assistant flickered, stuttered, or cut off** | `synth.cancel()` immediately before `speak()`, preference for buffered `"Online (Natural)"` cloud voices, GC-collected local utterance refs, and long single-utterance Chrome timeouts | Retained module-level `activeUtterance`, preferred `localService: true` voices, waited `80ms` after `cancel()` with monotonic sequence tokens, called `synth.resume()` when paused, and chunked long replies into sentences (`≤ 180` chars) |
| **Contrast failures, competing limes, stray blues & clipped sidebar** | `#85858b`/`#71717a`/`#6a6a72`/`#e5484d` fell below WCAG AA (`3.6:1–4.49:1`), full-width `#c6ff38` header overpowered accents, `#60a5fa` & `#4285F4` remained, and sidebar `z-10` sat under header `z-30` | Upgraded tokens to `#a1a1aa` & `#f87171`/`#0b0c0e`, rebalanced header to quiet frosted `#111215/90` glass pill, unified `#b4f135`, replaced both blues with `#e4e4e7`/`#f4f4f5`, raised sidebar to `z-50` with `z-40` scrim |

---

## Local Setup & Scripts

```bash
pnpm install
cp .env.example .env   # Fill DATABASE_URL, JWT_SECRET (32+ chars), SMTP_*, GOOGLE_*, GEMINI_API_KEY
pnpm db:push           # Apply schema migrations (or run 0000 + 0001 SQL manually against Neon)
pnpm dev               # Start Express + Vite dev server on http://localhost:3000
```

| Command | Purpose |
| :--- | :--- |
| `pnpm dev` | Local Express + Vite dev server with HMR |
| `pnpm check` | Strict TypeScript type check (`tsc --noEmit`) |
| `pnpm test` | Vitest unit & full-route integration suite (`42` files, `115` tests) |
| `pnpm build` | Production Vite client build + `esbuild` standalone server (`dist/server.js`) |
| `pnpm run build:api` | Bundles `server/vercelApp.ts` → `build/vercel-api.js` for Vercel serverless |
| `pnpm db:push` | Drizzle Kit generate + migrate |

---

## Environment Variables

Required in production (`NODE_ENV=production` fails closed if missing or if `AUTH_*_MODE=mock`):

- `DATABASE_URL` — Neon **pooled** PostgreSQL connection string (`postgresql://...-pooler.../neondb?sslmode=require`)
- `JWT_SECRET` — Random signing secret (minimum 32 characters)
- `AUTH_EMAIL_MODE` — `smtp` (recommended) or `resend`
- `SMTP_HOST`, `SMTP_PORT` (`465` + `SMTP_SECURE=true`, or `587` + `false`), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- **AI Coach (recommended):** `GEMINI_API_KEY` (optional: `GEMINI_MODEL`, `OPENAI_API_KEY`, `AI_GATEWAY_API_KEY`)
- **OAuth & Bot Protection (optional):** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `VITE_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, `TURNSTILE_HOSTNAMES`
- **Storage & SMS (optional):** `BLOB_READ_WRITE_TOKEN`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` (`AUTH_MODE=production`, `AUTH_OTP_MODE=production`)
- **Analytics & Proxy (optional):** `VITE_ANALYTICS_ENDPOINT`, `VITE_ANALYTICS_WEBSITE_ID`, `TRUST_PROXY=true` (`VERCEL=1` trusted automatically)

---

## Security & Deployment Notes

- **Vercel deployment:** `vercel.json` runs `vite build && pnpm run build:api`, serves `dist/`, applies security headers (`CSP-Report-Only`, `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`), and routes `/api/*` to `api/index.js`.
- **Rate limiting:** Sliding-window limiter in `server/rateLimit.ts` (for multi-region serverless scale, pair with Upstash Redis or Cloudflare Rate Limiting).
- **Scheduled callbacks:** `/api/scheduled/reminders` and `/api/scheduled/streak-alerts` remain guarded until wired to Vercel Cron or Cloudflare Cron Triggers with `CRON_SECRET`.
- **Health check:** `GET /api/health` returns `200` when DB and services are healthy (`503` if `DATABASE_URL` is configured but unreachable).

---

## Author & License

Created and maintained by **[Prosun Banerjee](https://probanjee.vercel.app/)**.  
Exercise GIF source imagery: `yuhonas/free-exercise-db` (Public Domain / Unlicense).  
Licensed under the **MIT License**.
