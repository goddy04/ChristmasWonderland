# PHASE_07_TEST_CASES.md — Participant Experience Integration Test Matrix

| Test ID | Feature | Scenario | Expected Result | Automated Test | Status |
|---|---|---|---|---|---|
| TC-07-01-001 | F7.1 | Home page `/` renders unified tree centerpiece alongside registration & utility landmarks | `christmas-world-stage`, `Your Name` input, skip link, and Admin Portal link present | `tests/components/home-page.test.tsx` | Pass |
| TC-07-02-001 | F7.2 | Complete guided flow: Sealed Envelope → Letter Draft → Luxury Ornament → Hang on Tree | Transitions smoothly across all steps, displays hung celebration, and fires `onOrnamentPlaced` | `tests/components/journey-flow.test.tsx` | Pass |
| TC-07-03-001 | F7.3 | Server-calibrated countdown HUD before reveal and transition to `REVEAL_AVAILABLE` | Displays `DD HH MM SS` countdown tiles pre-reveal and `Ornaments Unlocked ✦` badge when live | `tests/components/reveal-countdown-hud.test.tsx` | Pass |
