# TESTING_STRATEGY.md — Christmas Wonderland

**Project:** Christmas Wonderland  
**Document Status:** Phase 0 Technical Specification (`Completed – Approved` on 2026-12-17)  
**Governing Standards:** `MASTER_BUILD_PROMPT.md` Section 19 & `PROCEDURE.md` Sections 4, 7, 8, 9, 10

---

## 1. Testing Philosophy & Non-Negotiable Rules

1. **Zero Untested Features:** Every feature must pass automated developer tests, manual developer verification, and regression checks before being presented for Project Owner testing.
2. **Real Implementation Only:** Automated tests execute against real business services, real API route handlers, and a real isolated PostgreSQL test database — never mocked backend success paths masquerading as persistence.
3. **Zero Fabricated Results:** Every reported test result must correspond to an actual command execution with recorded output. Expected assertions are never weakened just to make buggy code pass.
4. **Strict Three-Environment Separation:**
   - **Development Testing:** Developer automated test suites + developer manual walkthrough on local/dev test DB.
   - **Project Owner Testing:** Real browser interaction by the Project Owner following the Feature Testing Guide against the live running local/staging application.
   - **Production Validation:** Final verification against deployed production infrastructure, managed PostgreSQL, and HTTPS configuration (Phase 13–14).

---

## 2. Test Case Naming & Documentation Standard

Every test case uses the mandatory naming format from `PROCEDURE.md` Section 7.2:
```text
TC-[PHASE]-[FEATURE]-[NUMBER]
```
Examples:
- `TC-00-01-001` — Phase 0, Feature 1, Test Case 1 (Requirement traceability check)
- `TC-04-01-001` — Phase 4, Feature 1, Test Case 1 (Valid participant registration)
- `TC-08-01-004` — Phase 8, Feature 1, Test Case 4 (Browser clock manipulation blocked by server UTC time)

All test cases are recorded in per-phase files under `docs/test-cases/`:
- `docs/test-cases/PHASE_00_TEST_CASES.md`
- `docs/test-cases/PHASE_01_TEST_CASES.md`
- ... through `PHASE_14_TEST_CASES.md`

Each record contains: **Test ID, Feature ID, Test Objective, Prerequisites, Test Steps, Expected Result, Actual Result, Execution Status, Execution Date**.

---

## 3. Test Pyramid & Coverage Matrix

| Category | Tooling | Execution Scope | Mandatory Coverage Areas |
|---|---|---|---|
| **Specification Audits (Phase 0)** | Manual + scripted doc cross-check | Phase 0 | Traceability, schema constraints, API consistency, security review, Git hygiene. |
| **Unit Tests** | Vitest (`tests/unit/**/*.test.ts`) | Phase 1+ | Name normalization, duplicate detection, participant-limit validation, CSPRNG derangement generator (1,000+ randomized runs across N=3, 5, 12, 50, 100), non-self & bijection invariants, state transition guards, server-clock reveal evaluation, deterministic 3D slot math (no overlaps). |
| **Integration & Database Tests** | Vitest + real PostgreSQL test DB (`tests/integration/**/*.test.ts`) | Phase 1+ | Prisma migrations, CHECK constraints (attempting illegal self-assignment in SQL fails), unique normalized-name index, single-active-game partial index, atomic registration + assignment generation, contribution persistence, transactional reset & rollback on injected failure. |
| **API Contract & Security Tests** | Vitest calling Next.js route handlers / HTTP server (`tests/api/**/*.test.ts`) | Phase 2+ | Every endpoint's happy path, Zod 400 validation, 401/403 authorization, 409 conflicts, 429 rate limiting, CSRF origin rejection, pre-reveal zero-leak assertions, cross-participant access denials, XSS/SQLi payload handling. |
| **Frontend Component Tests** | Vitest + React Testing Library (`tests/components/**/*.test.tsx`) | Phase 1+ | Registration form errors, guided letter prompts & preview, ornament selection state, countdown formatting, WebGL fallback rendering, reset confirmation dialog. |
| **Concurrency Tests** | Vitest `Promise.all` against PostgreSQL (`tests/concurrency/**/*.test.ts`) | Phase 4, 5, 9, 11 | Simultaneous final-slot registrations (e.g., 10 concurrent requests competing for the last 2 slots), simultaneous duplicate-name registrations, concurrent contribution submissions, simultaneous admin resets. |
| **End-to-End (E2E) Browser Tests** | Playwright (`tests/e2e/**/*.spec.ts`) | Phase 6, 7, 8, 9, 11, 14 | Full real-browser workflow with configurable `N` (default 5 + second run with 3), multi-context cross-browser shared tree sync, browser clock tampering test, refresh resilience at every stage, mobile viewport (375×812), tablet (768×1024), desktop (1440×900), and `reducedMotion: 'reduce'`. |

---

## 4. Planned Test Execution Commands (From Phase 1 Onward)

*(Note: During Phase 0, no application package exists yet; Phase 0 executes specification verification checks. From Phase 1 onward, the following npm scripts will be configured and executed.)*

```bash
# Type safety & static quality
npm run typecheck
npm run lint

# Unit & component tests
npm run test:unit

# Database integration & API contract tests (against isolated TEST_DATABASE_URL)
npm run test:integration
npm run test:api

# Concurrency & transaction lock tests
npm run test:concurrency

# Full Vitest suite (regression gate)
npm run test

# End-to-end Playwright browser tests
npm run test:e2e

# Production build verification
npm run build
```

---

## 5. Regression Matrix (`PROCEDURE.md` Section 9)

Whenever a new feature modifies existing code or schema, all dependent regression suites MUST be re-executed:

| Feature Area Added/Modified | Mandatory Regression Re-Checks |
|---|---|
| Duplicate-name validation (F4.2) | Registration (F4.1), Game status counts (F2.3) |
| Automatic registration closure (F4.4) | Registration (F4.1–F4.3), Admin game status (F3.3) |
| Assignment generation (F4.5–F4.8) | Registration & participant count (F4.1–F4.4), Admin progress (F3.3) |
| Message editor & edit restrictions (F5.1–F5.2) | Assignment retrieval (F4.7), Pre-reveal privacy |
| Ornament selection & public metadata (F5.3–F5.4) | Message persistence (F5.1–F5.2), Privacy projections |
| 3D Christmas tree & sync (F6.1–F6.3) | Public ornament metadata (F5.4), Game status (F2.3) |
| Reveal engine & opening experience (F8.1–F8.3) | Assignment & message privacy, Contribution edit lock at reveal |
| Administrator game reset (F9.1) | **ALL game modules** (Admin config, registration, assignments, contributions, ornaments, tree sync, reveal) |
| Security hardening (F10.1–F10.2) | All public, participant, and administrator API routes |

---

## 6. Test Data Isolation & Safety Policy (`PROCEDURE.md` Section 8)

1. **Dedicated Test Database:** Automated integration/API/E2E tests require `TEST_DATABASE_URL` pointing to a separate database/schema (asserted by test harness before running destructive cleanups — tests refuse to run if `TEST_DATABASE_URL` matches a production hostname).
2. **Identifiable Test Fixtures:** All test participants use obvious synthetic names (e.g., `TestAlice`, `TestBob`, `TestClara`, `TestDavid`, `TestElena`) and clearly synthetic messages (`[TEST] Merry Christmas from automated suite`).
3. **Controlled Reveal Timestamps:** Reveal tests use either an injectable server `Clock` (unit/integration) or a short future reveal timestamp (e.g., `now + 10 seconds` in isolated E2E test games) rather than mutating production games.
4. **Safe Reset Protocol:** Destructive reset tests execute solely on test databases or dedicated throwaway development games; never reset a live user game without explicit owner confirmation.

---

## 7. Failure Handling Protocol (`PROCEDURE.md` Section 10)

If any developer automated test, manual verification step, or regression test fails:
1. Record the failure accurately in the phase test cases file.
2. Diagnose and fix the root cause in implementation (never adjust expected results to mask bugs).
3. Re-run the failed test, related feature tests, and regression tests until 100% pass.
4. If blocked by an external dependency (e.g., unavailable database), mark the feature `Blocked`, document exact evidence, and notify the Project Owner immediately.
