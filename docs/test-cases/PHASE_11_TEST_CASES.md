# PHASE_11_TEST_CASES.md — Comprehensive QA Test Matrix

| Test ID | Feature | Scenario | Expected Result | Automated Test | Status |
|---|---|---|---|---|---|
| TC-11-01-001 | F11.1 | Full real-browser lifecycle (`N=3`) from admin setup through reveal and confirmation-gated reset | All security headers, duplicate block, `N+1` block, bijection, cross-browser tree sync, pre-reveal `403`, personal reveal modal, and reset pass | `tests/e2e/christmas-wonderland.spec.ts` | Pass |
| TC-11-01-002 | F11.1 | Dynamic configurable participant limit (`N=5`) | 5 register (`201`), 6th rejected (`409`), all 5 receive valid non-self bijective assignments | `tests/e2e/christmas-wonderland.spec.ts` | Pass |
| TC-11-02-001 | F11.2 | Responsive viewports (`375px`, `768px`, `1440px`) + `reducedMotion: "reduce"` on `/` & `/admin/login` | Zero horizontal overflow (`<= 2px`) and zero uncaught page errors | `tests/e2e/christmas-wonderland.spec.ts` | Pass |
