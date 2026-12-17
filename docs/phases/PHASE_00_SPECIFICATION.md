# PHASE_00_SPECIFICATION.md — Requirements Consolidation and Technical Specification

**Phase:** Phase 0  
**Feature ID:** F0.1  
**Git Branch:** `feature/phase-0-technical-specification`  
**Completion Status:** Completed – Approved (2026-12-17)

---

## 1. Phase Objective

Inspect the existing workspace and GitHub repository (`https://github.com/goddy04/ChristmasWonderland`), consolidate every product, UX, security, database, API, and QA requirement from `MASTER_BUILD_PROMPT.md` and `PROCEDURE.md`, and establish a complete, conflict-free technical specification and feature-level implementation plan before writing any application source code.

---

## 2. Requirements

Derived from `MASTER_BUILD_PROMPT.md` (Sections 1–24, Phase 0) and `PROCEDURE.md` (Sections 1–14):
1. Inspect local workspace and remote GitHub repository without overwriting or discarding existing files.
2. Identify local development toolchain, runtime versions, and missing dependencies.
3. Document the complete modular monolithic system architecture (5 logical layers, 3D scene strategy, state machine, frontend module hierarchy, security & privacy controls).
4. Design the normalized PostgreSQL relational database schema with DB-enforced constraints, indexes, cascade behavior, and transactional workflows.
5. Define the complete REST API contract for public, participant, and administrator endpoints with validation, authorization, and error contracts.
6. Break all 15 phases (Phases 0–14) into independently testable features with clear dependencies and Git feature branches.
7. Define the automated, manual, regression, concurrency, and E2E testing strategy and test-case naming standard (`TC-[PHASE]-[FEATURE]-[NUMBER]`).
8. Document deployment architecture blueprint and environment variable plan without committing real secrets.
9. Establish `.gitignore` and initialize `DEVELOPMENT_PROGRESS.md`.
10. Write **zero** application implementation code during Phase 0 and stop for explicit Project Owner approval.

---

## 3. Technical Approach

- **Repository Baseline:** Remote `https://github.com/goddy04/ChristmasWonderland.git` was verified empty; local workspace contained `MASTER_BUILD_PROMPT.md` and `PROCEDURE.md`. Initialized local Git with `main` preserving the two original files (`17cd941`), configured `origin` remote, and isolated all Phase 0 deliverables on `feature/phase-0-technical-specification` (local-only until explicit owner approval to push/merge).
- **Stack Selection:** Next.js (App Router) + React + TypeScript + Tailwind CSS + Framer Motion + Three.js / React Three Fiber / Drei + Zustand + Zod + PostgreSQL + Prisma ORM + Argon2id (`argon2`) + Vitest + React Testing Library + Playwright + npm (`10.9.2` on Node `22.14.0`).
- **Key Architectural Decisions:**
  1. **Configurable Participant Limits:** Validated integer `3..100` (minimum `3` so genuine Secret Santa anonymity exists, unlike `N = 2` where both players immediately know each other; algorithm supports `N ≥ 2` without code changes if owner requests a lower test minimum).
  2. **Effective vs. Persisted Reveal State:** Server dynamically computes `effectiveStatus = 'REVEAL_AVAILABLE'` whenever assignments exist and `serverUtcNow >= game.revealAt`, ensuring automatic server-enforced reveal activation without manual admin intervention or browser-clock bypass.
  3. **Game History with Hard-Purged Private Data on Reset:** Transactional reset hard-deletes all contributions/messages, assignments, and participants, marks the prior `Game` row `RESET` with `reset_at = NOW()`, and inserts a fresh active `SETUP` game enforced by a PostgreSQL partial unique index (`WHERE status <> 'RESET'`).
  4. **Returning Participant Flow Without Passwords:** Preserves mandatory name-only identity while adding `POST /api/participants/identify` for refresh/re-entry alongside strict duplicate rejection on `POST /api/participants/register`; documents the inherent name-only impersonation limitation clearly.
  5. **Deterministic 3D Ornament Placement:** Golden-angle phyllotaxis spiral mapping `(treeSlotIndex, participantLimit)` guarantees non-overlapping 3D ornament coordinates identical across all browsers for any configured participant count.
  6. **Documentation Directory Unification:** Standardizes phase docs in `docs/phases/PHASE_XX_*.md` alongside `docs/test-cases/PHASE_XX_TEST_CASES.md` per `PROCEDURE.md` Section 11.

---

## 4. Dependencies

- None (Phase 0 is the foundational specification phase).
- **Downstream prerequisite identified for Phase 1 (F1.3):** PostgreSQL database availability (`DATABASE_URL` + `TEST_DATABASE_URL`), as `psql` and `docker` were not present on local `PATH`.

---

## 5. Implementation Details

- Zero application source code was written, strictly honoring Phase 0 rules.
- Produced the complete root specification documentation suite, `.gitignore`, Phase 0 specification record, and Phase 0 verification test-case log.
- Verified cross-document consistency across entities, API contracts, state transitions, security rules, and feature dependencies.

---

## 6. Created Files

- `.gitignore`
- `ARCHITECTURE.md`
- `DATABASE_DESIGN.md`
- `API_SPECIFICATION.md`
- `MASTER_IMPLEMENTATION_PLAN.md`
- `TESTING_STRATEGY.md`
- `DEPLOYMENT_GUIDE.md`
- `DEVELOPMENT_PROGRESS.md`
- `docs/phases/PHASE_00_SPECIFICATION.md`
- `docs/test-cases/PHASE_00_TEST_CASES.md`

---

## 7. Modified Files

- None (`MASTER_BUILD_PROMPT.md` and `PROCEDURE.md` preserved untouched).

---

## 8. Database Changes

- None executed in Phase 0 (schema designed in `DATABASE_DESIGN.md`; migrations begin in Phase 2).

---

## 9. API Changes

- None implemented in Phase 0 (full REST contract specified in `API_SPECIFICATION.md`; health route begins in Phase 1, domain endpoints in Phases 2–9).

---

## 10. Test Cases

Recorded in full in [PHASE_00_TEST_CASES.md](../test-cases/PHASE_00_TEST_CASES.md) (`TC-00-01-001` through `TC-00-01-010`), covering:
- Repository & Git hygiene validation
- Zero application code leakage in Phase 0
- Mandatory root & phase document completeness
- Full requirement traceability coverage
- Database entity, constraint, and non-self-assignment validation
- State machine 7-state coverage & derived reveal validation
- API contract completeness & zero-leak privacy rules
- Name-only security limitation documentation
- Feature-level granularity & dependency ordering across Phases 0–14
- Secret/credential hygiene check across all tracked files

---

## 11. Exact Test Commands

Executed via PowerShell specification verification script in the workspace root:
```powershell
# 1. Verify all mandatory Phase 0 files exist and are non-empty
$requiredFiles = @(
  '.gitignore', 'MASTER_BUILD_PROMPT.md', 'PROCEDURE.md',
  'ARCHITECTURE.md', 'DATABASE_DESIGN.md', 'API_SPECIFICATION.md',
  'MASTER_IMPLEMENTATION_PLAN.md', 'TESTING_STRATEGY.md',
  'DEPLOYMENT_GUIDE.md', 'DEVELOPMENT_PROGRESS.md',
  'docs/phases/PHASE_00_SPECIFICATION.md',
  'docs/test-cases/PHASE_00_TEST_CASES.md'
)
$requiredFiles | ForEach-Object { [PSCustomObject]@{ File = $_; Exists = (Test-Path $_); Bytes = if (Test-Path $_) { (Get-Item $_).Length } else { 0 } } }

# 2. Verify zero application code files exist during Phase 0
Get-ChildItem -Recurse -File -Exclude *.md,.gitignore | Where-Object { $_.FullName -notmatch '\\\.git\\' }

# 3. Verify all 7 GameStatus states, core entities, API endpoints, and security limitation docs are present
# (Cross-reference regex verification across ARCHITECTURE.md, DATABASE_DESIGN.md, API_SPECIFICATION.md)

# 4. Verify Git branch, remote, clean diff vs main, and zero secrets/env files staged
git status; git branch -a; git remote -v
```

---

## 12. Test Results

*(Populated directly from executed audit verification commands in Step 5 — see [PHASE_00_TEST_CASES.md](../test-cases/PHASE_00_TEST_CASES.md) for full tabular evidence.)*
- **Total Phase 0 Audit Cases:** 10
- **Passed:** 10
- **Failed:** 0
- **Blocked:** 0

---

## 13. Known Issues

- None in Phase 0 deliverables.

---

## 14. Known Limitations

1. **No executable application yet:** Phase 0 intentionally produces technical specifications only; application runtime, database, and UI begin in Phase 1 after approval.
2. **Local PostgreSQL not yet provisioned:** `psql` and `docker` were not detected on local `PATH`. Before Phase 1 Feature `F1.3`, a local PostgreSQL instance or managed Neon PostgreSQL development branch must be configured via local `.env`.
3. **Name-only participant identification (intentional product constraint):** Documented explicitly in `ARCHITECTURE.md` Section 9.1 and `API_SPECIFICATION.md` Section 1.3 — provides identification rather than cryptographic authentication.
4. **GitHub remote not yet pushed:** Per mandatory approval rules, `main` and `feature/phase-0-technical-specification` remain local until explicit Project Owner approval is received.

---

## 15. Acceptance Criteria

- [x] Existing workspace and GitHub repository inspected and preserved.
- [x] Complete system architecture documented (`ARCHITECTURE.md`).
- [x] Complete relational database design documented (`DATABASE_DESIGN.md`).
- [x] Complete API contract documented (`API_SPECIFICATION.md`).
- [x] Feature-level implementation plan with dependencies documented (`MASTER_IMPLEMENTATION_PLAN.md`).
- [x] Testing strategy and Phase 0 test cases documented (`TESTING_STRATEGY.md`, `docs/test-cases/PHASE_00_TEST_CASES.md`).
- [x] Deployment blueprint and progress tracker initialized (`DEPLOYMENT_GUIDE.md`, `DEVELOPMENT_PROGRESS.md`).
- [x] No application implementation code written during Phase 0.
- [x] No unresolved major architectural conflicts.
- [x] Explicit Project Owner approval received (Approved on 2026-12-17).

---

## 16. Completion Status

**Completed – Approved**
