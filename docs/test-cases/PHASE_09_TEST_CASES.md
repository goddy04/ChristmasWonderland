# PHASE_09_TEST_CASES.md — Game Reset & Recovery Test Matrix

| Test ID | Feature | Scenario | Expected Result | Automated Test | Status |
|---|---|---|---|---|---|
| TC-09-01-001 | F9.1 | Unauthenticated, cross-origin CSRF, and wrong confirmation phrase reset calls | Blocked with `401 ADMIN_UNAUTHORIZED`, `403 CSRF_REJECTED`, `400 CONFIRMATION_REQUIRED` | `tests/integration/admin-game-reset.test.ts` | Pass |
| TC-09-01-002 | F9.1 | Mid-transaction reset error | Full PostgreSQL rollback (`500 RESET_FAILED`); all rows preserved intact | `tests/integration/admin-game-reset.test.ts` | Pass |
| TC-09-01-003 | F9.1 | Confirmed reset purges participant data, creates fresh `SETUP` game, keeps catalog & admin | 0 participants/assignments/contributions; 8 ornament designs & admin preserved; prior names reusable | `tests/integration/admin-game-reset.test.ts` | Pass |
| TC-09-01-004 | F9.1 | `ResetGameDialog` confirmation phrase gate & state refresh | Button stays disabled until exact phrase typed; calls `POST /api/admin/game/reset` and updates dashboard | `tests/components/reset-game-dialog.test.tsx` | Pass |
