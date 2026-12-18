# PHASE_03_ADMIN_AUTH.md — Administrator Authentication and Configuration

**Phase:** Phase 3 – Administrator Authentication and Configuration  
**Phase Status:** Implemented – Awaiting Phase Approval  
**Active Feature:** All Phase 3 features (`F3.1`–`F3.3`) Completed – Approved (2026-12-18)  
**Completion Status:** Implemented – Awaiting Explicit Phase 3 Approval

---

## 1. Phase Objective

Implement secure, production-grade administrator authentication backed by Argon2id password verification, opaque SHA-256 database sessions in `HttpOnly` cookies, CSRF origin validation, and server-side route protection (`F3.1`), followed by dynamic game configuration (`F3.2`) and privacy-safe aggregate game status visibility (`F3.3`).

---

## 2. Requirements

Derived from `MASTER_BUILD_PROMPT.md` Sections 4, 12.1, 14, and Phase 3, `API_SPECIFICATION.md` Section 2, and `MASTER_IMPLEMENTATION_PLAN.md`:
- **F3.1 (`feature/admin-login-sessions`):**
  - `POST /api/admin/login` verifying administrator credentials with Argon2id (with constant-time dummy verification on unknown usernames to prevent timing enumeration), rejecting invalid credentials with identical generic `401 INVALID_CREDENTIALS`, validating same-origin CSRF headers (`403 CSRF_REJECTED`), issuing opaque 32-byte (64-hex) session tokens stored exclusively as SHA-256 hashes in `admin_sessions`, and setting an `HttpOnly`, `SameSite=Lax`, `Path=/` (`Secure` in production) `cw_admin_session` cookie. *(Login attempt lockout was removed per explicit Project Owner directive on 2026-12-18.)*
  - `POST /api/admin/logout` validating CSRF origin + active session, revoking the `admin_sessions` row via `revoked_at`, and clearing the session cookie (`Max-Age=0`).
  - `GET /api/admin/session` returning the active authenticated administrator's username and UTC session expiration (or `401 ADMIN_UNAUTHORIZED` when missing/expired/revoked), with `Cache-Control: no-store`.
  - Dedicated luxury Christmas `/admin/login` UI with show/hide password toggle, accessible error states, and zero public registration/signup links, plus server-side protected `/admin` control center redirecting unauthenticated visitors to `/admin/login`.
  - Secure local CLI bootstrap tool (`npm run admin:bootstrap`) allowing the Project Owner to provision or rotate an administrator password interactively into PostgreSQL without hardcoding or printing credentials.
- **F3.2 (`feature/admin-game-configuration`):**
  - `POST /api/admin/game/configure` enforcing CSRF origin + active administrator session, Zod payload validation (`participantLimit` integer `3..100`, valid ISO 8601 UTC `revealAt`, valid IANA `adminTimezone`), and Serializable PostgreSQL `FOR UPDATE` row-locked updates.
  - Transitions `SETUP → REGISTRATION_OPEN`, prevents lowering `participantLimit <= registeredCount` while registration is open (`409 INVALID_PARTICIPANT_LIMIT`), locks `participantLimit` after assignments exist (`409 PARTICIPANT_LIMIT_LOCKED`), and locks configuration once reveal starts (`409 REVEAL_ALREADY_STARTED`).
  - Luxury Christmas `GameConfiguration` UI on `/admin` with dynamic participant count input + quick presets, IANA timezone selector (auto-detecting browser timezone in `SETUP`), `datetime-local` reveal picker, live local + canonical UTC confirmation preview, and persistence across refreshes. *(Completed – Approved)*
- **F3.3 (`feature/admin-game-status`):**
  - `GET /api/admin/game` enforcing authenticated administrator session (`401 ADMIN_UNAUTHORIZED`) and returning strict allow-list aggregate game progress (`registeredCount`, `participantLimit`, `assignmentsGenerated`, `completedContributionsCount`, `draftContributionsCount`, `revealAt`, `adminTimezone`, `effectiveStatus`, `isRevealAvailable`, `serverTime`) with `Cache-Control: no-store` and zero private messages, aliases, participant names, or assignment pairings.
  - Luxury Christmas `GameStatus` dashboard on `/admin` featuring live progress bars, assignment indicator, server-clock-calibrated reveal countdown (`src/lib/time/countdown.ts`), visibility-aware 15s refresh + manual **Refresh Status** button, real-time synchronization with `GameConfiguration` (`AdminDashboardClient`), and a one-click **Copy Participant Link** panel. *(Completed – Approved)*

---

## 3. Technical Approach (F3.1)

- **Reusable Rate Limiter Utility (`src/lib/security/rate-limit.ts`):** Injectable-clock `SlidingWindowRateLimiter` and `getClientIp()` utility retained for optional use in later phases; per explicit Project Owner request (2026-12-18), login rate-limit lockout is NOT applied on `POST /api/admin/login`.
- **CSRF Origin Enforcement (`src/lib/security/csrf.ts`):** `assertValidAdminOrigin()` validates `Origin`, `Referer`, and `Sec-Fetch-Site` headers against the configured `APP_URL` / request host on every mutating administrator endpoint, throwing `ForbiddenError` (`403 CSRF_REJECTED`) on cross-origin or cross-site requests.
- **Opaque Session Tokens & Cookie Policy (`src/lib/security/session.ts`):** Generates cryptographically secure 32-byte random hex tokens (`crypto.randomBytes(32).toString("hex")`), hashes tokens via SHA-256 (`hashSessionToken`) before database storage or lookup so raw tokens never touch PostgreSQL or logs, and builds `cw_admin_session` cookie options (`httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `secure: NODE_ENV === "production"`).
- **Administrator Auth Service (`src/services/admin/auth-service.ts`):**
  - `authenticateAdministrator()`: normalizes username (`trim().toLowerCase()`), executes Argon2id verification against stored hash (or runs `verifyDummyPassword()` when the username does not exist), persists `admin_sessions` with SHA-256 `tokenHash` and server-UTC `expiresAt`, and updates `lastLoginAt`.
  - `validateAdminSession()` / `requireAdminSession()`: hashes incoming cookie token, verifies matching non-revoked, non-expired (`expiresAt > now`) row using injectable UTC `Clock`, and throws `UnauthorizedError` (`401 ADMIN_UNAUTHORIZED`) otherwise.
  - `revokeAdminSession()`: stamps `revokedAt = now` on the session row immediately invalidating future token reuse.
  - `getCurrentAdminFromCookies()` & `requireAdminFromRequest()`: clean helpers for both Next.js Server Components (`next/headers` `cookies()`) and API route handlers (`Request`).
- **Administrator Route Handlers & Server-Protected UI:**
  - `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/session` wrapped in `withApiErrorHandling()` with `Cache-Control: no-store`.
  - `/admin` (`src/app/admin/page.tsx`) uses `export const dynamic = "force-dynamic"` and calls `getCurrentAdminFromCookies()`, issuing a server-side redirect to `/admin/login` whenever unauthenticated.
  - `/admin/login` (`src/app/admin/login/page.tsx`) automatically redirects already-authenticated administrators to `/admin`, otherwise rendering `AdminLogin`.
- **Zero Hardcoded Credentials (`scripts/bootstrap-admin.ts`):** `npm run admin:bootstrap` prompts for username and masked password (min 12 chars + confirmation), computes Argon2id locally, and upserts directly into `administrators` without echoing secrets.

### F3.2 (Dynamic Game Configuration)
- **IANA Timezone Engine (`src/lib/time/timezone.ts`):** Zero-dependency ECMA-402 `Intl.DateTimeFormat` validation (`isValidIanaTimeZone`), two-pass DST-safe local wall-clock → canonical UTC ISO conversion (`localDateTimeToUtcIso`), UTC → HTML `datetime-local` round-trip (`utcIsoToLocalDateTimeInput`), and ECMA-402 compliant local confirmation formatting (`formatDateTimeInZone`).
- **Transactional Configuration Service (`src/services/admin/game-config-service.ts`):** `getAdminGameSummary()` (strict allow-list aggregate queries, zero private participant/assignment/message exposure) and `configureActiveGame()` executing inside `withSerializableRetry` + `lockActiveGameRow` (`SELECT ... FOR UPDATE`) to enforce dynamic bounds (`3..100`), future UTC `revealAt` validation in `SETUP`/`REGISTRATION_OPEN`, state transition `SETUP → REGISTRATION_OPEN`, `INVALID_PARTICIPANT_LIMIT` guard, `PARTICIPANT_LIMIT_LOCKED` post-assignment guard, and `REVEAL_ALREADY_STARTED` post-reveal guard.
- **Route Handler (`src/app/api/admin/game/configure/route.ts`):** `POST /api/admin/game/configure` enforcing CSRF origin, active admin session, Zod validation, structured logging (`admin.game.configured`), and `Cache-Control: no-store`.
- **Admin UI (`src/components/admin/GameConfiguration.tsx` & `src/app/admin/page.tsx`):** Server-hydrated configuration card with numeric input (`3..100`), optional quick presets (`3`, `5`, `8`, `12`), IANA timezone switcher preserving the underlying UTC instant, live local + UTC confirmation preview, automatic post-assignment & post-reveal lock states, and `router.refresh()` state sync.

### F3.3 (Aggregate Progress Dashboard & Shareable Link)
- **Protected Aggregate Status Endpoint (`src/app/api/admin/game/route.ts`):** `GET /api/admin/game` enforcing `requireAdminFromRequest()` (`401 ADMIN_UNAUTHORIZED`), calling `getAdminGameSummary()`, and emitting `Cache-Control: no-store`. Queries use strict `.count()` aggregations so private messages, aliases, participant names, and assignment mappings never leave PostgreSQL.
- **Server-Calibrated Countdown (`src/lib/time/countdown.ts`):** `computeCountdownParts(targetIso, nowMs)` computes `DDd HHh MMm SSs` against server-offset-calibrated time (`serverTime - Date.now()`), keeping countdown accurate regardless of client clock drift.
- **Dashboard & Coordinator (`src/components/admin/GameStatus.tsx`, `src/components/admin/AdminDashboardClient.tsx`):** Coordinates shared `AdminGameSummary` state between `GameStatus` and `GameConfiguration` so saving a new participant count or reveal time updates the progress bar and countdown instantaneously. Includes visibility-aware 15s auto-refresh, manual refresh, explicit privacy-protection badge, and one-click clipboard copy for the public participant URL (`/`).

---

## 4. Dependencies

- **Phase 2 (`F2.1`–`F2.3`) Approved:** Satisfied (Phase 2 Completion Approved on 2026-12-18; merged on `main` at `37f4eed`).
- **Feature `F3.1` Approved:** Satisfied (approved and merged into `main` at `639373b` on 2026-12-18).
- **Feature `F3.2` Approved:** Satisfied (approved and merged into `main` at `f1df9d8` on 2026-12-18).
- Relies on `games`, `participants`, `assignments`, `contributions`, `administrators`, and `admin_sessions` tables from `F2.1`, game state machine from `F2.3`, administrator auth guards from `F3.1`, and `getAdminGameSummary()` from `F3.2`.

---

## 5. Implementation Details (F3.1)

- Implemented `src/lib/security/rate-limit.ts`, `src/lib/security/csrf.ts`, `src/lib/security/session.ts`.
- Implemented `src/services/admin/auth-service.ts` covering Argon2id authentication, DB session issuance, validation, UTC expiration enforcement, and immediate revocation.
- Implemented API routes:
  - `src/app/api/admin/login/route.ts`
  - `src/app/api/admin/logout/route.ts`
  - `src/app/api/admin/session/route.ts`
- Implemented UI components & pages:
  - `src/components/admin/AdminLogin.tsx`
  - `src/components/admin/AdminLogoutButton.tsx`
  - `src/app/admin/login/page.tsx`
  - `src/app/admin/page.tsx`
- Added interactive masked admin provisioning script `scripts/bootstrap-admin.ts` and `"admin:bootstrap"` script in `package.json`.
- Updated `src/app/page.tsx` header badge (`Phase 3 Administration · Feature F3.1`) and link (`Admin Portal →`).
- Added 12 new automated tests across unit (`security-primitives.test.ts`), component (`admin-login.test.tsx`), and live PostgreSQL integration (`admin-auth.test.ts`) suites, and aligned existing home/shared component tests (`home-page.test.tsx`, `shared-ui.test.tsx`).

### F3.2
- Created `src/lib/time/timezone.ts`, `src/services/admin/game-config-service.ts`, `src/app/api/admin/game/configure/route.ts`, and `src/components/admin/GameConfiguration.tsx`.
- Hydrated `src/app/admin/page.tsx` server-side via `getAdminGameSummary()` and mounted `<GameConfiguration initialGame={gameSummary} />`.
- Updated `src/app/page.tsx` header badge to `Phase 3 Administration · Feature F3.2`.
- Added 11 new automated tests across unit (`timezone.test.ts`), component (`game-configuration.test.tsx`), and live PostgreSQL integration (`admin-game-config.test.ts`) suites.

### F3.3
- Created `src/app/api/admin/game/route.ts`, `src/lib/time/countdown.ts`, `src/components/admin/GameStatus.tsx`, and `src/components/admin/AdminDashboardClient.tsx`.
- Added `onConfigured` callback on `GameConfiguration.tsx` and wired `AdminDashboardClient` in `src/app/admin/page.tsx` with `resolvePublicShareUrl()` derived from `getAppEnv().appUrl`.
- Updated `src/app/page.tsx` header badge to `Phase 3 Administration · Feature F3.3`.
- Added 8 new automated tests across unit (`countdown.test.ts`), component (`game-status.test.tsx`), and live PostgreSQL privacy integration (`admin-game-status.test.ts`) suites.

---

## 6. Created Files (F3.1)

- `src/lib/security/rate-limit.ts`
- `src/lib/security/csrf.ts`
- `src/lib/security/session.ts`
- `src/services/admin/auth-service.ts`
- `src/app/api/admin/login/route.ts`
- `src/app/api/admin/logout/route.ts`
- `src/app/api/admin/session/route.ts`
- `src/components/admin/AdminLogin.tsx`
- `src/components/admin/AdminLogoutButton.tsx`
- `src/app/admin/page.tsx`
- `scripts/bootstrap-admin.ts`
- `tests/unit/security-primitives.test.ts`
- `tests/components/admin-login.test.tsx`
- `tests/integration/admin-auth.test.ts`
- `docs/phases/PHASE_03_ADMIN_AUTH.md`
- `docs/test-cases/PHASE_03_TEST_CASES.md`

### F3.2
- `src/lib/time/timezone.ts`
- `src/services/admin/game-config-service.ts`
- `src/app/api/admin/game/configure/route.ts`
- `src/components/admin/GameConfiguration.tsx`
- `tests/unit/timezone.test.ts`
- `tests/components/game-configuration.test.tsx`
- `tests/integration/admin-game-config.test.ts`

### F3.3
- `src/app/api/admin/game/route.ts`
- `src/lib/time/countdown.ts`
- `src/components/admin/GameStatus.tsx`
- `src/components/admin/AdminDashboardClient.tsx`
- `tests/unit/countdown.test.ts`
- `tests/components/game-status.test.tsx`
- `tests/integration/admin-game-status.test.ts`

---

## 7. Modified Files (F3.1)

- `package.json`
- `src/app/admin/login/page.tsx`
- `src/app/page.tsx`
- `tests/components/home-page.test.tsx`
- `tests/components/shared-ui.test.tsx`
- `MASTER_IMPLEMENTATION_PLAN.md`
- `DEVELOPMENT_PROGRESS.md`

### F3.3
- `src/components/admin/GameConfiguration.tsx`
- `src/app/admin/page.tsx`
- `src/app/page.tsx`
- `docs/phases/PHASE_03_ADMIN_AUTH.md`
- `docs/test-cases/PHASE_03_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`
- `docs/phases/PHASE_02_DATABASE_BACKEND.md`
- `docs/test-cases/PHASE_02_TEST_CASES.md`

### F3.2
- `src/app/admin/page.tsx`
- `src/app/page.tsx`
- `docs/phases/PHASE_03_ADMIN_AUTH.md`
- `docs/test-cases/PHASE_03_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`

### F3.3
- `src/components/admin/GameConfiguration.tsx`
- `src/app/admin/page.tsx`
- `src/app/page.tsx`
- `docs/phases/PHASE_03_ADMIN_AUTH.md`
- `docs/test-cases/PHASE_03_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`

---

## 8. Database Changes

- No schema or migration changes required; `F3.1` writes and queries `administrators` and `admin_sessions` tables provisioned in `F2.1`.
- Local `christmas_wonderland_dev` retains zero hardcoded administrator credentials; the Project Owner provisions their own local admin account via `npm run admin:bootstrap`.

---

## 9. API Changes

- `POST /api/admin/login` — Validates CSRF origin, Zod payload (`username`, `password`), Argon2id hash, inserts SHA-256 hashed session into `admin_sessions`, sets `HttpOnly` `SameSite=Lax` cookie `cw_admin_session`, returns `{ ok: true, data: { authenticated: true, username, expiresAt } }` (`200 OK`, `Cache-Control: no-store`).
- `POST /api/admin/logout` — Validates CSRF origin and active session, marks `revoked_at = now` in `admin_sessions`, clears `cw_admin_session` (`Max-Age=0`), returns `{ ok: true, data: { authenticated: false } }` (`200 OK`, `Cache-Control: no-store`).
- `GET /api/admin/session` — Validates active non-revoked, non-expired session cookie, returns `{ ok: true, data: { authenticated: true, username, expiresAt } }` (`200 OK`, `Cache-Control: no-store`) or `401 ADMIN_UNAUTHORIZED`.
- `POST /api/admin/game/configure` *(F3.2)* — Validates CSRF origin, active admin session, Zod payload (`participantLimit` `3..100`, ISO UTC `revealAt`, IANA `adminTimezone`), persists configuration inside Serializable `FOR UPDATE` transaction (`SETUP → REGISTRATION_OPEN`), and returns updated `AdminGameSummary` (`200 OK`, `Cache-Control: no-store`).
- `GET /api/admin/game` *(F3.3)* — Validates active admin session (`401 ADMIN_UNAUTHORIZED`) and returns privacy-safe aggregate `AdminGameSummary` (`200 OK`, `Cache-Control: no-store`, zero private messages/aliases/names/assignments).

---

## 10. Test Cases

Recorded in [PHASE_03_TEST_CASES.md](../test-cases/PHASE_03_TEST_CASES.md) (`TC-03-01-001`–`TC-03-01-009` for `F3.1`; `TC-03-02-001`–`TC-03-02-008` for `F3.2`; `TC-03-03-001`–`TC-03-03-006` for `F3.3`).

---

## 11. Exact Test Commands (F3.1)

```powershell
npm run format:check
npm run typecheck
npm run lint
npm run test
npm run build
```

---

## 12. Test Results (F3.1 – F3.3)

### F3.1 & F3.2 (Approved 2026-12-18)
- `F3.1`: 9/9 checks passed (77/77 Vitest tests; merged at `639373b`).
- `F3.2`: 8/8 checks passed (88/88 Vitest tests; merged at `f1df9d8`).

### F3.3 (Executed 2026-12-18)
- `npm run format:check`: **Pass** (all matched files cleanly formatted)
- `npm run typecheck`: **Pass** (0 TypeScript errors)
- `npm run lint`: **Pass** (0 ESLint errors or warnings)
- `npm run test`: **Pass** (**25/25 test files, 96/96 tests passed** — 8 new `F3.3` unit/component/PostgreSQL privacy tests + 88 prior regression tests)
- `npm run build`: **Pass** (`prisma generate && next build` compiled all 11 routes incl. `/api/admin/game` and `/admin` cleanly in 5.1s)
- Live Built Server Probe (port `3020` against `christmas_wonderland_dev`): **Pass** (6/6 assertions True: unauth `GET /api/admin/game` HTTP 401; `POST /api/admin/game` HTTP 405; unauth `/admin` HTTP 307; `/admin/login` HTTP 200; regression `/api/health` & `/api/game/status` HTTP 200 `ok: true`)

---

## 13. Known Issues

- None blocking. Existing upstream Next.js 15 transitive PostCSS advisory remains tracked for Phase 10 security audit.

---

## 14. Known Limitations (F3.3)

1. All 3 Phase 3 features (`F3.1`–`F3.3`) are now implemented (`F3.1`–`F3.2` approved; `F3.3` awaiting owner testing & approval prior to the formal Phase 3 Completion Gate).
2. Participant registration, Secret Santa derangements, and contribution submissions begin in Phase 4 (`F4.1`–`F4.8`) and Phase 5 (`F5.1`–`F5.4`), so live dev counts currently start at `0` until Phase 4 opens.
3. Game reset controls (`POST /api/admin/game/reset` + `ResetGameDialog`) are scoped to Phase 9 (`F9.1`).

---

## 15. Acceptance Criteria (F3.1)

- [x] Administrator login verifies passwords with Argon2id (and constant-time dummy verification on unknown usernames) and returns identical generic `401 INVALID_CREDENTIALS` on failures.
- [x] Successful login stores only the SHA-256 hash of a 64-hex opaque session token in `admin_sessions` and sets an `HttpOnly`, `SameSite=Lax`, `Path=/` (`Secure` in production) cookie.
- [x] `GET /api/admin/session` validates active DB sessions against server UTC time and rejects unauthenticated, revoked, or expired tokens with `401 ADMIN_UNAUTHORIZED`.
- [x] `POST /api/admin/logout` revokes the DB session immediately, clears the cookie, and invalidates subsequent reuse of the revoked token.
- [x] Cross-origin requests to admin mutations are rejected with `403 CSRF_REJECTED`, and repeated failed login attempts do not lock out subsequent valid logins (per Project Owner directive).
- [x] `/admin` is server-protected and redirects unauthenticated visitors to `/admin/login`; `/admin/login` renders zero public registration/signup controls.
- [x] All 77/77 Vitest tests, static checks, production build, and live server probes pass.
- [x] Project Owner tests `F3.1` in the live running application and grants explicit approval. (Approved on 2026-12-18)

### F3.2 Acceptance Criteria
- [x] `POST /api/admin/game/configure` requires valid administrator session (`401`) and same-origin CSRF check (`403`).
- [x] Participant count is dynamically configurable for any integer `3..100` (zero hardcoded fixed counts) and transitions `SETUP → REGISTRATION_OPEN`.
- [x] Reveal date/time is accurately converted from any valid IANA timezone (including half-hour offsets & DST zones) and persisted in PostgreSQL as canonical UTC, immediately reflected in `GET /api/game/status`.
- [x] Invalid limits (`<3`, `>100`, non-integer), past reveal timestamps, and invalid timezones fail with `400 VALIDATION_ERROR`; lowering limit `<= registeredCount` fails with `409 INVALID_PARTICIPANT_LIMIT`; post-assignment limit edits fail with `409 PARTICIPANT_LIMIT_LOCKED`; post-reveal edits fail with `409 REVEAL_ALREADY_STARTED`.
- [x] `/admin` displays `GameConfiguration` with live local + UTC preview and preserves saved configuration across browser refreshes.
- [x] All 88/88 Vitest tests, static checks, production build, and live built-server probes pass.
- [x] Project Owner tests `F3.2` in the live running application and grants explicit approval. (Approved on 2026-12-18)

### F3.3 Acceptance Criteria
- [x] `GET /api/admin/game` requires an active administrator session (`401 ADMIN_UNAUTHORIZED`) and responds with `Cache-Control: no-store`.
- [x] `GET /api/admin/game` returns accurate aggregate registration, assignment, completed contribution, draft contribution, and server-UTC reveal status while leaking ZERO participant names, assignments, aliases, or private letters.
- [x] `/admin` displays live `GameStatus` progress bars, server-calibrated reveal countdown, manual & visibility-aware refresh, real-time synchronization with `GameConfiguration`, and a one-click **Copy Participant Link** panel.
- [x] All 96/96 Vitest tests, static checks, production build, and live built-server probes pass.
- [x] Project Owner tests `F3.3` in the live running application and grants explicit approval. (Approved on 2026-12-18)
- [ ] Phase 3 integration verification suite executed on `main` and explicit Phase 3 completion approval granted by Project Owner before starting Phase 4.

---

## 16. Completion Status

**Implemented – Awaiting Phase Approval** (`F3.1`, `F3.2`, `F3.3` all individually approved & merged into `main`)
