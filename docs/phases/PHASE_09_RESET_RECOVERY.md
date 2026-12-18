# PHASE_09_RESET_RECOVERY.md — Game Reset and Recovery

**Phase:** Phase 9 – Game Reset and Recovery  
**Phase Status:** Completed – Approved (2026-12-18)  
**Feature Included:** `F9.1` (`feature/admin-game-reset`)  
**Completion Status:** Completed – Approved (all tests, static checks, and production build green under standing autonomous authorization)

---

## 1. Phase Objective

Provide an explicit, confirmation-gated, Serializable transactional game reset workflow enabling administrators to safely purge an active Christmas Wonderland event (participants, Secret Santa assignments, letters, and ornaments) and launch a brand-new `SETUP` event while preserving administrator accounts and the luxury ornament catalog and automatically expiring stale participant browser sessions.

---

## 2. Implementation Summary

- `src/services/admin/game-reset-service.ts`: enforces exact `{ confirmReset: true, confirmationPhrase: "RESET CHRISTMAS WONDERLAND" }` (`400 CONFIRMATION_REQUIRED`), locks the active game `FOR UPDATE`, purges contributions/assignments/participants, transitions prior game to `RESET` with `resetAt`, and creates a fresh `SETUP` game preserving `adminTimezone`. Guarantees full atomic rollback (`500 RESET_FAILED`) on mid-transaction failure.
- `src/app/api/admin/game/reset/route.ts`: enforces CSRF origin (`403 CSRF_REJECTED`) + DB-backed admin session cookie (`401 ADMIN_UNAUTHORIZED`).
- `src/components/admin/ResetGameDialog.tsx` mounted in `AdminDashboardClient.tsx`: danger-zone confirmation modal requiring the exact phrase before enabling submission, immediately updating `/admin` state.
- Participant tabs running `WonderlandExperience` (`useTreeSync`) automatically detect the new `gameId`, clear stale `localStorage` sessions, reset UI state, and display a clean new-event notice.
