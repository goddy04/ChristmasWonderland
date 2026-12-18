# PHASE_10_TEST_CASES.md — Security & Edge-Case Hardening Test Matrix

| Test ID | Feature | Scenario | Expected Result | Automated Test | Status |
|---|---|---|---|---|---|
| TC-10-01-001 | F10.1 | Security headers builder (`dev` & `production`) | Sets CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and production HSTS | `tests/integration/security-audit.test.ts` | Pass |
| TC-10-01-002 | F10.1 | Sliding-window rate limit on `GET /api/ornaments/[id]/open` & no lockout on `POST /api/admin/login` | Returns `429 RATE_LIMITED` + `Retry-After` on ornament abuse; admin login stays `401` per owner directive | `tests/integration/security-audit.test.ts` | Pass |
| TC-10-02-001 | F10.2 | Zero pre-reveal message/alias/mapping leaks across ALL public and admin GET routes | Zero secret messages, aliases, or Santa IDs present in any response | `tests/integration/security-audit.test.ts` | Pass |
| TC-10-02-002 | F10.2 | Spoofed client clock headers, XSS/SQLi/oversized inputs, unauthenticated admin & CSRF origin | All rejected cleanly (`403 REVEAL_NOT_AVAILABLE`, `400`, `401`, `403 CSRF_REJECTED`) | `tests/integration/security-audit.test.ts` | Pass |
