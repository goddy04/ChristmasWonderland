# PHASE_02_DATABASE_BACKEND.md — Database and Backend Foundation

**Phase:** Phase 2 – Database and Backend Foundation  
**Phase Status:** Implemented – Awaiting Approval  
**Active Feature:** All Phase 2 features (`F2.1`–`F2.3`) Completed – Approved; awaiting explicit Phase 2 approval  
**Completion Status:** Implemented – Awaiting Approval

---

## 1. Phase Objective

Implement the complete normalized PostgreSQL relational schema with database-enforced invariants and reproducible migrations, an idempotent database seed for the 8 luxury ornament designs, initial game, and secure environment-driven administrator bootstrap, and the authoritative game-state machine with live `GET /api/game/status`.

---

## 2. Requirements

Derived from `MASTER_BUILD_PROMPT.md` Section 11 & Phase 2, `DATABASE_DESIGN.md`, and `MASTER_IMPLEMENTATION_PLAN.md`:
- **F2.1 (`feature/database-schema-migrations`):** Complete 7-table Prisma schema (`games`, `participants`, `assignments`, `contributions`, `ornament_designs`, `administrators`, `admin_sessions`), `game_status` enum, SQL migrations with defense-in-depth PostgreSQL CHECK constraints, composite cross-game FKs, and partial unique indexes, verified via real PostgreSQL CRUD, constraint, cascade, and rollback integration tests. *(Completed – Approved)*
- **F2.2 (`feature/database-seed`):** Idempotent seed script upserting 8 luxury ornament designs, ensuring initial `SETUP` game, and securely provisioning the administrator account from env vars. *(Completed – Approved)*
- **F2.3 (`feature/game-state-engine`):** Game state transition validator, server-UTC derived `effectiveStatus`, transactional row-lock helpers, and live `GET /api/game/status`. *(Completed – Approved)*

---

## 3. Technical Approach (F2.1 – F2.3)

### F2.1 (Approved)

- **Prisma Schema (`prisma/schema.prisma`):** Models all 7 tables and `game_status` enum with UUID primary keys, `TIMESTAMPTZ(6)` UTC timestamps, explicit snake_case DB mappings, composite cross-game foreign keys (`assignments` → `participants(game_id, id)` and `contributions` → `assignments(game_id, id)`), `ON DELETE CASCADE` on game-scoped children, and `ON DELETE RESTRICT` on `contributions.ornament_design_id → ornament_designs.id`.
- **Custom PostgreSQL Constraints (`prisma/migrations/20261217173000_init_christmas_wonderland_schema/migration.sql`):**
  - `uq_games_single_active`: Partial unique index `ON games ((true)) WHERE status <> 'RESET'` enforcing at most one active game.
  - `chk_games_participant_limit_range`: Enforces `participant_limit` in `3..100` when configured.
  - `chk_games_configured_when_active`: Enforces non-null `participant_limit` and `reveal_at` once leaving `SETUP`.
  - `chk_games_reset_timestamp`: Enforces `reset_at` is non-null iff `status = 'RESET'`.
  - `chk_participants_non_empty`: Rejects blank display/normalized names.
  - `chk_assignments_no_self`: Enforces `santa_participant_id <> child_participant_id` directly in PostgreSQL.
  - `chk_contributions_message_len` & `chk_contributions_alias_len`: Enforces `1..2000` char message and `1..60` char alias bounds.
  - `chk_contributions_submitted_complete` & `chk_contributions_slot_non_negative`: Enforces `ornament_design_id` and `tree_slot_index` are present before `submitted_at` is set.
  - `uq_contributions_game_slot`: Partial unique index `ON contributions (game_id, tree_slot_index) WHERE tree_slot_index IS NOT NULL` preventing duplicate 3D branch slots.
- **Migration Verification:** Applied reproducibly via `prisma migrate deploy` to both `christmas_wonderland_dev` and `christmas_wonderland_test`.

### F2.2 (Approved)
- **Luxury Ornament Catalogue (`src/lib/ornaments/catalog.ts`):** Canonical typed definitions for all 8 luxury ornaments (`crimson-gold-bauble`, `emerald-velvet-sphere`, `golden-filigree-orb`, `frost-crystal-teardrop`, `silver-snowflake-medallion`, `champagne-pearl-bauble`, `ruby-starlight-finial`, `midnight-sapphire-globe`) with PBR `materialConfig` metadata for Phase 5 & Phase 6.
- **Argon2id Password Security (`src/lib/security/password.ts`, `scripts/hash-admin-password.ts`):** Uses `@node-rs/argon2` (Argon2id, `m=65536`, `t=3`, `p=1`, `outputLen=32`) with `serverExternalPackages: ["@node-rs/argon2"]` in `next.config.ts`, minimum 12-character admin password validation, dummy timing equalization helper, and interactive/piped CLI (`npm run admin:hash-password`).
- **Idempotent Seed Runner (`src/lib/db/seed-runner.ts`, `prisma/seed.ts`):** Upserts all 8 ornament designs without duplicating rows, ensures one active `SETUP` game while preserving any existing active game untouched, and upserts an administrator **strictly from `ADMIN_PASSWORD_HASH`** (zero hardcoded credentials).
- **Test Isolation Hardening (`vitest.config.ts`):** Set `fileParallelism: false` so integration test files targeting `christmas_wonderland_test` execute sequentially without cross-file truncation races.

### F2.3 (Approved)
- **Game State Machine (`src/services/game/state-machine.ts`):** Pure transition matrix for all 7 `GameStatus` values (`SETUP` through `RESET`), `assertValidGameTransition()` throwing `ConflictError` on invalid transitions, server-UTC `computeEffectiveGameStatus()` deriving `REVEAL_AVAILABLE` automatically at `revealAt` only after assignments exist, and operation/limit guards (`3..100`).
- **Transactional Concurrency Primitives (`src/lib/db/transactions.ts`):** `lockActiveGameRow(tx)` executing `SELECT ... FROM games WHERE status <> 'RESET' FOR UPDATE` plus `withSerializableRetry()` with bounded backoff on `P2034` / `40001` serialization conflicts.
- **Public Game Status Service & API (`src/services/game/game-service.ts`, `src/app/api/game/status/route.ts`):** Strict allow-list aggregate queries returning the exact `API_SPECIFICATION.md` Section 3.1 payload with `Cache-Control: no-store` — physically incapable of returning participant names, assignments, aliases, or private messages.

---

## 4. Dependencies

- **Phase 1 (`F1.1`–`F1.4`) Approved:** Satisfied (Phase 1 Completion Approved on 2026-12-17; merged on `main` at `d94dff8`).
- **Feature `F2.1` Approved:** Satisfied (approved and merged into `main` at commit `bde7eb4`).
- **Feature `F2.2` Approved:** Satisfied (approved and merged into `main` at commit `c331a11`).

---

## 5. Implementation Details (F2.1 – F2.3)

### F2.1
- Replaced placeholder `prisma/schema.prisma` with the complete 7-model + `GameStatus` schema matching `DATABASE_DESIGN.md`.
- Created `prisma/migrations/migration_lock.toml` and `prisma/migrations/20261217173000_init_christmas_wonderland_schema/migration.sql`.
- Added `db:validate`, `db:migrate:dev`, `db:migrate:deploy`, and `db:migrate:status` scripts in `package.json`.
- Regenerated `@prisma/client` and applied migrations to both local PostgreSQL 17.12 databases (`christmas_wonderland_dev` and `christmas_wonderland_test`).
- Authored 9 comprehensive live PostgreSQL integration tests in `tests/integration/database-schema.test.ts` with a test-database safety guard (refusing to execute destructive cleanups unless `TEST_DATABASE_URL` points to a `test` database).

### F2.2
- Installed `@node-rs/argon2@^2.0.2` and `tsx@^4.19.4`; added `serverExternalPackages: ["@node-rs/argon2"]` to `next.config.ts`.
- Added `db:seed`, `admin:hash-password`, and `prisma.seed` to `package.json`.
- Created `src/lib/ornaments/catalog.ts`, `src/lib/security/password.ts`, `src/lib/db/seed-runner.ts`, `prisma/seed.ts`, and `scripts/hash-admin-password.ts`.
- Added `fileParallelism: false` to `vitest.config.ts` to keep shared PostgreSQL test files race-free.
- Added unit and live PostgreSQL integration tests (`tests/unit/ornament-catalog.test.ts`, `tests/unit/password.test.ts`, `tests/integration/database-seed.test.ts`).

### F2.3
- Created `src/services/game/state-machine.ts`, `src/lib/db/transactions.ts`, `src/services/game/game-service.ts`, and `src/app/api/game/status/route.ts`.
- Added a direct `/api/game/status` link on `src/app/page.tsx` and updated `tests/components/home-page.test.tsx`.
- Added 5 state-machine unit tests (`tests/unit/game-state-machine.test.ts`) and 4 live PostgreSQL privacy/reveal/row-lock/API tests (`tests/integration/game-status-api.test.ts`).

---

## 6. Created Files (F2.1 – F2.3)

### F2.1
- `prisma/migrations/migration_lock.toml`
- `prisma/migrations/20261217173000_init_christmas_wonderland_schema/migration.sql`
- `tests/integration/database-schema.test.ts`
- `docs/phases/PHASE_02_DATABASE_BACKEND.md`
- `docs/test-cases/PHASE_02_TEST_CASES.md`

### F2.2
- `src/lib/ornaments/catalog.ts`
- `src/lib/security/password.ts`
- `src/lib/db/seed-runner.ts`
- `prisma/seed.ts`
- `scripts/hash-admin-password.ts`
- `tests/unit/ornament-catalog.test.ts`
- `tests/unit/password.test.ts`
- `tests/integration/database-seed.test.ts`

### F2.3
- `src/services/game/state-machine.ts`
- `src/lib/db/transactions.ts`
- `src/services/game/game-service.ts`
- `src/app/api/game/status/route.ts`
- `tests/unit/game-state-machine.test.ts`
- `tests/integration/game-status-api.test.ts`

---

## 7. Modified Files (F2.3)

- `src/app/page.tsx`
- `tests/components/home-page.test.tsx`
- `DEVELOPMENT_PROGRESS.md`
- `docs/phases/PHASE_02_DATABASE_BACKEND.md`
- `docs/test-cases/PHASE_02_TEST_CASES.md`

---

## 8. Database Changes

- F2.1: Applied initial 7-table migration (`20261217173000_init_christmas_wonderland_schema`) to `christmas_wonderland_dev` and `christmas_wonderland_test`.
- F2.2: Seeded `christmas_wonderland_dev` with 8 luxury `ornament_designs` and 1 initial `SETUP` game (`12e6f974-d5c2-4560-899e-8b42be8aac26`), verified strictly idempotent across repeated `npm run db:seed` executions.

---

## 9. API Changes

- Implemented `GET /api/game/status` (`src/app/api/game/status/route.ts`) matching `API_SPECIFICATION.md` Section 3.1 (`200 OK`, `Cache-Control: no-store`, zero private participant/assignment/message exposure).

---

## 10. Test Cases

Recorded in [PHASE_02_TEST_CASES.md](../test-cases/PHASE_02_TEST_CASES.md) (`TC-02-01-001`–`011` for F2.1; `TC-02-02-001`–`007` for F2.2; `TC-02-03-001`–`007` for F2.3).

---

## 11. Exact Test Commands (F2.3)

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run build
```

---

## 12. Test Results (F2.1 – F2.3)

### F2.1 & F2.2 (Approved)
- F2.1: 11/11 checks passed (50/50 Vitest tests).
- F2.2: 7/7 checks passed (57/57 Vitest tests + double live `npm run db:seed`).

### F2.3 (Executed 2026-12-17)
- `npm run typecheck`: **Pass** (0 errors)
- `npm run lint`: **Pass** (0 errors, 0 warnings)
- `npm run format:check`: **Pass** (all matched files formatted cleanly)
- `npm run test`: **Pass** (**16/16 test files, 66/66 tests passed** — 9 new F2.3 unit/integration/privacy/row-lock tests + 57 prior regression tests)
- `npm run build`: **Pass** (`prisma generate && next build` compiled `/api/game/status` + all routes cleanly in 5.2s)
- Live Built Server Probe: **Pass** (`GET /api/game/status` HTTP 200, `Cache-Control: no-store`, seeded `SETUP` game `12e6f974-...`; `POST /api/game/status` HTTP 405; `/` HTTP 200 with link)

---

## 13. Known Issues

- Same non-exploitable upstream Next.js 15 transitive PostCSS build notice tracked for Phase 10 security review.

---

## 14. Known Limitations (F2.3)

1. All 3 Phase 2 features (`F2.1`–`F2.3`) are now implemented (`F2.1`–`F2.2` approved; `F2.3` awaiting owner testing & approval).
2. Because administrator configuration activates in Phase 3 (`F3.2`), the live seeded dev game currently reports `status: "SETUP"` with `participantLimit: null` and `revealAt: null`.
3. Non-blocking Prisma 6 deprecation notice for `package.json#prisma` ahead of Prisma 7 remains.

---

## 15. Acceptance Criteria (F2.3)

- [x] Game state machine models all 7 `GameStatus` states, rejects invalid transitions with `ConflictError`, and validates `participantLimit` bounds (`3..100`).
- [x] `computeEffectiveGameStatus()` derives `REVEAL_AVAILABLE` automatically from server UTC time only once assignments exist.
- [x] `lockActiveGameRow()` (`SELECT ... FOR UPDATE`) and `withSerializableRetry()` verified against live PostgreSQL 17.12.
- [x] `GET /api/game/status` returns exact `API_SPECIFICATION.md` Section 3.1 contract with `Cache-Control: no-store` and leaks zero participant names, assignments, aliases, or private messages.
- [x] All 66/66 Vitest tests, static checks, production build, and live server probes pass.
- [x] Project Owner verifies `F2.3` (`GET /api/game/status`) and grants explicit approval. (Approved on 2026-12-18)
- [x] Phase 2 integration verification (`db:validate`, `db:migrate:status`, `typecheck`, `lint`, `format:check`, all 66/66 Vitest tests incl. live PostgreSQL 17.12 schema/seed/privacy/row-locks, and production `build`) passed 100%.
- [ ] Explicit Phase 2 completion approval granted by Project Owner before starting Phase 3.

---

## 16. Completion Status

**Implemented – Awaiting Approval** (All features `F2.1`–`F2.3` individually `Completed – Approved`; awaiting explicit Phase-level approval per `PROCEDURE.md` Section 6)
