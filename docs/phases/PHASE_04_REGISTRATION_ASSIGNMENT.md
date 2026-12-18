# PHASE_04_REGISTRATION_ASSIGNMENT.md — Participant Registration and Secret Santa Engine

**Phase:** Phase 4 – Participant Registration and Secret Santa Engine  
**Phase Status:** In Progress  
**Active Feature:** `F4.2` (`feature/duplicate-name-validation`) — Implemented – Awaiting Owner Testing (`F4.1` Completed – Approved on 2026-12-18)  
**Completion Status:** In Progress (`F4.1` approved & merged; `F4.2` implemented & verified; `F4.3`–`F4.8` pending)

---

## 1. Phase Objective

Deliver frictionless name-only participant registration backed by PostgreSQL transactional invariants, case-insensitive/whitespace-normalized duplicate prevention, configurable participant limit enforcement with returning-participant identification, automatic registration closure, CSPRNG Secret Santa derangements, non-self/bijection validation, private assignment retrieval, and concurrent final-slot safety.

---

## 2. Requirements

Derived from `MASTER_BUILD_PROMPT.md` Sections 3.2, 5, 6, 12.2, and Phase 4, `API_SPECIFICATION.md` Sections 3.2–3.4, and `MASTER_IMPLEMENTATION_PLAN.md`:
- **F4.1 (`feature/participant-registration`):**
  - `POST /api/participants/register` validating participant names (trimmed `2..50` characters; Unicode letters, digits, spaces, `'`, `-`, `.`; must contain alphanumeric characters), persisting unique participants inside a Serializable PostgreSQL `FOR UPDATE` transaction, rejecting unconfigured (`409 GAME_NOT_CONFIGURED`), closed/full (`409 REGISTRATION_CLOSED`), duplicate (`409 DUPLICATE_PARTICIPANT_NAME`), or invalid (`400 VALIDATION_ERROR`) requests, and updating public progress counts without leaking participant names.
  - Festive name-only `NameRegistration` UI mounted on `/` with live event progress bar, zero passwords/PINs/invite codes/public participant dropdowns, `gameId`-scoped browser refresh persistence, and clear state handling (`SETUP`, `REGISTRATION_OPEN`, registered confirmation, full/closed). *(Completed – Approved)*
- **F4.2 (`feature/duplicate-name-validation`):**
  - Hardened canonical name normalization in `src/lib/participants/name.ts` (Unicode NFKC, invisible zero-width character & BOM stripping, mobile smart apostrophe/dash harmonization, full Unicode whitespace collapsing, case-insensitive comparison via `areParticipantNamesEquivalent()`).
  - Enhanced duplicate-name conflict UX in `NameRegistration.tsx` (`data-testid="duplicate-name-alert"`, explaining case- and whitespace-insensitive matching without leaking registered names, plus post-submit automatic input refocus).
  - Verified service-level `409 DUPLICATE_PARTICIPANT_NAME`, direct PostgreSQL `uq_participants_game_normalized_name` (`P2002`), post-`RESET` reuse, and concurrent duplicate registration races against live PostgreSQL 17.12. *(Implemented – Awaiting Owner Testing)*
- **F4.3 (`feature/participant-limit-identify`):** Configurable participant limit verification across arbitrary counts & returning participant `POST /api/participants/identify`. *(Pending)*
- **F4.4 (`feature/automatic-registration-closure`):** Automatic registration closure when configured limit is reached. *(Pending)*
- **F4.5 (`feature/secret-santa-derangement`):** CSPRNG Fisher-Yates Secret Santa derangement engine. *(Pending)*
- **F4.6 (`feature/assignment-invariant-validation`):** Non-self & 1-to-1 bijection validation & property/stress suite. *(Pending)*
- **F4.7 (`feature/private-assignment-retrieval`):** Private `GET /api/participants/assignment` & `AssignmentReveal` UI. *(Pending)*
- **F4.8 (`feature/registration-concurrency`):** Atomic assignment persistence & concurrent final-slot registration stress tests. *(Pending)*

---

## 3. Technical Approach (F4.1)

- **Name Validation & Normalization (`src/lib/participants/name.ts`):** `sanitizeParticipantDisplayName()` trims surrounding whitespace and collapses consecutive spaces while preserving intended capitalization; `normalizeParticipantName()` lowercases the sanitized name; `validateParticipantName()` enforces `2..50` character bounds, Unicode letter/digit/punctuation allow-list (`/^[\\p{L}\\p{N}\\s'.-]+$/u`), and alphanumeric presence, throwing `ValidationError` (`400`) on HTML/script/punctuation-only inputs.
- **Game-Scoped Client Storage (`src/lib/participants/client-storage.ts`):** Persists `{ gameId, participantId, displayName }` in `localStorage` under `cw_participant_session_v1`, automatically purging stale entries whenever `activeGameId` changes after a game reset.
- **Serializable Registration Service (`src/services/participants/registration-service.ts`):** Executes inside `withSerializableRetry()` + `lockActiveGameRow(tx)` (`SELECT ... FOR UPDATE`) to serialize concurrent inserts against the active game row, enforce `REGISTRATION_OPEN`, prevent exceeding `participantLimit`, check normalized duplicates before insert, and map PostgreSQL `P2002` cleanly to `409 DUPLICATE_PARTICIPANT_NAME`.
- **Registration Route (`src/app/api/participants/register/route.ts`):** `POST /api/participants/register` returns HTTP `201 Created` (`Cache-Control: no-store`) matching `API_SPECIFICATION.md` Section 3.2.
- **Live Home Landing Experience (`src/components/participants/NameRegistration.tsx`, `src/app/page.tsx`):** Server-rendered `/` hydrates live PostgreSQL state via `getPublicGameStatus()` and presents `NameRegistration` with live progress bar, reveal date preview in the viewer's browser timezone, accessible validation/conflict alerts, refresh persistence, and a convenient **Register Another Participant** option for shared devices/testing.

### F4.2 (Duplicate Name Validation & UX Hardening)
- **Canonical Normalization (`src/lib/participants/name.ts`):** Strips zero-width spoofing codepoints (`[\u200B-\u200D\u2060\uFEFF]`), normalizes Unicode via `.normalize("NFKC")` so NFC (`Élodie`) and NFD (`E\u0301lodie`) match identically, harmonizes smart mobile apostrophes (`’`/`‘` → `'`) and typographic dashes (`–`/`—` → `-`), collapses all whitespace (tabs, newlines, NBSP `\u00A0`) to single ASCII spaces, and lowercases for canonical DB storage (`normalized_name`).
- **Actionable Privacy-Safe Conflict UX (`src/components/participants/NameRegistration.tsx`):** Detects `error.code === "DUPLICATE_PARTICIPANT_NAME"`, renders dedicated guidance (`duplicate-name-alert`) explaining case/whitespace collisions and suggesting a last initial or nickname without exposing existing names, and refocuses the name input once re-enabled (`useEffect` on `!isSubmitting`).
- **Defense in Depth:** Verified at three layers — pure normalizer, Serializable `FOR UPDATE` registration service (including simultaneous `Promise.all` collision race), and PostgreSQL `UNIQUE (game_id, normalized_name)`.

---

## 4. Dependencies

- **Phase 3 (`F3.1`–`F3.3`) Approved:** Satisfied (Phase 3 Completion Approved on 2026-12-18; merged on `main` at `60af66e`).
- **Feature `F4.1` Approved:** Satisfied (approved and merged into `main` at `2fec09c` on 2026-12-18).
- Relies on `participants` table (`UNIQUE (game_id, normalized_name)`) from `F2.1`, `lockActiveGameRow` / `withSerializableRetry` / `getPublicGameStatus` from `F2.3`, dynamic game configuration from `F3.2`, and `POST /api/participants/register` from `F4.1`.

---

## 5. Implementation Details (F4.1)

- Created `src/lib/participants/name.ts`, `src/lib/participants/client-storage.ts`, `src/services/participants/registration-service.ts`, `src/app/api/participants/register/route.ts`, and `src/components/participants/NameRegistration.tsx`.
- Upgraded `src/app/page.tsx` to an async dynamic Server Component loading live `getPublicGameStatus()` and rendering the participant `NameRegistration` experience.
- Updated `tests/components/home-page.test.tsx` and added 3 new test suites (`tests/unit/participant-name.test.ts`, `tests/components/name-registration.test.tsx`, `tests/integration/participant-registration.test.ts`).

### F4.2
- Hardened `src/lib/participants/name.ts` (NFKC, zero-width stripping, smart apostrophes/dashes, `areParticipantNamesEquivalent()`).
- Upgraded `src/components/participants/NameRegistration.tsx` with `errorCode` tracking, dedicated `duplicate-name-alert` guidance, and post-conflict input refocus.
- Added `tests/unit/duplicate-name-validation.test.ts` and `tests/integration/duplicate-name-validation.test.ts` (covering 9 collision variants, direct PostgreSQL `P2002`, post-`RESET` reuse, and simultaneous duplicate race), and expanded `tests/components/name-registration.test.tsx`.

---

## 6. Created Files (F4.1)

- `src/lib/participants/name.ts`
- `src/lib/participants/client-storage.ts`
- `src/services/participants/registration-service.ts`
- `src/app/api/participants/register/route.ts`
- `src/components/participants/NameRegistration.tsx`
- `tests/unit/participant-name.test.ts`
- `tests/components/name-registration.test.tsx`
- `tests/integration/participant-registration.test.ts`
- `docs/phases/PHASE_04_REGISTRATION_ASSIGNMENT.md`
- `docs/test-cases/PHASE_04_TEST_CASES.md`

### F4.2
- `tests/unit/duplicate-name-validation.test.ts`
- `tests/integration/duplicate-name-validation.test.ts`

---

## 7. Modified Files (F4.1)

- `src/app/page.tsx`
- `tests/components/home-page.test.tsx`
- `MASTER_IMPLEMENTATION_PLAN.md`
- `DEVELOPMENT_PROGRESS.md`
- `docs/phases/PHASE_03_ADMIN_AUTH.md`
- `docs/test-cases/PHASE_03_TEST_CASES.md`

### F4.2
- `src/lib/participants/name.ts`
- `src/components/participants/NameRegistration.tsx`
- `tests/components/name-registration.test.tsx`
- `docs/phases/PHASE_04_REGISTRATION_ASSIGNMENT.md`
- `docs/test-cases/PHASE_04_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`

---

## 8. Database Changes

- No new schema migrations required; writes validated participant rows into `participants` (`game_id`, `display_name`, `normalized_name`) protected by `uq_participants_game_normalized_name` and `chk_participants_non_empty` from `F2.1`.

---

## 9. API Changes

- `POST /api/participants/register` — Registers a unique participant by name (`201 Created`, `Cache-Control: no-store`), returning `{ participant: { id, displayName }, gameId, registrationStatus: "REGISTERED", participantCount, participantLimit, gameStatus, effectiveStatus, assignmentsGenerated }`.

---

## 10. Test Cases

Recorded in [PHASE_04_TEST_CASES.md](../test-cases/PHASE_04_TEST_CASES.md) (`TC-04-01-001`–`TC-04-01-007` for `F4.1`; `TC-04-02-001`–`TC-04-02-005` for `F4.2`).

---

## 11. Exact Test Commands (F4.1)

```powershell
npm run format:check
npm run typecheck
npm run lint
npm run test
npm run build
```

---

## 12. Test Results (F4.1 – F4.2)

### F4.1 (Approved 2026-12-18)
- 7/7 checks passed (103/103 Vitest tests; merged on `main` at `2fec09c`).

### F4.2 (Executed 2026-12-18)
- `npm run format:check`: **Pass** (all matched files cleanly formatted)
- `npm run typecheck`: **Pass** (0 TypeScript errors)
- `npm run lint`: **Pass** (0 ESLint errors or warnings)
- `npm run test`: **Pass** (**30/30 test files, 108/108 tests passed** — 5 new `F4.2` unit/PostgreSQL/race tests + 103 regression tests)
- `npm run build`: **Pass** (`prisma generate && next build` compiled all 12 routes cleanly in 2.7s)

---

## 13. Known Issues

- None blocking. Existing upstream Next.js 15 transitive PostCSS advisory remains tracked for Phase 10 security audit.

---

## 14. Known Limitations (F4.1)

1. Returning-participant re-identification (`POST /api/participants/identify`) is scoped to `F4.3`.
2. Automatic status transition to `ASSIGNMENTS_GENERATED` and Secret Santa derangement assignment generation are scoped to `F4.4` and `F4.5` (in `F4.1`, exceeding `participantLimit` is already blocked with `409 REGISTRATION_CLOSED`).

---

## 15. Acceptance Criteria (F4.1)

- [x] `POST /api/participants/register` validates names (`2..50` chars, allowed character set), persists participants in PostgreSQL inside a Serializable `FOR UPDATE` transaction, and returns `201 Created` (`Cache-Control: no-store`).
- [x] `GET /api/game/status` immediately reflects the updated `participantCount` without exposing participant names.
- [x] `NameRegistration` UI on `/` provides frictionless name-only entry (zero passwords, zero PINs, zero public participant name lists), persists registration across browser refresh scoped to `gameId`, and displays clear error alerts on invalid or duplicate inputs.
- [x] All 103/103 Vitest tests, static checks, production build, and live built-server probes pass.
- [x] Project Owner tests `F4.1` in the live running application and grants explicit approval. (Approved on 2026-12-18)

### F4.2 Acceptance Criteria
- [x] `Godwin`, `godwin`, `  GODWIN  `, tabs/NBSP, invisible zero-width characters, smart mobile apostrophes/dashes, and Unicode NFC/NFD equivalents collide deterministically and return `409 DUPLICATE_PARTICIPANT_NAME`.
- [x] PostgreSQL `UNIQUE (game_id, normalized_name)` enforces uniqueness directly at the DB engine level while permitting name reuse in a fresh game after `RESET`.
- [x] Concurrent duplicate registration race (`Promise.all`) produces exactly 1 `201 Created`, 1 `409 DUPLICATE_PARTICIPANT_NAME`, and 1 database row.
- [x] `NameRegistration` UI displays actionable duplicate-name guidance (`duplicate-name-alert`) without exposing registered names and refocuses the name input automatically.
- [x] All 108/108 Vitest tests, static checks, and production build pass.
- [ ] Project Owner tests `F4.2` in the live running application and grants explicit approval.

---

## 16. Completion Status

**In Progress** (`F4.1` Approved & Merged; `F4.2` Implemented – Awaiting Owner Testing; `F4.3`–`F4.8` Pending)
