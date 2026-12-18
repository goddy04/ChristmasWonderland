# PHASE_13_TEST_CASES.md — Production Deployment & Configuration Test Matrix

| Test ID | Feature | Scenario | Expected Result | Verification | Status |
|---|---|---|---|---|---|
| TC-13-01-001 | F13.1 | Prisma schema migration & idempotent seed on Neon production (`wandering-dream-04141191`) | All 7 tables, constraints, 8 luxury ornament designs, and initial `SETUP` game deployed cleanly | `npx prisma migrate deploy && npx prisma db seed` | Pass |
| TC-13-01-002 | F13.1 | Live HTTPS health, public landing, ornament catalog & security headers on Vercel | `200 OK`, `database: "connected"`, 8 designs, CSP/HSTS/X-Frame-Options present | Live probes against `https://christmas-wonderland-seven.vercel.app` | Pass |
| TC-13-01-003 | F13.1 | Live HTTPS admin auth, protected dashboard redirect, and CSRF logout | Unauth `/admin` → `307`; login/dashboard/logout all `200 OK` | Live HTTPS auth smoke probe | Pass |
