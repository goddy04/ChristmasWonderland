# PHASE_02_DATABASE_BACKEND.md — Database and Backend Foundation

**Phase:** Phase 2 – Database and Backend Foundation  
**Phase Status:** In Progress  
**Active Feature:** `F2.1` – Complete Prisma Schema, SQL Constraints & Migrations (`feature/database-schema-migrations`)  
**Completion Status:** In Progress (`F2.1` Implemented – Awaiting Owner Testing)

---

## 1. Phase Objective

Implement the complete normalized PostgreSQL relational schema with database-enforced invariants and reproducible migrations, an idempotent database seed for the 8 luxury ornament designs, initial game, and secure environment-driven administrator bootstrap, and the authoritative game-state machine with live `GET /api/game/status`.

---

## 2. Requirements

Derived from `MASTER_BUILD_PROMPT.md` Section 11 & Phase 2, `DATABASE_DESIGN.md`, and `MASTER_IMPLEMENTATION_PLAN.md`:
- **F2.1 (`feature/database-schema-migrations`):** Complete 7-table Prisma schema (`games`, `participants`, `assignments`, `contributions`, `ornament_designs`, `administrators`, `admin_sessions`), `game_status` enum, SQL migrations with defense-in-depth PostgreSQL CHECK constraints, composite cross-game FKs, and partial unique indexes, verified via real PostgreSQL CRUD, constraint, cascade, and rollback integration tests. *(Implemented – Awaiting Owner Testing)*
- **F2.2 (`feature/database-seed`):** Idempotent seed script upserting 8 luxury ornament designs, ensuring initial `SETUP` game, and securely provisioning the administrator account from env vars. *(Pending F2.1 approval)*
- **F2.3 (`feature/game-state-engine`):** Game state transition validator, server-UTC derived `effectiveStatus`, transactional row-lock helpers, and live `GET /api/game/status`. *(Pending F2.2 approval)*

---

## 3. Technical Approach (F2.1)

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

---

## 4. Dependencies

- **Phase 1 (`F1.1`–`F1.4`) Approved:** Satisfied (Phase 1 Completion Approved on 2026-12-17; merged on `main` at `d94dff8`).

---

## 5. Implementation Details (F2.1)

- Replaced placeholder `prisma/schema.prisma` with the complete 7-model + `GameStatus` schema matching `DATABASE_DESIGN.md`.
- Created `prisma/migrations/migration_lock.toml` and `prisma/migrations/20261217173000_init_christmas_wonderland_schema/migration.sql`.
- Added `db:validate`, `db:migrate:dev`, `db:migrate:deploy`, and `db:migrate:status` scripts in `package.json`.
- Regenerated `@prisma/client` and applied migrations to both local PostgreSQL 17.12 databases (`christmas_wonderland_dev` and `christmas_wonderland_test`).
- Authored 9 comprehensive live PostgreSQL integration tests in `tests/integration/database-schema.test.ts` with a test-database safety guard (refusing to execute destructive cleanups unless `TEST_DATABASE_URL` points to a `test` database).

---

## 6. Created Files (F2.1)

- `prisma/migrations/migration_lock.toml`
- `prisma/migrations/20261217173000_init_christmas_wonderland_schema/migration.sql`
- `tests/integration/database-schema.test.ts`
- `docs/phases/PHASE_02_DATABASE_BACKEND.md`
- `docs/test-cases/PHASE_02_TEST_CASES.md`

---

## 7. Modified Files (F2.1)

- `prisma/schema.prisma`
- `package.json`
- `DEVELOPMENT_PROGRESS.md`
- `MASTER_IMPLEMENTATION_PLAN.md`
- `docs/phases/PHASE_01_FOUNDATION.md` (recorded explicit Phase 1 approval)
- `docs/test-cases/PHASE_01_TEST_CASES.md` (recorded explicit Phase 1 approval)

---

## 8. Database Changes

- Applied migration `20261217173000_init_christmas_wonderland_schema` to `christmas_wonderland_dev` and `christmas_wonderland_test`, creating enum `game_status`, 7 tables (`games`, `participants`, `assignments`, `contributions`, `ornament_designs`, `administrators`, `admin_sessions`), all foreign keys, unique/partial indexes, and 9 PostgreSQL `CHECK` constraints.

---

## 9. API Changes

- None in `F2.1` (`GET /api/game/status` is scoped to `F2.3`).

---

## 10. Test Cases

Recorded in [PHASE_02_TEST_CASES.md](../test-cases/PHASE_02_TEST_CASES.md) (`TC-02-01-001` through `TC-02-01-011`).

---

## 11. Exact Test Commands (F2.1)

```powershell
npm run db:validate
npm run db:generate
npx prisma migrate deploy
npx prisma migrate status
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run build
```

---

## 12. Test Results (F2.1)

Executed on 2026-12-17 against live PostgreSQL 17.12:
- `npm run db:validate`: **Pass** (`The schema at prisma\schema.prisma is valid`)
- `npm run db:generate`: **Pass** (Prisma Client v6.19.3 generated cleanly)
- `prisma migrate deploy` & `prisma migrate status`: **Pass** on both `christmas_wonderland_dev` and `christmas_wonderland_test` (`Database schema is up to date!`)
- `npm run typecheck`: **Pass** (0 errors)
- `npm run lint`: **Pass** (0 errors, 0 warnings)
- `npm run format:check`: **Pass** (all matched files formatted cleanly)
- `npm run test`: **Pass** (**11/11 test files, 50/50 tests passed** — 9 new F2.1 PostgreSQL schema/constraint/cascade/rollback tests + 41 Phase 1 regression tests)
- `npm run build`: **Pass** (`prisma generate && next build` compiled in 3.4s)

---

## 13. Known Issues

- Same non-exploitable upstream Next.js 15 transitive PostCSS build notice tracked for Phase 10 security review.

---

## 14. Known Limitations (F2.1)

1. Only Feature `F2.1` (schema & migrations) is implemented in Phase 2 so far — the 7 tables exist cleanly in PostgreSQL, but no seed data (8 ornament designs, initial `SETUP` game, initial admin) is populated yet (`F2.2`).
2. Core game-state machine service & `GET /api/game/status` are next in `F2.3`.

---

## 15. Acceptance Criteria (F2.1)

- [x] All 7 tables and `game_status` enum modeled in `prisma/schema.prisma` and validated cleanly.
- [x] SQL migration includes all PostgreSQL CHECK constraints, composite FKs, and partial unique indexes (`uq_games_single_active`, `uq_contributions_game_slot`, `chk_assignments_no_self`, etc.).
- [x] Migrations deploy cleanly to both `christmas_wonderland_dev` and `christmas_wonderland_test`.
- [x] Real PostgreSQL integration tests verify CRUD, unique normalized names, non-self assignment rejection, 1-to-1 assignment uniqueness, single-active-game enforcement, participant-limit bounds, contribution completeness & slot uniqueness, `ON DELETE RESTRICT` on ornaments, cascade deletion, and atomic transaction rollback.
- [x] All 50/50 Vitest tests, static checks, and production build pass.
- [ ] Project Owner verifies `F2.1` and grants explicit approval.

---

## 16. Completion Status

**In Progress (`F2.1` Implemented – Awaiting Owner Testing)**
