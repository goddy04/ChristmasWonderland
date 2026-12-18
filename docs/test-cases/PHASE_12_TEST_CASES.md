# PHASE_12_TEST_CASES.md — Performance & Accessibility Optimization Test Matrix

| Test ID | Feature | Scenario | Expected Result | Automated Test | Status |
|---|---|---|---|---|---|
| TC-12-01-001 | F12.1 | Shared GPU `BufferGeometry` caching across ornaments of identical shape | Identical `BufferGeometry` object references returned; distinct shapes remain distinct | `tests/integration/performance-and-indexes.test.ts` | Pass |
| TC-12-02-001 | F12.2 | Live PostgreSQL `pg_indexes` verification of all 10 performance & invariant indexes | All 10 indexes present in `public` schema | `tests/integration/performance-and-indexes.test.ts` | Pass |
