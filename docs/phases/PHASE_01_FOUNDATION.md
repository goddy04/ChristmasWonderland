# PHASE_01_FOUNDATION.md — Project Foundation

**Phase:** Phase 1 – Project Foundation  
**Phase Status:** In Progress  
**Active Feature:** `F1.3` – Prisma + PostgreSQL Connectivity & Health Endpoint (`feature/database-connection-health`)  
**Completion Status:** In Progress (`F1.1`–`F1.2` Completed – Approved; `F1.3` Implemented – Awaiting Owner Testing)

---

## 1. Phase Objective

Establish a maintainable, type-safe, cleanly linted and formatted Next.js + React + TypeScript full-stack foundation with PostgreSQL database connectivity, structured error handling and logging, luxury Christmas Wonderland visual design tokens, and reusable core layouts.

---

## 2. Requirements

Derived from `MASTER_BUILD_PROMPT.md` Phase 1 and `MASTER_IMPLEMENTATION_PLAN.md`:
- **F1.1 (`feature/project-bootstrap`):** Next.js App Router + React + strict TypeScript + Tailwind CSS + ESLint + Prettier + Vitest + luxury Christmas design tokens & locally hosted typography (`Playfair Display`, `Lora`, `Inter`) + `prefers-reduced-motion` support. *(Completed – Approved)*
- **F1.2 (`feature/env-errors-logging`):** Zod-validated environment configuration, `.env.example`, structured `AppError` hierarchy, API response envelope helpers, redacting logger, injectable UTC `Clock`, and festive Next.js error/404 boundaries. *(Completed – Approved)*
- **F1.3 (`feature/database-connection-health`):** Prisma + PostgreSQL connectivity and `GET /api/health`. *(Implemented – Awaiting Owner Testing)*
- **F1.4 (`feature/festive-layout-foundation`):** Reusable festive shell layouts, `LoadingState`, `ErrorState`, `ConfirmationDialog`, and initial `/admin/login` shell. *(Pending F1.3 approval)*

---

## 3. Technical Approach (F1.1 & F1.2)

### F1.1 (Approved)
- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript 5.8 (`strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, `@/*` path alias).
- **Styling & Theme:** Tailwind CSS v4 (`@tailwindcss/postcss`) with `@theme inline` luxury Christmas tokens (`Midnight Pine #03140F`, `Deep Emerald #0A3327`, `Christmas Crimson #8B1122`, `Warm Gold #D4AF37`, `Champagne Ivory #F9F3E5`, `Letter Parchment #FBF6EC`).
- **Locally Hosted Typography:** Installed `@fontsource/playfair-display`, `@fontsource/lora`, and `@fontsource/inter` as local WOFF2 packages rather than external CDN Google Font fetches so builds work 100% offline, CSP remains tight, and fonts load with zero third-party network dependency.
- **Code Quality & Testing:** ESLint 9 flat config extending `next/core-web-vitals` and `next/typescript`, Prettier formatting enforcement, and Vitest + React Testing Library (`jsdom`) configured for unit and component tests.
- **Zero Fake/Placeholder Controls:** The bootstrap root page (`src/app/page.tsx`) verifies the luxury Christmas visual identity, typography, parchment surface readability, and responsive layout without introducing non-functional buttons or mocked backend state.

### F1.2 (Implemented – Awaiting Approval)
- **Environment Validation (`src/lib/config/env.ts` & `.env.example`):** Strict Zod schema validating `NODE_ENV`, `APP_URL` (required in production), `DATABASE_URL` / `DIRECT_URL` / `TEST_DATABASE_URL` (`postgresql://` scheme check), `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` (Argon2id `$argon2id$` PHC prefix check), `ADMIN_SESSION_TTL_HOURS` (`1..168`), and `LOG_LEVEL`. `EnvValidationError` reports only variable names and validation reasons — never raw secret values.
- **Typed Error Hierarchy (`src/lib/errors/app-error.ts`) & API Envelope (`src/lib/api/response.ts`):** Canonical `ErrorCode` union and HTTP subclasses (`400`, `401`, `403`, `404`, `409`, `429` with `Retry-After`, `503`), `apiSuccess()` with default `Cache-Control: no-store`, `apiError()` converting `AppError`, `ZodError`, and unexpected `500` failures into sanitized JSON payloads without ever leaking SQL or stack traces, plus `withApiErrorHandling()` wrapper.
- **Secret-Redacting Structured Logger (`src/lib/logging/logger.ts`):** JSON stdout/stderr logger with level filtering, circular-object protection, recursive sensitive-key redaction (`password`, `cookie`, `authorization`, `token`, `secret`, `databaseUrl`, `messageContent`, `x-participant-name`), and inline regex scrubbing for PostgreSQL URI credentials, `Bearer` tokens, and `$argon2id$` hashes.
- **Injectable UTC Clock (`src/lib/clock/clock.ts`):** `systemClock`, immutable `createFixedClock()`, and pure `isRevealTimeReached()` helper to support deterministic server-UTC reveal gating in Phases 2, 3, and 8.
- **Branded Error Boundaries (`src/app/not-found.tsx`, `src/app/error.tsx`):** Luxury emerald/gold 404 page with working home link and client runtime error recovery boundary that masks internal errors behind opaque digests only.

### F1.3 (Implemented – Awaiting Approval)
- **Prisma + PostgreSQL Foundation (`prisma/schema.prisma`, `src/lib/db/prisma.ts`):** Configured Prisma 6.19 (`prisma-client-js`) for PostgreSQL (`url = env("DATABASE_URL")`, `directUrl = env("DIRECT_URL")`). Implemented a dev hot-reload-safe singleton client validated via `requireDatabaseEnv()`, plus `createPrismaClientForUrl()` and `disconnectPrisma()` for isolated integration testing.
- **Health Check Service & Endpoint (`src/lib/db/health.ts`, `src/app/api/health/route.ts`):** Executes a real bounded-timeout (`5000ms`) PostgreSQL `SELECT 1` ping and returns `200 OK` `{ ok: true, data: { status: "healthy", database: "connected", serverTime } }` with `Cache-Control: no-store`. Any connection error, timeout, or missing `DATABASE_URL` returns sanitized `503 Service Unavailable` `{ ok: false, error: { code: "DATABASE_UNAVAILABLE", message: "Service is temporarily unavailable." } }` without exposing connection strings, hosts, or SQL.
- **Isolated Local Native PostgreSQL 17.12 Dev/Test Cluster:** Initialized a dedicated project-local native PostgreSQL 17.12 cluster in gitignored `.pgdata/` on `127.0.0.1:5433` (zero interference with existing port `5432` service) with `christmas_wonderland_dev` and `christmas_wonderland_test` databases and local gitignored `.env`.

---

## 4. Dependencies

- **Phase 0 (`F0.1`) Approved:** Satisfied (approved and merged into `main` at commit `ac57dab`).
- **Feature `F1.1` Approved:** Satisfied (approved and merged into `main` at commit `b6e5ab0`).
- **Feature `F1.2` Approved:** Satisfied (approved and merged into `main` at commit `de13e89`).

---

## 5. Implementation Details (F1.1 & F1.2)

### F1.1
- Created `package.json` with scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `format`, `format:check`, `test`, `test:watch`, `test:unit`.
- Configured `tsconfig.json`, `next.config.ts` (`reactStrictMode: true`, `poweredByHeader: false`), `postcss.config.mjs`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `vitest.config.ts`, and `vitest.setup.ts`.
- Authored typed luxury Christmas theme token registry in `src/styles/theme.ts` and Tailwind CSS v4 styling + `prefers-reduced-motion` rules in `src/app/globals.css`.
- Built `src/app/layout.tsx` and `src/app/page.tsx` loading local Fontsource fonts and rendering the responsive luxury theme verification screen.
- Added automated unit and component tests in `tests/unit/theme-tokens.test.ts` and `tests/components/home-page.test.tsx`.

### F1.2
- Added `zod` dependency and complete placeholder-only `.env.example`.
- Implemented `src/lib/clock/clock.ts`, `src/lib/errors/app-error.ts`, `src/lib/logging/logger.ts`, `src/lib/config/env.ts`, and `src/lib/api/response.ts`.
- Created branded App Router boundaries `src/app/not-found.tsx` and `src/app/error.tsx`, and updated `src/app/page.tsx` (`force-dynamic`) to render real live server UTC time and non-sensitive Zod-validated runtime configuration status.
- Added `"endOfLine": "auto"` to `.prettierrc` for consistent cross-platform Windows/Unix formatting.
- Added 24 new unit and component tests across 5 test files (`env.test.ts`, `errors-and-response.test.ts`, `logger.test.ts`, `clock.test.ts`, `error-pages.test.tsx`).

### F1.3
- Installed `@prisma/client@^6.8.2`, `prisma@^6.8.2`, and `dotenv@^16.5.0`; updated `package.json` scripts (`build: prisma generate && next build`, `db:generate`, `test:integration`).
- Added `.pgdata/` to `.gitignore`.
- Created `prisma/schema.prisma`, `src/lib/db/prisma.ts`, `src/lib/db/health.ts`, and `src/app/api/health/route.ts`.
- Updated `src/app/page.tsx` to display `PostgreSQL Configured` and a direct link to `/api/health`.
- Added unit tests (`tests/unit/health.test.ts`) and live PostgreSQL integration tests (`tests/integration/database-health.test.ts`).

---

## 6. Created Files (F1.1 & F1.2)

### F1.1
- `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `vitest.config.ts`, `vitest.setup.ts`
- `src/styles/theme.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`
- `tests/unit/theme-tokens.test.ts`, `tests/components/home-page.test.tsx`
- `docs/phases/PHASE_01_FOUNDATION.md`, `docs/test-cases/PHASE_01_TEST_CASES.md`

### F1.2
- `.env.example`
- `src/lib/clock/clock.ts`
- `src/lib/errors/app-error.ts`
- `src/lib/logging/logger.ts`
- `src/lib/config/env.ts`
- `src/lib/api/response.ts`
- `src/app/not-found.tsx`
- `src/app/error.tsx`
- `tests/unit/clock.test.ts`
- `tests/unit/env.test.ts`
- `tests/unit/errors-and-response.test.ts`
- `tests/unit/logger.test.ts`
- `tests/components/error-pages.test.tsx`

### F1.3
- `prisma/schema.prisma`
- `src/lib/db/prisma.ts`
- `src/lib/db/health.ts`
- `src/app/api/health/route.ts`
- `tests/unit/health.test.ts`
- `tests/integration/database-health.test.ts`

---

## 7. Modified Files (F1.3)

- `.gitignore` (added `.pgdata/`)
- `package.json` & `package-lock.json` (added Prisma & dotenv packages + DB/integration scripts)
- `src/app/page.tsx` (added live `/api/health` link & F1.3 status label)
- `DEVELOPMENT_PROGRESS.md`
- `docs/phases/PHASE_01_FOUNDATION.md`
- `docs/test-cases/PHASE_01_TEST_CASES.md`

---

## 8. Database Changes

- Configured Prisma PostgreSQL datasource (`prisma/schema.prisma`) and verified live connectivity against PostgreSQL 17.12 (`christmas_wonderland_dev` and `christmas_wonderland_test`). Domain models and migrations begin in Phase 2 (`F2.1`).

---

## 9. API Changes

- Implemented `GET /api/health` (`src/app/api/health/route.ts`) matching `API_SPECIFICATION.md` Section 2.1 (`200 OK` connected / `503 DATABASE_UNAVAILABLE`, `Cache-Control: no-store`).

---

## 10. Test Cases

Recorded in [PHASE_01_TEST_CASES.md](../test-cases/PHASE_01_TEST_CASES.md) (`TC-01-01-001`–`008` for F1.1; `TC-01-02-001`–`009` for F1.2; `TC-01-03-001`–`007` for F1.3).

---

## 11. Exact Test Commands (F1.3)

```powershell
npm run db:generate
npm run typecheck
npm run lint
npm run format:check
npm run test:unit
npm run test:integration
npm run test
npm run build
```

---

## 12. Test Results (F1.1, F1.2 & F1.3)

### F1.1 & F1.2 (Approved)
- F1.1: 8/8 checks passed (5/5 Vitest tests).
- F1.2: 9/9 checks passed (29/29 Vitest tests).

### F1.3 (Executed 2026-12-17)
- `npm run db:generate`: **Pass** (Prisma Client v6.19.3 generated in 40ms)
- `npm run typecheck`: **Pass** (0 errors)
- `npm run lint`: **Pass** (0 errors, 0 warnings)
- `npm run format:check`: **Pass** (all matched files cleanly formatted)
- `npm run test:integration`: **Pass** (2/2 live PostgreSQL 17.12 & unreachable 503 tests passed)
- `npm run test`: **Pass** (9 test files, 34/34 tests passed — 5 new F1.3 tests + 29 F1.1/F1.2 regression tests)
- `npm run build`: **Pass** (`prisma generate && next build` compiled `/`, `/_not-found`, and `/api/health` in 4.0s)
- Live Production Server Probe against PostgreSQL 17.12: **Pass** (`GET /api/health` returned HTTP `200`, `Cache-Control: no-store`, `{"ok":true,"data":{"status":"healthy","database":"connected","serverTime":"..."}}`; `GET /` returned HTTP `200` showing `PostgreSQL Configured` and `/api/health` link)

---

## 13. Known Issues

- **Upstream Next.js 15 PostCSS audit notice (non-exploitable in our architecture):** `npm audit --omit=dev` flags a transitive `postcss` advisory bundled inside `next@15.5.31` (only applicable if processing untrusted user-supplied CSS at build/server time; Christmas Wonderland never compiles untrusted CSS). Resolving upstream requires a major upgrade to `next@16.5+`, which will be evaluated during Phase 10 security hardening if R3F/ecosystem compatibility permits.

---

## 14. Known Limitations (F1.3)

1. Only Features `F1.1`–`F1.2` (approved) and `F1.3` (awaiting approval) are implemented so far.
2. Reusable festive UI components & `/admin/login` shell (`F1.4`), full PostgreSQL domain schema & migrations (Phase 2), admin authentication (Phase 3), participant registration/Secret Santa (Phase 4), messages/ornaments (Phase 5), 3D tree (Phase 6), and reveal (Phase 8) are intentionally not implemented yet.
3. Local development currently uses an isolated native PostgreSQL 17.12 cluster on `127.0.0.1:5433` (`.pgdata/`, gitignored); production deployment will point `DATABASE_URL`/`DIRECT_URL` to managed PostgreSQL (e.g., Neon) in Phase 13.

---

## 15. Acceptance Criteria (F1.3)

- [x] Prisma configured for PostgreSQL (`prisma/schema.prisma`) and generates Prisma Client cleanly.
- [x] `GET /api/health` verifies live PostgreSQL connectivity (`SELECT 1`) and returns HTTP `200` `{ ok: true, data: { status: "healthy", database: "connected", serverTime } }` with `Cache-Control: no-store`.
- [x] Unreachable or misconfigured database returns sanitized HTTP `503 DATABASE_UNAVAILABLE` with zero leaked credentials, hostnames, or SQL.
- [x] Live integration tests pass against real PostgreSQL 17.12 (`christmas_wonderland_test`).
- [x] `.env` and `.pgdata/` are excluded by `.gitignore` and never staged or committed.
- [x] `typecheck`, `lint`, `format:check`, all 34/34 Vitest tests (including F1.1 & F1.2 regressions), and `next build` pass.
- [ ] Project Owner manually verifies `F1.3` (`/` and `/api/health`) and grants explicit approval.

---

## 16. Completion Status

**In Progress (`F1.1`–`F1.2` Completed – Approved; `F1.3` Implemented – Awaiting Owner Testing)**
