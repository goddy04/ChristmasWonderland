# PHASE_14_TEST_CASES.md — Final End-to-End Validation Test Matrix

| Test ID | Scope | Command / Check | Result | Status |
|---|---|---|---|---|
| TC-14-01-001 | Static Quality | `npm run format:check && npm run typecheck && npm run lint` | 0 formatting, TypeScript, or ESLint errors | Pass |
| TC-14-01-002 | Unit, Component & PostgreSQL Integration | `npm run test` | 57/57 test files, 159/159 tests passed | Pass |
| TC-14-01-003 | Production Compilation | `npm run build` | All 20 routes built cleanly (`193 kB` `/` First Load JS) | Pass |
| TC-14-01-004 | Real-Browser Playwright E2E & Responsive QA | `npm run test:e2e` | 3/3 Chromium E2E suites passed (`N=3` full lifecycle, `N=5` limit, `375px`/`768px`/`1440px` + reduced motion) | Pass |
| TC-14-01-005 | Live Cloud Hosting Verification | Live HTTPS probes on `https://christmas-wonderland-seven.vercel.app` | `/`, `/api/health`, `/api/game/status`, `/api/ornaments/designs`, `/admin` auth/logout all verified `200`/`307` on Neon + Vercel | Pass |
