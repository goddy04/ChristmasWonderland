# PHASE_08_TEST_CASES.md — Magical Christmas Reveal Test Matrix

| Test ID | Feature | Scenario | Expected Result | Automated Test | Status |
|---|---|---|---|---|---|
| TC-08-01-001 | F8.1 | Missing `X-Participant-Name` header or invalid ornament UUID | `400 MISSING_PARTICIPANT_IDENTITY` and `400 INVALID_ORNAMENT_ID` | `tests/integration/reveal-authorization.test.ts` | Pass |
| TC-08-01-002 | F8.1 | Pre-reveal attempt at `T-1s` by true recipient | Blocked strictly with `403 REVEAL_NOT_AVAILABLE` | `tests/integration/reveal-authorization.test.ts` | Pass |
| TC-08-01-003 | F8.1 | Post-reveal open by intended recipient (including repeat open & lowercase name) | `200 OK` with message & alias; zero Santa real name fields | `tests/integration/reveal-authorization.test.ts` | Pass |
| TC-08-01-004 | F8.1 | Cross-participant open attempt, unknown UUID, or unregistered requester | Uniform `403 ORNAMENT_ACCESS_DENIED` with zero leakage | `tests/integration/reveal-authorization.test.ts` | Pass |
| TC-08-02-001 | F8.2/F8.3 | Personal glowing ornament CTA & modal reveal + locked other-participant ornament | Clicking Clara's shows locked toast; clicking Godwin's opens parchment letter modal cleanly | `tests/components/letter-reveal-modal.test.tsx` | Pass |
