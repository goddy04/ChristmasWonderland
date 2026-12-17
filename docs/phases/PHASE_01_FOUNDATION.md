# PHASE_01_FOUNDATION.md — Project Foundation

**Phase:** Phase 1 – Project Foundation  
**Phase Status:** In Progress  
**Active Feature:** `F1.2` – Environment Configuration, Structured Error Handling & Logging (`feature/env-errors-logging`)  
**Completion Status:** In Progress (`F1.1` Completed – Approved; `F1.2` Implemented – Awaiting Owner Testing)

---

## 1. Phase Objective

Establish a maintainable, type-safe, cleanly linted and formatted Next.js + React + TypeScript full-stack foundation with PostgreSQL database connectivity, structured error handling and logging, luxury Christmas Wonderland visual design tokens, and reusable core layouts.

---

## 2. Requirements

Derived from `MASTER_BUILD_PROMPT.md` Phase 1 and `MASTER_IMPLEMENTATION_PLAN.md`:
- **F1.1 (`feature/project-bootstrap`):** Next.js App Router + React + strict TypeScript + Tailwind CSS + ESLint + Prettier + Vitest + luxury Christmas design tokens & locally hosted typography (`Playfair Display`, `Lora`, `Inter`) + `prefers-reduced-motion` support. *(Completed – Approved)*
- **F1.2 (`feature/env-errors-logging`):** Zod-validated environment configuration, `.env.example`, structured `AppError` hierarchy, API response envelope helpers, redacting logger, injectable UTC `Clock`, and festive Next.js error/404 boundaries. *(Implemented – Awaiting Owner Testing)*
- **F1.3 (`feature/database-connection-health`):** Prisma + PostgreSQL connectivity and `GET /api/health`. *(Pending F1.2 approval)*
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

---

## 4. Dependencies

- **Phase 0 (`F0.1`) Approved:** Satisfied (approved and merged into `main` at commit `ac57dab`).
- **Feature `F1.1` Approved:** Satisfied (approved and merged into `main` at commit `b6e5ab0`).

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

---

## 7. Modified Files (F1.2)

- `package.json` & `package-lock.json` (added `zod`)
- `.prettierrc` (added `"endOfLine": "auto"`)
- `src/app/page.tsx` (wired live server UTC clock & validated non-sensitive runtime status card)
- `DEVELOPMENT_PROGRESS.md`
- `docs/phases/PHASE_01_FOUNDATION.md`
- `docs/test-cases/PHASE_01_TEST_CASES.md`

---

## 8. Database Changes

- None in `F1.1` (Prisma & PostgreSQL connection are scoped to `F1.3`; schema migrations to Phase 2).

---

## 9. API Changes

- None in `F1.1` (`GET /api/health` is scoped to `F1.3`).

---

## 10. Test Cases

Recorded in [PHASE_01_TEST_CASES.md](../test-cases/PHASE_01_TEST_CASES.md) (`TC-01-01-001` through `TC-01-01-008` for F1.1; `TC-01-02-001` through `TC-01-02-009` for F1.2).

---

## 11. Exact Test Commands (F1.2)

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run build
```

---

## 12. Test Results (F1.1 & F1.2)

### F1.1 (Approved)
- 8/8 checks passed (5/5 Vitest tests, clean build, live HTTP 200/404 probes, 0 regressions).

### F1.2 (Executed 2026-12-17)
- `npm run typecheck`: **Pass** (0 errors)
- `npm run lint`: **Pass** (0 errors, 0 warnings)
- `npm run format:check`: **Pass** (all matched files cleanly formatted)
- `npm run test`: **Pass** (7 test files, 29/29 tests passed — 24 new F1.2 tests + 5 F1.1 regression tests)
- `npm run build`: **Pass** (Next.js 15.5.31 compiled cleanly in 4.2s; dynamic `/` 127 B / 103 kB First Load JS; static `/_not-found` 127 B)
- Live Production Server Positive Probe (`APP_URL` set): **Pass** (HTTP 200 on `/`, `Zod Verified=True`, UTC clock advanced `16:00:03.932Z` → `16:00:05.184Z`, `X-Powered-By=False`, HTTP 404 renders branded `"This Trail Leads Into the Snow"` with `"Return to Christmas Wonderland"` link and zero stack leaks)
- Live Production Server Negative Probe (`APP_URL` omitted): **Pass** (fails fast with HTTP 500 without leaking `EnvValidationError` or internal file paths)

---

## 13. Known Issues

- **Upstream Next.js 15 PostCSS audit notice (non-exploitable in our architecture):** `npm audit --omit=dev` flags a transitive `postcss` advisory bundled inside `next@15.5.31` (only applicable if processing untrusted user-supplied CSS at build/server time; Christmas Wonderland never compiles untrusted CSS). Resolving upstream requires a major upgrade to `next@16.5+`, which will be evaluated during Phase 10 security hardening if R3F/ecosystem compatibility permits.

---

## 14. Known Limitations (F1.2)

1. Only Features `F1.1` (approved) and `F1.2` (awaiting approval) are implemented so far.
2. Prisma + PostgreSQL connectivity & `GET /api/health` (`F1.3`), reusable festive UI modals & admin shell (`F1.4`), database schema (Phase 2), admin auth (Phase 3), registration/Secret Santa (Phase 4), messages/ornaments (Phase 5), 3D tree (Phase 6), and reveal (Phase 8) are intentionally not implemented yet.
3. For `F1.3` (next feature after approval), a PostgreSQL connection (`DATABASE_URL` + `TEST_DATABASE_URL`, via local PostgreSQL or Neon PostgreSQL) will be required in local `.env` (gitignored).

---

## 15. Acceptance Criteria (F1.2)

- [x] Zod environment parser validates all required/optional variables and rejects malformed URLs, non-Argon2id hashes, and invalid TTLs without echoing secrets.
- [x] `.env.example` documents every environment variable with safe placeholder values only.
- [x] Typed `AppError` hierarchy & `apiSuccess`/`apiError`/`withApiErrorHandling` enforce `{ ok, data | error }` envelope, `Cache-Control: no-store`, `Retry-After` on 429, and strict 500 internal error masking.
- [x] Structured JSON logger redacts secrets, cookies, DB credentials, Argon2 hashes, and private message contents recursively.
- [x] Injectable UTC `Clock` and `isRevealTimeReached()` pass boundary tests.
- [x] Branded luxury Christmas 404 (`not-found.tsx`) and error boundary (`error.tsx`) work cleanly without exposing internal details.
- [x] `typecheck`, `lint`, `format:check`, all 29/29 Vitest tests (including F1.1 regressions), and `next build` pass.
- [ ] Project Owner manually verifies `F1.2` and grants explicit approval.

---

## 16. Completion Status

**In Progress (`F1.1` Completed – Approved; `F1.2` Implemented – Awaiting Owner Testing)**
