# PHASE_02_DATABASE_BACKEND.md — Database and Backend Foundation

**Phase:** Phase 2 – Database and Backend Foundation  
**Phase Status:** In Progress  
**Active Feature:** `F2.2` – Idempotent Database Seed (`feature/database-seed`)  
**Completion Status:** In Progress (`F2.1` Completed – Approved; `F2.2` Implemented – Awaiting Owner Testing)

---

## 1. Phase Objective

Implement the complete normalized PostgreSQL relational schema with database-enforced invariants and reproducible migrations, an idempotent database seed for the 8 luxury ornament designs, initial game, and secure environment-driven administrator bootstrap, and the authoritative game-state machine with live `GET /api/game/status`.

---

## 2. Requirements

Derived from `MASTER_BUILD_PROMPT.md` Section 11 & Phase 2, `DATABASE_DESIGN.md`, and `MASTER_IMPLEMENTATION_PLAN.md`:
- **F2.1 (`feature/database-schema-migrations`):** Complete 7-table Prisma schema (`games`, `participants`, `assignments`, `contributions`, `ornament_designs`, `administrators`, `admin_sessions`), `game_status` enum, SQL migrations with defense-in-depth PostgreSQL CHECK constraints, composite cross-game FKs, and partial unique indexes, verified via real PostgreSQL CRUD, constraint, cascade, and rollback integration tests. *(Completed – Approved)*
- **F2.2 (`feature/database-seed`):** Idempotent seed script upserting 8 luxury ornament designs, ensuring initial `SETUP` game, and securely provisioning the administrator account from env vars. *(Implemented – Awaiting Owner Testing)*
- **F2.3 (`feature/game-state-engine`):** Game state transition validator, server-UTC derived `effectiveStatus`, transactional row-lock helpers, and live `GET /api/game/status`. *(Pending F2.2 approval)*

---

## 3. Technical Approach (F2.1 & F2.2)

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

### F2.2 (Implemented – Awaiting Approval)
- **Luxury Ornament Catalogue (`src/lib/ornaments/catalog.ts`):** Canonical typed definitions for all 8 luxury ornaments (`crimson-gold-bauble`, `emerald-velvet-sphere`, `golden-filigree-orb`, `frost-crystal-teardrop`, `silver-snowflake-medallion`, `champagne-pearl-bauble`, `ruby-starlight-finial`, `midnight-sapphire-globe`) with PBR `materialConfig` metadata for Phase 5 & Phase 6.
- **Argon2id Password Security (`src/lib/security/password.ts`, `scripts/hash-admin-password.ts`):** Uses `@node-rs/argon2` (Argon2id, `m=65536`, `t=3`, `p=1`, `outputLen=32`) with `serverExternalPackages: ["@node-rs/argon2"]` in `next.config.ts`, minimum 12-character admin password validation, dummy timing equalization helper, and interactive/piped CLI (`npm run admin:hash-password`).
- **Idempotent Seed Runner (`src/lib/db/seed-runner.ts`, `prisma/seed.ts`):** Upserts all 8 ornament designs without duplicating rows, ensures one active `SETUP` game while preserving any existing active game untouched, and upserts an administrator **strictly from `ADMIN_PASSWORD_HASH`** (zero hardcoded credentials).
- **Test Isolation Hardening (`vitest.config.ts`):** Set `fileParallelism: false` so integration test files targeting `christmas_wonderland_test` execute sequentially without cross-file truncation races.

---

## 4. Dependencies

- **Phase 1 (`F1.1`–`F1.4`) Approved:** Satisfied (Phase 1 Completion Approved on 2026-12-17; merged on `main` at `d94dff8`).
- **Feature `F2.1` Approved:** Satisfied (approved and merged into `main` at commit `bde7eb4`).

---

## 5. Implementation Details (F2.1 & F2.2)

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

---

## 6. Created Files (F2.1 & F2.2)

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

---

## 7. Modified Files (F2.2)

- `package.json` & `package-lock.json`
- `next.config.ts`
- `vitest.config.ts`
- `DEVELOPMENT_PROGRESS.md`
- `docs/phases/PHASE_02_DATABASE_BACKEND.md`
- `docs/test-cases/PHASE_02_TEST_CASES.md`

---

## 8. Database Changes

- F2.1: Applied initial 7-table migration (`20261217173000_init_christmas_wonderland_schema`) to `christmas_wonderland_dev` and `christmas_wonderland_test`.
- F2.2: Seeded `christmas_wonderland_dev` with 8 luxury `ornament_designs` and 1 initial `SETUP` game (`12e6f974-d5c2-4560-899e-8b42be8aac26`), verified strictly idempotent across repeated `npm run db:seed` executions.

---

## 9. API Changes

- None in `F2.1` (`GET /api/game/status` is scoped to `F2.3`).

---

## 10. Test Cases

Recorded in [PHASE_02_TEST_CASES.md](../test-cases/PHASE_02_TEST_CASES.md) (`TC-02-01-001`–`011` for F2.1; `TC-02-02-001`–`007` for F2.2).

---

## 11. Exact Test Commands (F2.2)

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run db:seed
npm run build
```

---

## 12. Test Results (F2.1 & F2.2)

### F2.1 (Approved)
- 11/11 checks passed (50/50 Vitest tests incl. live PostgreSQL constraints & rollback).

### F2.2 (Executed 2026-12-17)
- `npm run typecheck`: **Pass** (0 errors)
- `npm run lint`: **Pass** (0 errors, 0 warnings)
- `npm run format:check`: **Pass** (all matched files cleanly formatted)
- `npm run test`: **Pass** (**14/14 test files, 57/57 tests passed** — 7 new F2.2 tests + 50 Phase 1/F2.1 regression tests)
- `npm run admin:hash-password` CLI: **Pass** (verified `$argon2id$v=19$m=65536,t=3,p=1$` output)
- `npm run db:seed` Run #1 & Run #2 on `christmas_wonderland_dev`: **Pass** (Run #1 created 8 ornaments & 1 `SETUP` game; Run #2 preserved exact same `activeGameId` with `activeGameCreated: false`)
- `npm run build`: **Pass** (`prisma generate && next build` compiled in 2.6s)

---

## 13. Known Issues

- Same non-exploitable upstream Next.js 15 transitive PostCSS build notice tracked for Phase 10 security review.

---

## 14. Known Limitations (F2.2)

1. `ADMIN_PASSWORD_HASH` in local `.env` is intentionally blank until you generate a password hash with `npm run admin:hash-password` (or before Phase 3 `F3.1` admin login testing), so zero hardcoded admin passwords exist in the repository or dev DB.
2. Core game-state machine service & `GET /api/game/status` are implemented next in **Feature `F2.3`** (final feature of Phase 2).
3. Prisma 6 emits a deprecation notice for `package.json#prisma` ahead of Prisma 7; this is non-blocking on Prisma 6.19.3.

---

## 15. Acceptance Criteria (F2.2)

- [x] All 8 luxury ornament designs upserted idempotently with valid PBR `materialConfig`.
- [x] Initial active `SETUP` game created cleanly when absent and preserved untouched across repeated seed runs.
- [x] Administrator bootstrap reads strictly from `ADMIN_PASSWORD_HASH` (Argon2id PHC format), never hardcoding credentials; `npm run admin:hash-password` CLI provided.
- [x] Running `npm run db:seed` twice against live `christmas_wonderland_dev` is 100% idempotent.
- [x] All 57/57 Vitest tests (including live PostgreSQL seed + schema + health + Phase 1 regressions), `typecheck`, `lint`, `format:check`, and `next build` pass.
- [ ] Project Owner verifies `F2.2` and grants explicit approval.

---

## 16. Completion Status

**In Progress (`F2.1` Completed – Approved; `F2.2` Implemented – Awaiting Owner Testing)**
