# PHASE_04_REGISTRATION_ASSIGNMENT.md — Participant Registration and Secret Santa Engine

**Phase:** Phase 4 – Participant Registration and Secret Santa Engine  
**Phase Status:** Completed – Approved (2026-12-18)  
**Active Feature:** All Phase 4 Features (`F4.1`–`F4.8`) Completed & Verified  
**Completion Status:** Completed – Approved (`F4.1`–`F4.8` verified & merged into `main`)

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
  - Verified service-level `409 DUPLICATE_PARTICIPANT_NAME`, direct PostgreSQL `uq_participants_game_normalized_name` (`P2002`), post-`RESET` reuse, and concurrent duplicate registration races against live PostgreSQL 17.12. *(Completed – Approved)*
- **F4.3 (`feature/participant-limit-identify`):**
  - Verified configurable participant limits dynamically across `N=3`, `N=5`, and `N=12` (zero hardcoded group size; `(N+1)`-th rejected `409 REGISTRATION_CLOSED`).
  - Implemented `identifyParticipant()` & `POST /api/participants/identify` (`200 OK`, `Cache-Control: no-store`) resolving returning participants via canonical normalized name without creating duplicates, returning accurate `hasAssignment` & `contributionStatus` (`NOT_STARTED` / `DRAFT` / `SUBMITTED`), and returning uniform `404 PARTICIPANT_NOT_FOUND` with zero registered name leakage.
  - Upgraded `NameRegistration.tsx` with **New Participant** / **Already Registered** mode toggle, one-click duplicate-alert resume shortcut, and post-full returning-participant resume form. *(Completed – Approved)*
- **F4.4 (`feature/automatic-registration-closure`):**
  - Inside `registerParticipant()`'s Serializable `FOR UPDATE` transaction, filling the N-th (final) configured slot atomically transitions `games.status` from `REGISTRATION_OPEN` → `ASSIGNMENTS_GENERATED` (`registrationClosed: true`).
  - Rejects any `(N+1)`-th registration immediately with `409 REGISTRATION_CLOSED` (before duplicate checks, preventing post-closure name enumeration) and automatically locks `participantLimit` in `/admin` (`409 PARTICIPANT_LIMIT_LOCKED`), while keeping returning-participant `POST /api/participants/identify` fully operational.
  - Upgraded `NameRegistration.tsx` with celebratory `post-registration-panel`, `registration-closed-banner`, instant UI sync on `409 REGISTRATION_CLOSED`, and 5-second visibility-aware background polling so all open tabs transition automatically upon closure. *(Completed – Approved)*
- **F4.5 (`feature/secret-santa-derangement`):**
  - Implemented CSPRNG (`node:crypto` `randomInt`) rejection-sampled Fisher-Yates derangement engine (`src/services/assignments/derangement.ts`) sampling strictly uniformly over all `!N` mathematical derangements for arbitrary `N >= 3` (verified via 4,500-trial chi-squared test on `N=4` covering all 6 4-cycles and 3 disjoint 2+2 cycles, plus arbitrary sizes `3, 4, 5, 7, 12, 25, 100`).
  - Wired atomic `tx.assignment.createMany` inside `registerParticipant()`'s Serializable `FOR UPDATE` transaction so filling the N-th slot persists all `N` non-self, 1-to-1 Secret Santa pairings and updates `games.status = ASSIGNMENTS_GENERATED` atomically with zero partial sets and zero privacy leakage in logs or public/admin status endpoints. *(Completed – Approved)*
- **F4.6 (`feature/assignment-invariant-validation`):**
  - Implemented formal invariant validator (`src/services/assignments/validator.ts`) checking all 10 mathematical and domain integrity rules (`INSUFFICIENT_PARTICIPANTS`, `DUPLICATE_INPUT_PARTICIPANT`, `COUNT_MISMATCH`, `SELF_ASSIGNMENT`, `UNKNOWN_SANTA`, `UNKNOWN_CHILD`, `DUPLICATE_SANTA`, `DUPLICATE_CHILD`, `MISSING_SANTA`, `MISSING_CHILD`).
  - Wired `assertValidSecretSantaAssignments()` and a duplicate-generation count guard directly inside `registerParticipant()`'s Serializable `FOR UPDATE` transaction prior to `tx.assignment.createMany()`.
  - Verified defense in depth across 1,040 property stress runs (`N=3..100`), adversarial violation tests, direct PostgreSQL constraints (`chk_assignments_no_self`, `uq_assignments_game_santa`, `uq_assignments_game_child`, cross-game composite FK `P2003`), and 10 consecutive full live PostgreSQL game lifecycles (`N=3..15`). *(Completed – Approved)*
- **F4.7 (`feature/private-assignment-retrieval`):**
  - Implemented `X-Participant-Name` Unicode-safe header helper (`src/lib/participants/identity-header.ts`), private assignment service (`src/services/assignments/assignment-service.ts`), and `GET /api/participants/assignment` (`200 OK`, `Cache-Control: no-store`).
  - Queries strictly by `assignmentAsSanta` for the requesting participant — NEVER exposes any other participant's assignment, never reveals who is assigned to the requester, and enforces `400 MISSING_PARTICIPANT_IDENTITY`, `404 PARTICIPANT_NOT_FOUND`, and `409 ASSIGNMENTS_NOT_READY`.
  - Built festive wax-sealed `AssignmentReveal` UI mounted inside `NameRegistration`'s post-registration screen with over-the-shoulder click-to-reveal protection, luxury parchment reveal card, contribution progress badge, and **Hide Name** privacy toggle. *(Completed – Approved)*
- **F4.8 (`feature/registration-concurrency`):**
  - Hardened `withSerializableRetry()` in `src/lib/db/transactions.ts` (`maxAttempts = 8`, jittered exponential backoff, `P2034` / `40001` / deadlock `40P01` / `"could not serialize access"` detection, `maxWait: 10000`, `timeout: 15000`) to handle simultaneous multi-user final-slot races gracefully without `500` errors.
  - Added live PostgreSQL concurrency & rollback stress suite (`tests/integration/registration-concurrency.test.ts`): 8 simultaneous final-slot contenders (`1` x `201 Created`, `7` x `409 REGISTRATION_CLOSED`, `0` x `500`, exact `5` valid assignments), 10 simultaneous contenders into `N = 4` (`4` x `201`, `6` x `409`, `0` x `500`), and mid-transaction failure proving atomic rollback of both final participant and assignments. *(Completed – Approved under standing authorization)*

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

### F4.3 (Configurable Limits & Returning Participant Identify)
- **Returning Participant Lookup (`identifyParticipant` & `POST /api/participants/identify`):** Queries active non-`RESET` game using canonical `normalizedName` (`gameId_normalizedName`), selecting only `{ id, displayName, assignmentAsSanta: { id, contribution: { submittedAt } } }` — strictly excluding recipient names, messages, and aliases. Returns uniform `404 PARTICIPANT_NOT_FOUND` when unmatched without disclosing registered names.
- **Dynamic Limit Proof (`tests/integration/participant-limit-identify.test.ts`):** Executes full sequential limit validation across `N = 3`, `N = 5`, and `N = 12` against live PostgreSQL 17.12, proving zero hardcoded participant counts.
- **Seamless Resume UI (`src/components/participants/NameRegistration.tsx`):** Adds accessible `tablist` toggle (**New Participant** vs **Already Registered**), a one-click *"Already registered as this name? Resume your spot →"* shortcut inside `duplicate-name-alert`, and keeps the returning-participant resume form available even after all spots are filled (`participantCount >= participantLimit`).

### F4.4 (Automatic Registration Closure)
- **Atomic Closure Transition (`src/services/participants/registration-service.ts`):** When `nextCount >= locked.participantLimit` inside the Serializable `FOR UPDATE` transaction, validates via `assertValidGameTransition(locked.status, GameStatus.ASSIGNMENTS_GENERATED)`, updates `games.status = ASSIGNMENTS_GENERATED`, and returns `registrationClosed: true` + `gameStatus: "ASSIGNMENTS_GENERATED"`.
- **Cross-Tab & Error-Driven UI Transition (`src/components/participants/NameRegistration.tsx`):** Polls `GET /api/game/status` every 5 seconds while `status === "REGISTRATION_OPEN"` (pausing cleanly when tab is hidden) and immediately refreshes on `409 REGISTRATION_CLOSED`, switching both registered participants (`post-registration-panel`) and unregistered visitors (`registration-closed-banner` + Resume form) smoothly into post-registration mode.

### F4.5 (CSPRNG Secret Santa Derangement Engine)
- **Uniform CSPRNG Rejection-Sampled Fisher-Yates (`src/services/assignments/derangement.ts`):** Uses Node.js `crypto.randomInt(0, maxExclusive)` (strictly zero `Math.random()`) to shuffle participant IDs and reject any permutation containing a fixed point (`shuffled[i] === participantIds[i]`), guaranteeing mathematically uniform sampling over all `!N` valid derangements (both single N-cycles and multi-cycle derangements, with acceptance probability converging to `1/e ≈ 36.8%` for all `N >= 3`).
- **Atomic Persistence on Closure (`src/services/participants/registration-service.ts`):** Inside the Serializable `FOR UPDATE` transaction triggered by the N-th registration, fetches all `N` game participants, generates `N` derangement pairs, persists them atomically via `tx.assignment.createMany()`, transitions `games.status = ASSIGNMENTS_GENERATED`, and logs only aggregate `{ gameId, assignmentCount }` (zero participant names or pairings logged).

### F4.6 (Non-Self & 1-to-1 Bijection Invariant Validation)
- **Formal Service Validator (`src/services/assignments/validator.ts`):** Independently asserts out-degree = 1 (every participant gives once), in-degree = 1 (every participant receives once), zero self-assignments, exact count equality, and strict game-domain membership before database writes; throws a non-exposed internal `AppError` with violation codes only (never leaking participant names/IDs).
- **Transaction & Engine Defense in Depth:** Combines pre-write `existingAssignmentsCount === 0` guard + `assertValidSecretSantaAssignments()` inside `registerParticipant()` with PostgreSQL's `chk_assignments_no_self`, `uq_assignments_game_santa`, `uq_assignments_game_child`, and composite cross-game FKs.

### F4.7 (Private Christmas Child Retrieval & Festive Reveal Screen)
- **Unicode-Safe Identity Header (`src/lib/participants/identity-header.ts`):** Encodes/decodes `X-Participant-Name` via URI component encoding so international names (e.g., `Élodie`) transmit cleanly across HTTP/Fetch headers while validating canonical name format (`400 MISSING_PARTICIPANT_IDENTITY` if missing/malformed).
- **Strict Isolation Service & Route (`src/services/assignments/assignment-service.ts`, `src/app/api/participants/assignment/route.ts`):** Selects strictly `assignmentAsSanta -> childParticipant.displayName` + outgoing `contribution.submittedAt` for the single requesting participant, computes server-UTC `canEditContribution`, and responds with `Cache-Control: no-store`.
- **Sealed-Envelope Reveal UI (`src/components/participants/AssignmentReveal.tsx`):** Keeps the assigned child shielded behind a crimson-and-gold sealed card until the participant clicks **Reveal My Christmas Child ✦**, unveils the luxury parchment card showing only their assigned child, and provides a one-click **Hide Name** button.

### F4.8 (Concurrent Final-Slot Safety & Atomic Rollback Verification)
- **Resilient Serializable Retry (`src/lib/db/transactions.ts`):** Expanded `withSerializableRetry()` retry budget to 8 attempts with deterministic jittered backoff and comprehensive PostgreSQL serialization/deadlock detection (`P2034`, `40001`, `40P01`, `"could not serialize access"`, `"deadlock detected"`), preventing transient conflict storms from surfacing as HTTP `500`.
- **Live PostgreSQL Concurrency & Rollback Suite (`tests/integration/registration-concurrency.test.ts`):** Exercises high-contention `Promise.all` bursts across real HTTP route handlers (`POST /api/participants/register`) against live PostgreSQL 17.12 and verifies full atomic rollback when assignment persistence fails mid-transaction.

---

## 4. Dependencies

- **Phase 3 (`F3.1`–`F3.3`) Approved:** Satisfied (Phase 3 Completion Approved on 2026-12-18; merged on `main` at `60af66e`).
- **Feature `F4.1` Approved:** Satisfied (approved and merged into `main` at `2fec09c` on 2026-12-18).
- **Feature `F4.2` Approved:** Satisfied (approved and merged into `main` at `34d2ab8` on 2026-12-18).
- **Feature `F4.3` Approved:** Satisfied (approved and merged into `main` at `23bebcb` on 2026-12-18).
- **Feature `F4.4` Approved:** Satisfied (approved and merged into `main` at `9ddba7a` on 2026-12-18).
- **Feature `F4.5` Approved:** Satisfied (approved and merged into `main` at `3434523` on 2026-12-18).
- **Feature `F4.6` Approved:** Satisfied (approved and merged into `main` at `1de93db` on 2026-12-18).
- Relies on atomic CSPRNG derangement persistence from `F4.5`–`F4.6`, canonical name lookup from `F4.2`, and `NameRegistration` post-registration state from `F4.4`.

---

## 5. Implementation Details (F4.1)

- Created `src/lib/participants/name.ts`, `src/lib/participants/client-storage.ts`, `src/services/participants/registration-service.ts`, `src/app/api/participants/register/route.ts`, and `src/components/participants/NameRegistration.tsx`.
- Upgraded `src/app/page.tsx` to an async dynamic Server Component loading live `getPublicGameStatus()` and rendering the participant `NameRegistration` experience.
- Updated `tests/components/home-page.test.tsx` and added 3 new test suites (`tests/unit/participant-name.test.ts`, `tests/components/name-registration.test.tsx`, `tests/integration/participant-registration.test.ts`).

### F4.2
- Hardened `src/lib/participants/name.ts` (NFKC, zero-width stripping, smart apostrophes/dashes, `areParticipantNamesEquivalent()`).
- Upgraded `src/components/participants/NameRegistration.tsx` with `errorCode` tracking, dedicated `duplicate-name-alert` guidance, and post-conflict input refocus.
- Added `tests/unit/duplicate-name-validation.test.ts` and `tests/integration/duplicate-name-validation.test.ts` (covering 9 collision variants, direct PostgreSQL `P2002`, post-`RESET` reuse, and simultaneous duplicate race), and expanded `tests/components/name-registration.test.tsx`.

### F4.3
- Added `identifyParticipant()` to `src/services/participants/registration-service.ts` and created `src/app/api/participants/identify/route.ts`.
- Upgraded `src/components/participants/NameRegistration.tsx` with returning-participant Resume mode, duplicate-alert shortcut, and post-full resume form.
- Created `tests/integration/participant-limit-identify.test.ts` (covering `N=3`, `N=5`, `N=12` dynamic limits + `identify` status & privacy checks) and expanded `tests/components/name-registration.test.tsx`.

### F4.4
- Added automatic transactional `REGISTRATION_OPEN → ASSIGNMENTS_GENERATED` closure and `registrationClosed` flag in `src/services/participants/registration-service.ts` and logged `registrationClosed` in `src/app/api/participants/register/route.ts`.
- Added 5-second visibility-aware polling, `409 REGISTRATION_CLOSED` auto-sync, `post-registration-panel`, and `registration-closed-banner` in `src/components/participants/NameRegistration.tsx`.
- Added `tests/integration/automatic-registration-closure.test.ts` and 2 new component transition tests in `tests/components/name-registration.test.tsx`.

### F4.5
- Created `src/services/assignments/derangement.ts` (`fisherYatesShuffle`, `generateSecretSantaDerangement`).
- Wired atomic derangement persistence into `src/services/participants/registration-service.ts` on N-th registration.
- Updated `tests/integration/participant-limit-identify.test.ts` to test against real auto-generated assignments.
- Added `tests/unit/derangement.test.ts` (4 tests incl. 4,500-trial chi-squared uniformity proof & sizes `3..100`) and `tests/integration/secret-santa-derangement.test.ts` (live PostgreSQL `N=3, 5, 12` atomic persistence + `N=8` non-determinism + privacy checks).

### F4.6
- Created `src/services/assignments/validator.ts` (`validateSecretSantaAssignments`, `assertValidSecretSantaAssignments`).
- Wired `assertValidSecretSantaAssignments()` and `existingAssignmentsCount === 0` pre-check into `src/services/participants/registration-service.ts`.
- Added `tests/unit/assignment-validator.test.ts` (1,040 property stress runs + all 10 violation code checks) and `tests/integration/assignment-invariants.test.ts` (4 direct PostgreSQL constraint checks + 10-game multi-size stress run).

### F4.7
- Created `src/lib/participants/identity-header.ts`, `src/services/assignments/assignment-service.ts`, `src/app/api/participants/assignment/route.ts`, and `src/components/participants/AssignmentReveal.tsx`.
- Mounted `<AssignmentReveal />` inside `NameRegistration.tsx`'s post-registration panel.
- Added `tests/components/assignment-reveal.test.tsx` and `tests/integration/private-assignment-retrieval.test.ts` (strict 5-player privacy isolation, Unicode header, pre-assignment gate, and server-UTC `canEditContribution` flip).

### F4.8
- Hardened `src/lib/db/transactions.ts` (`withSerializableRetry` maxAttempts `8`, jittered backoff, `40001`/`40P01`/`P2034` detection, `maxWait: 10000`, `timeout: 15000`).
- Added `tests/integration/registration-concurrency.test.ts` verifying 8-way final-slot burst, 10-way stampede into `N=4`, and atomic mid-transaction rollback.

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

### F4.3
- `src/app/api/participants/identify/route.ts`
- `tests/integration/participant-limit-identify.test.ts`

### F4.4
- `tests/integration/automatic-registration-closure.test.ts`

### F4.5
- `src/services/assignments/derangement.ts`
- `tests/unit/derangement.test.ts`
- `tests/integration/secret-santa-derangement.test.ts`

### F4.6
- `src/services/assignments/validator.ts`
- `tests/unit/assignment-validator.test.ts`
- `tests/integration/assignment-invariants.test.ts`

### F4.7
- `src/lib/participants/identity-header.ts`
- `src/services/assignments/assignment-service.ts`
- `src/app/api/participants/assignment/route.ts`
- `src/components/participants/AssignmentReveal.tsx`
- `tests/components/assignment-reveal.test.tsx`
- `tests/integration/private-assignment-retrieval.test.ts`

### F4.8
- `tests/integration/registration-concurrency.test.ts`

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

### F4.3
- `src/services/participants/registration-service.ts`
- `src/components/participants/NameRegistration.tsx`
- `tests/components/name-registration.test.tsx`
- `docs/phases/PHASE_04_REGISTRATION_ASSIGNMENT.md`
- `docs/test-cases/PHASE_04_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`

### F4.4
- `src/services/participants/registration-service.ts`
- `src/app/api/participants/register/route.ts`
- `src/components/participants/NameRegistration.tsx`
- `tests/components/name-registration.test.tsx`
- `docs/phases/PHASE_04_REGISTRATION_ASSIGNMENT.md`
- `docs/test-cases/PHASE_04_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`

### F4.5
- `src/services/participants/registration-service.ts`
- `tests/integration/participant-limit-identify.test.ts`
- `docs/phases/PHASE_04_REGISTRATION_ASSIGNMENT.md`
- `docs/test-cases/PHASE_04_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`

### F4.6
- `src/services/participants/registration-service.ts`
- `docs/phases/PHASE_04_REGISTRATION_ASSIGNMENT.md`
- `docs/test-cases/PHASE_04_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`

### F4.7
- `src/components/participants/NameRegistration.tsx`
- `tests/components/name-registration.test.tsx`
- `docs/phases/PHASE_04_REGISTRATION_ASSIGNMENT.md`
- `docs/test-cases/PHASE_04_TEST_CASES.md`
- `DEVELOPMENT_PROGRESS.md`

### F4.8
- `src/lib/db/transactions.ts`
- `docs/phases/PHASE_04_REGISTRATION_ASSIGNMENT.md`
- `docs/test-cases/PHASE_04_TEST_CASES.md`
- `MASTER_IMPLEMENTATION_PLAN.md`
- `DEVELOPMENT_PROGRESS.md`

---

## 8. Database Changes

- No new schema migrations required; writes validated participant rows into `participants` (`game_id`, `display_name`, `normalized_name`) protected by `uq_participants_game_normalized_name` and `chk_participants_non_empty` from `F2.1`.

---

## 9. API Changes

- `POST /api/participants/register` — Registers a unique participant by name (`201 Created`, `Cache-Control: no-store`), returning `{ participant: { id, displayName }, gameId, registrationStatus: "REGISTERED", participantCount, participantLimit, gameStatus, effectiveStatus, assignmentsGenerated }`.
- `POST /api/participants/identify` *(F4.3)* — Identifies an already-registered participant by canonical normalized name (`200 OK`, `Cache-Control: no-store`) returning `{ gameId, participant: { id, displayName }, gameStatus, effectiveStatus, participantCount, participantLimit, hasAssignment, contributionStatus }`, or uniform `404 PARTICIPANT_NOT_FOUND` without exposing registered names.
- `GET /api/participants/assignment` *(F4.7)* — Reads `X-Participant-Name` header (`400 MISSING_PARTICIPANT_IDENTITY` if absent/malformed), enforces assignments generated (`409 ASSIGNMENTS_NOT_READY`), and returns ONLY the requester's assigned Christmas child (`{ gameId, participantName, christmasChildName, assignmentStatus: "ASSIGNED", contributionStatus, canEditContribution }`, `200 OK`, `Cache-Control: no-store`).

---

## 10. Test Cases

Recorded in [PHASE_04_TEST_CASES.md](../test-cases/PHASE_04_TEST_CASES.md) (`TC-04-01-001`–`TC-04-01-007` for `F4.1`; `TC-04-02-001`–`TC-04-02-005` for `F4.2`; `TC-04-03-001`–`TC-04-03-005` for `F4.3`; `TC-04-04-001`–`TC-04-04-004` for `F4.4`; `TC-04-05-001`–`TC-04-05-004` for `F4.5`; `TC-04-06-001`–`TC-04-06-004` for `F4.6`; `TC-04-07-001`–`TC-04-07-005` for `F4.7`; `TC-04-08-001`–`TC-04-08-003` for `F4.8`).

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

## 12. Test Results (F4.1 – F4.7)

### F4.1 – F4.6 (Approved 2026-12-18)
- `F4.1`–`F4.6`: All 29 feature checks passed (124/124 Vitest; latest merge `1de93db`).

### F4.7 (Approved 2026-12-18)
- `npm run test`: **Pass** (38/38 test files, 128/128 tests passed; merged into `main` at `65824d8`)

### F4.8 (Executed 2026-12-18)
- `npm run format:check`: **Pass** (all matched files cleanly formatted)
- `npm run typecheck`: **Pass** (0 TypeScript errors)
- `npm run lint`: **Pass** (0 ESLint errors or warnings)
- `npm run test`: **Pass** (**39/39 test files, 131/131 tests passed** — 3 new `F4.8` live PostgreSQL high-contention concurrency & atomic rollback tests + 128 regression tests)
- `npm run build`: **Pass** (`prisma generate && next build` compiled all 14 routes cleanly in 3.0s)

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
- [x] Project Owner tests `F4.2` in the live running application and grants explicit approval. (Approved on 2026-12-18)

### F4.3 Acceptance Criteria
- [x] Registration dynamically enforces arbitrary configured limits (`N=3`, `N=5`, `N=12` verified against live PostgreSQL 17.12 with zero hardcoded counts; `(N+1)`-th rejected `409 REGISTRATION_CLOSED`).
- [x] `POST /api/participants/identify` resumes returning participants case/whitespace-insensitively without creating duplicates, reports accurate `hasAssignment` and `contributionStatus`, and returns uniform `404 PARTICIPANT_NOT_FOUND` with zero name or assignment leakage.
- [x] `NameRegistration` UI provides seamless **New Participant** / **Already Registered** mode switching, duplicate-alert resume shortcut, and post-full resume support.
- [x] All 111/111 Vitest tests, static checks, production build, and live built-server probes pass.
- [x] Project Owner tests `F4.3` in the live running application and grants explicit approval. (Approved on 2026-12-18)

### F4.4 Acceptance Criteria
- [x] Reaching configured `participantLimit` automatically transitions `games.status` from `REGISTRATION_OPEN` → `ASSIGNMENTS_GENERATED` inside the Serializable `FOR UPDATE` transaction (`registrationClosed: true`).
- [x] Any `(N+1)`-th registration immediately fails with `409 REGISTRATION_CLOSED` (preventing post-closure name enumeration) and automatically locks `participantLimit` on `/admin` (`409 PARTICIPANT_LIMIT_LOCKED`).
- [x] Returning participant `POST /api/participants/identify` remains functional after automatic closure, and UI switches seamlessly into post-registration / resume mode (including on `409 REGISTRATION_CLOSED` and via visibility-aware polling).
- [x] All 114/114 Vitest tests, static checks, and production build pass.
- [x] Project Owner tests `F4.4` in the live running application and grants explicit approval. (Approved on 2026-12-18)

### F4.5 Acceptance Criteria
- [x] CSPRNG (`crypto.randomInt`) Fisher-Yates derangement engine generates valid zero-self-assignment, 1-to-1 bijective pairings across arbitrary group sizes (`3, 4, 5, 7, 12, 25, 100`) with mathematically uniform distribution across all `!N` derangements.
- [x] Filling the N-th participant slot atomically persists exact `N` rows in PostgreSQL `assignments` inside the same Serializable `FOR UPDATE` transaction as registration closure (zero assignments created before N-th slot; zero partial sets).
- [x] `POST /api/participants/identify` reports `hasAssignment: true` while public `/api/game/status`, `/api/admin/game`, and logs leak zero pairings or child names.
- [x] All 120/120 Vitest tests, static checks, and production build pass.
- [x] Project Owner reviews/tests `F4.5` and grants explicit approval. (Approved on 2026-12-18)

### F4.6 Acceptance Criteria
- [x] Formal service validator (`validateSecretSantaAssignments` / `assertValidSecretSantaAssignments`) independently verifies zero self-assignments, exact 1-to-1 bijection, count equality, and domain integrity across 1,040 property runs (`N=3..100`) and detects all 10 adversarial violation classes.
- [x] `registerParticipant()` invokes `assertValidSecretSantaAssignments()` and verifies `existingAssignmentsCount === 0` inside the Serializable `FOR UPDATE` transaction prior to DB insert.
- [x] PostgreSQL engine independently enforces `chk_assignments_no_self`, `uq_assignments_game_santa`, `uq_assignments_game_child`, and cross-game composite FK (`P2003`), verified alongside 10 consecutive full live game lifecycles (`N=3..15`).
- [x] All 124/124 Vitest tests, static checks, and production build pass.
- [x] Project Owner reviews/tests `F4.6` and grants explicit approval. (Approved on 2026-12-18)

### F4.7 Acceptance Criteria
- [x] `GET /api/participants/assignment` enforces `X-Participant-Name` header (`400 MISSING_PARTICIPANT_IDENTITY`), pre-assignment state gate (`409 ASSIGNMENTS_NOT_READY`), unknown participant check (`404 PARTICIPANT_NOT_FOUND` with zero name leaks), and Unicode header decoding.
- [x] Returns ONLY the requesting participant's own assigned Christmas child (`Cache-Control: no-store`); complete assignment map and other participants' pairings never leave the server.
- [x] Festive `AssignmentReveal` screen keeps the assigned name shielded behind a wax seal until clicked, reveals only the requester's assigned child on luxury parchment, and lets the user re-hide the name anytime.
- [x] All 128/128 Vitest tests, static checks, production build, and live built-server probes pass.
- [x] Project Owner tests `F4.7` in the live running application and grants explicit approval. (Approved on 2026-12-18)

### F4.8 Acceptance Criteria
- [x] Eight simultaneous requests racing for the single final slot yield exactly `1` HTTP `201 Created`, `7` HTTP `409 REGISTRATION_CLOSED`, `0` HTTP `500` errors, exact `N` persisted participants, and exact `N` valid bijective Secret Santa assignments.
- [x] Ten simultaneous requests stampeding an empty `N = 4` game yield exactly `4` HTTP `201 Created`, `6` HTTP `409 REGISTRATION_CLOSED`, `0` HTTP `500` errors, and `games.status === ASSIGNMENTS_GENERATED`.
- [x] Mid-transaction failure during N-th slot assignment creation rolls back both the final participant row and all assignments atomically, leaving `games.status === REGISTRATION_OPEN`.
- [x] All 131/131 Vitest tests, static checks, and production build pass.

---

## 16. Completion Status

**Completed – Approved (2026-12-18)** (`F4.1`–`F4.8` implemented, verified against live PostgreSQL 17.12, and merged into `main`)
