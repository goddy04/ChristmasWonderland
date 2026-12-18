# PHASE_06_TEST_CASES.md — Shared Christmas Tree Foundation Test Matrix

| Test ID | Feature | Scenario | Expected Result | Automated Test | Status |
|---|---|---|---|---|---|
| TC-06-01-001 | F6.1 | Deterministic golden-spiral branch layout for `N = 3, 5, 12, 25, 50, 100` | Identical outputs across calls; valid height/radius/2D bounds; pairwise 3D separation guaranteed | `tests/unit/slot-layout.test.ts` | Pass |
| TC-06-02-001 | F6.2 | PBR Three.js geometry builder across all 8 luxury catalog designs | Valid non-empty `BufferGeometry` vertices built cleanly for every shape | `tests/unit/ornament-3d-props.test.ts` | Pass |
| TC-06-03-001 | F6.3 | Graceful 2D fallback & interactive ornament picking when WebGL is unavailable | Renders `tree-fallback-2d`, highlights personal openable ornament, invokes `onSelectOrnament` on click | `tests/components/christmas-world.test.tsx` | Pass |
| TC-06-03-002 | F6.3 | `useTreeSync` live convergence and game-reset `gameId` change detection | Updates ornaments from API and invokes `onGameIdChanged(oldId, newId)` cleanly | `tests/components/christmas-world.test.tsx` | Pass |
