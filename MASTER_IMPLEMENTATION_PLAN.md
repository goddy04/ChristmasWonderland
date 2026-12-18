# MASTER_IMPLEMENTATION_PLAN.md — Christmas Wonderland

**Project:** Christmas Wonderland  
**Methodology:** Phased + Feature-Level Incremental Delivery with Mandatory Developer Testing, Project Owner Verification, and Explicit Approval Gates (`PROCEDURE.md`)  
**Repository:** `https://github.com/goddy04/ChristmasWonderland`  
**Document Status:** Phase 0 Technical Specification (`Completed – Approved` on 2026-12-17)

---

## 1. Governance & Branching Workflow

Every feature follows the mandatory lifecycle defined in `PROCEDURE.md` and the GitHub workflow rules:
1. Work on **one independently testable feature at a time** on a dedicated `feature/<descriptive-name>` branch cut from `main`.
2. Implement all required layers (frontend + backend + database where applicable; never mock backend persistence).
3. Run developer automated tests, manual verification, and regression tests.
4. Update `DEVELOPMENT_PROGRESS.md`, the active phase document (`docs/phases/PHASE_XX_*.md`), and test case log (`docs/test-cases/PHASE_XX_TEST_CASES.md`).
5. Commit cleanly on the feature branch (after checking `git status` and ensuring no secrets are staged).
6. Present the **Feature Implementation Report** with exact Project Owner testing steps and a running application URL, then **STOP**.
7. **Push the feature branch to GitHub and merge into `main` ONLY after explicit Project Owner approval.**
8. After all features in a phase are individually approved, execute phase-level integration testing, present the **Phase Completion Report**, and wait for **explicit Phase Approval** before starting the next phase.

### Status Vocabulary (`PROCEDURE.md` Section 4 Step 9)
`Pending` · `In Progress` · `Implemented – Awaiting Developer Testing` · `Implemented – Awaiting Owner Testing` · `Changes Requested` · `Retesting` · `Completed – Approved` · `Blocked`

---

## 2. Phase-Level Roadmap Overview

| Phase | Name | Primary Deliverable | Depends On | Phase Status |
|---|---|---|---|---|
| **Phase 0** | Requirements Consolidation & Technical Specification | Complete architecture, DB, API, test, deployment & roadmap specs | None | Completed – Approved |
| **Phase 1** | Project Foundation | Next.js + TS + Tailwind + ESLint + Prisma + PostgreSQL health + festive shell | Phase 0 | Completed – Approved |
| **Phase 2** | Database & Backend Foundation | Full Prisma schema, SQL constraints/migrations, seed, services, error & game-state engine | Phase 1 | Completed – Approved |
| **Phase 3** | Administrator Authentication & Configuration | Argon2id login/logout, HttpOnly sessions, participant count & reveal time config, progress view | Phase 2 | Completed – Approved |
| **Phase 4** | Participant Registration & Secret Santa Engine | Unique registration, dynamic limit, auto-close, atomic derangement, private retrieval, concurrency | Phase 3 | Completed – Approved |
| **Phase 5** | Christmas Message & Ornament Workflows | Guided letter editor, alias, preview, pre-reveal edits, luxury ornament catalogue & selection | Phase 4 | In Progress |
| **Phase 6** | Shared Christmas Tree Foundation | Realistic 3D R3F tree, lighting, snow, PBR ornaments, deterministic slots, labels, sync, WebGL fallback | Phase 5 | Pending |
| **Phase 7** | Participant Experience Integration | Unified tree-centered journey from welcome to countdown with refresh & error recovery | Phase 6 | Pending |
| **Phase 8** | Magical Christmas Reveal | Server-clock reveal gate, highlighted own ornament, opening animation, letter reveal, anti-tamper auth | Phase 7 | Pending |
| **Phase 9** | Game Reset & Recovery | Confirmed transactional reset purging all private game data and restoring clean SETUP state | Phase 8 | Pending |
| **Phase 10** | Security & Edge-Case Hardening | Full API/privacy/auth audit, rate limiting, CSRF/XSS/CSP headers, malicious input & leak tests | Phase 9 | Pending |
| **Phase 11** | Comprehensive Quality Assurance | Full Vitest + Playwright E2E, multi-group-size, concurrency, cross-browser, mobile & reduced-motion QA | Phase 10 | Pending |
| **Phase 12** | Performance & Responsive Optimization | 3D instancing/LOD, mobile FPS tuning, lazy loading, query profiling, WCAG a11y audit | Phase 11 | Pending |
| **Phase 13** | Deployment & Production Configuration | Managed PostgreSQL, env secrets, production build, migrations, HTTPS, logging, backup & recovery | Phase 12 | Pending |
| **Phase 14** | Final End-to-End Validation & Delivery | Complete fresh-game walkthrough on production build, final checklist, test report & handover | Phase 13 | Pending |

---

## 3. Feature-Level Breakdown & Dependencies

### Phase 0 – Requirements Consolidation and Technical Specification
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F0.1** | Repository Inspection & Complete Technical Specification | `feature/phase-0-technical-specification` | None | Repo inspected; `ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, `MASTER_IMPLEMENTATION_PLAN.md`, `TESTING_STRATEGY.md`, `DEPLOYMENT_GUIDE.md`, `DEVELOPMENT_PROGRESS.md`, `docs/phases/PHASE_00_SPECIFICATION.md`, `docs/test-cases/PHASE_00_TEST_CASES.md`, and `.gitignore` authored and audited against all requirements. |

---

### Phase 1 – Project Foundation
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F1.1** | Next.js + TypeScript + Tailwind + Linting Bootstrap | `feature/project-bootstrap` | Phase 0 Approved | Next.js App Router + React + strict TS + Tailwind + ESLint + Prettier + Vitest configured; `npm run typecheck`, `npm run lint`, `npm run build` pass; luxury Christmas color/font design tokens applied. |
| **F1.2** | Environment Configuration, Structured Error Handling & Logging | `feature/env-errors-logging` | F1.1 | Zod-validated `env.ts`, `.env.example` (no secrets), typed `AppError` hierarchy, API response envelope helper, redacting structured logger, and injectable UTC `Clock`. |
| **F1.3** | Prisma + PostgreSQL Connectivity & Health Endpoint | `feature/database-connection-health` | F1.2 | Prisma configured for PostgreSQL; `GET /api/health` verifies live DB query; returns 200 healthy or sanitized 503 on DB error; tested against real PostgreSQL. |
| **F1.4** | Core Festive Layouts & Shared UI Foundation | `feature/festive-layout-foundation` | F1.3 | Responsive root layout, Christmas typography (`next/font/google`), reusable `LoadingState`, `ErrorState`, `ConfirmationDialog`, and initial `/` + `/admin/login` shell routes render cleanly across desktop & mobile with zero console errors. |

---

### Phase 2 – Database and Backend Foundation
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F2.1** | Complete Prisma Schema, SQL Constraints & Migrations | `feature/database-schema-migrations` | Phase 1 Approved | All 7 tables (`games`, `participants`, `assignments`, `contributions`, `ornament_designs`, `administrators`, `admin_sessions`), CHECK constraints, composite FKs, and partial unique indexes migrated cleanly to PostgreSQL. |
| **F2.2** | Idempotent Database Seed (Ornament Catalogue, Initial Game & Admin Bootstrap) | `feature/database-seed` | F2.1 | `prisma/seed.ts` upserts 8 luxury ornament designs, guarantees initial `SETUP` game, and seeds admin from env vars (never hardcoded); running seed twice is idempotent. |
| **F2.3** | Core Game State Machine & Public Game Status Service/API | `feature/game-state-engine` | F2.2 | State transition guard, server-UTC derived `effectiveStatus` (`REVEAL_AVAILABLE` auto-evaluation), transactional lock helpers, and live `GET /api/game/status` (zero private field exposure). |

---

### Phase 3 – Administrator Authentication and Configuration
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F3.1** | Administrator Argon2id Login, DB Sessions & Auth Guard | `feature/admin-login-sessions` | Phase 2 Approved | `POST /api/admin/login`, `POST /api/admin/logout`, `/admin/login` UI, Argon2id password verification, HttpOnly SameSite session cookies, CSRF Origin check, login rate limiting, and middleware/route guard blocking unauthenticated `/admin` and `/api/admin/**` access. |
| **F3.2** | Game Configuration (Dynamic Participant Count & Reveal Time) | `feature/admin-game-configuration` | F3.1 | `POST /api/admin/game/configure` + `GameConfiguration` UI validating participant count (`3..100`, never hardcoded) and UTC reveal timestamp with timezone conversion; transitions `SETUP → REGISTRATION_OPEN`. |
| **F3.3** | Administrator Game Progress Dashboard & Shareable Link | `feature/admin-game-status` | F3.2 | `GET /api/admin/game` + `GameStatus` UI displaying live registration count, assignment status, contribution completion count, reveal countdown, and one-click shareable participant link without exposing private messages or assignments. |

---

### Phase 4 – Participant Registration and Secret Santa Engine
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F4.1** | Participant Name Registration (UI + API + Persistence) | `feature/participant-registration` | Phase 3 Approved | `POST /api/participants/register` + `NameRegistration` UI registers valid participant names in PostgreSQL, persists across refresh, and updates count on public game status. |
| **F4.2** | Case-Insensitive & Whitespace-Normalized Duplicate Name Validation | `feature/duplicate-name-validation` | F4.1 | `Godwin`, `godwin`, `  GODWIN  ` collide and return clear `409 DUPLICATE_PARTICIPANT_NAME` feedback both in service logic and PostgreSQL unique constraint. |
| **F4.3** | Configurable Participant Limit Enforcement & Returning Participant Identify | `feature/participant-limit-identify` | F4.2 | Registration dynamically respects any configured `participantLimit` (tested with 3, 5, 12); `POST /api/participants/identify` enables returning participants to resume without creating duplicates. |
| **F4.4** | Automatic Registration Closure at Configured Count | `feature/automatic-registration-closure` | F4.3 | Reaching `participantLimit` automatically locks registration; any `(N+1)`-th registration returns `409 REGISTRATION_CLOSED` and UI switches seamlessly to post-registration flow. |
| **F4.5** | Random Secret Santa Derangement Engine | `feature/secret-santa-derangement` | F4.4 | CSPRNG Fisher-Yates derangement algorithm generates uniform random assignments across arbitrary `N` when registration closes. |
| **F4.6** | Non-Self & One-to-One Bijection Assignment Validation | `feature/assignment-invariant-validation` | F4.5 | Both service validator and DB constraints (`CHECK santa <> child`, unique Santa, unique Child) guarantee zero self-assignments and exact 1-to-1 bijection across stress/property tests. |
| **F4.7** | Private Christmas Child Assignment Retrieval & Reveal Screen | `feature/private-assignment-retrieval` | F4.6 | `GET /api/participants/assignment` + festive `AssignmentReveal` screen displays ONLY the requester's assigned Christmas child; complete mapping never leaves server. |
| **F4.8** | Atomic Assignment Persistence & Concurrent Final-Slot Registration Handling | `feature/registration-concurrency` | F4.7 | `SELECT ... FOR UPDATE` transaction prevents race conditions under simultaneous final registrations: never exceeds `N`, never generates duplicate/partial assignment sets. |

---

### Phase 5 – Christmas Message and Ornament Workflows
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F5.1** | Guided Christmas Letter Editor, Writing Prompts & Live Preview | `feature/christmas-message-editor` | Phase 4 Approved | Handwritten-letter aesthetic `MessageEditor` + `MessagePreview`, optional interactive prompts, alias input, and draft persistence via `POST /api/contributions` + `GET /api/contributions/me`. |
| **F5.2** | Pre-Reveal Message Editing & Ownership/Timing Restrictions | `feature/message-editing-restrictions` | F5.1 | `PATCH /api/contributions` allows participants to edit their own note/alias before `revealAt`, blocks cross-participant edits, and rejects edits once `serverNow >= revealAt`. |
| **F5.3** | Luxury Ornament Catalogue & Selection Persistence | `feature/ornament-catalogue-selection` | F5.2 | `GET /api/ornaments/designs` + `OrnamentSelector` with 8 distinct luxury ornaments, duplicate design reuse allowed, recipient name association (never author's name), and deterministic `treeSlotIndex` assignment on submission. |
| **F5.4** | Contribution Completion & Privacy-Safe Public Ornament Metadata API | `feature/public-tree-ornaments-api` | F5.3 | `GET /api/tree/ornaments` returns ONLY submitted ornaments with recipient names & design metadata (zero messages/aliases/Santas); game transitions `ASSIGNMENTS_GENERATED → CONTRIBUTIONS_IN_PROGRESS → READY_FOR_REVEAL`. |

---

### Phase 6 – Shared Christmas Tree Foundation
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F6.1** | 3D Christmas Scene, Realistic Tree, Cinematic Lighting & Falling Snow | `feature/3d-christmas-tree-scene` | Phase 5 Approved | R3F `ChristmasWorld`, multi-tier pine `ChristmasTree` with star topper, glowing `TreeLights`, `FallingSnow`, smooth orbit/camera choreography, loading shimmer, and reduced-motion support. |
| **F6.2** | Realistic 3D PBR Ornament Models, Dynamic Placement & Recipient Labels | `feature/3d-ornaments-placement` | F6.1 | All 8 luxury PBR glass/crystal/filigree/pearl ornaments render on deterministic golden-spiral branch slots with legible recipient nameplates and interactive hover/tap picking. |
| **F6.3** | Cross-Browser Shared Tree Synchronization & WebGL Fallback | `feature/shared-tree-sync-fallback` | F6.2 | Visibility-aware 4s polling (`useTreeSync`) keeps all browsers converged on identical tree ornaments; graceful 2D luxury illustrated fallback renders and remains interactive when WebGL is unavailable. |

---

### Phase 7 – Participant Experience Integration
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F7.1** | Unified Tree-Centered Welcome, Registration & Waiting Flow | `feature/integrated-welcome-waiting` | Phase 6 Approved | Persistent 3D tree anchors welcome screen, registration overlay, and waiting-for-participants progress overlay with seamless refresh recovery and zero placeholder screens. |
| **F7.2** | Integrated Assignment Reveal → Letter Writing → Ornament Placement Journey | `feature/integrated-contribution-journey` | F7.1 | Smooth animated choreography from discovering Christmas child → writing letter → picking ornament → watching the new ornament appear live on the shared 3D tree. |
| **F7.3** | Post-Contribution Waiting Experience, Server-Synced Reveal Countdown & Error Recovery | `feature/reveal-countdown-recovery` | F7.2 | Server-time-calibrated live countdown overlay over the shared tree, pre-reveal locked ornament tooltips, offline/network error banners with retry, and complete refresh resilience at every stage. |

---

### Phase 8 – Magical Christmas Reveal
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F8.1** | Server-Side Reveal Timing Gate & Recipient Authorization API | `feature/reveal-authorization-api` | Phase 7 Approved | `GET /api/ornaments/:id/open` enforces server UTC `revealAt` and `childParticipantId === requester.id`; immune to client clock manipulation; generic 403 for other participants' ornaments; supports repeat reads. |
| **F8.2** | Automatic Reveal Detection & Highlighted Personal Ornament Interaction | `feature/reveal-ornament-highlight` | F8.1 | App automatically transitions to `REVEAL_AVAILABLE` at server reveal instant; requester's own ornament glows with a golden aura + accessible keyboard action while other ornaments stay visibly locked. |
| **F8.3** | Magical Ornament Opening Animation & Christmas Letter Reveal Experience | `feature/magical-letter-reveal` | F8.2 | Clicking own ornament triggers 3D opening animation, warm golden light/particle bloom (reduced-motion safe), and unveils the luxury parchment Christmas Letter showing message & Secret Santa alias. |

---

### Phase 9 – Game Reset and Recovery
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F9.1** | Confirmation-Gated Transactional Game Reset (API + Admin UI) | `feature/admin-game-reset` | Phase 8 Approved | `ResetGameDialog` requiring explicit confirmation phrase + `POST /api/admin/game/reset` Serializable transaction purging all contributions/messages, assignments, and participants, marking old game `RESET`, creating fresh `SETUP` game, and invalidating stale client `localStorage` state on next poll. |

---

### Phase 10 – Security and Edge-Case Hardening
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F10.1** | Rate Limiting, Security Headers & CSRF/XSS Hardening | `feature/security-headers-ratelimit` | Phase 9 Approved | Sliding-window rate limiting on login/register/identify/open; CSP, HSTS, X-Frame-Options, nosniff headers; strict Origin CSRF enforcement; input/output sanitization verified. |
| **F10.2** | Full Privacy, Authorization & Edge-Case Security Audit Suite | `feature/security-audit-suite` | F10.1 | Automated security test suite verifying zero pre-reveal message leaks (API + HTML), blocked cross-participant access, blocked unauthenticated admin calls, brute-force lockout, and malicious payload rejection. |

---

### Phase 11 – Comprehensive Quality Assurance
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F11.1** | Multi-Scenario Playwright End-to-End & Concurrency Test Suite | `feature/e2e-concurrency-qa` | Phase 10 Approved | Full Playwright E2E covering admin setup → configurable N participants (tested with N=3 and N=5) → N+1 rejection → contributions → cross-browser sync → pre-reveal privacy → controlled reveal → reset → fresh game; concurrency & reduced-motion suites green. |
| **F11.2** | Cross-Browser & Responsive Viewport QA Defect Resolution | `feature/responsive-browser-qa` | F11.1 | Verified across desktop, laptop, tablet, and mobile viewports (375px–1440px), zero horizontal overflow, zero console errors, all critical/high defects fixed. |

---

### Phase 12 – Performance and Responsive Optimization
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F12.1** | 3D Rendering, Asset & Mobile Performance Optimization | `feature/3d-mobile-performance` | Phase 11 Approved | Lazy-loaded 3D chunk, instanced meshes, mobile DPR & particle budgets, smooth rendering targets (~60 FPS desktop, ≥30 FPS mobile), and verified graceful degradation. |
| **F12.2** | Network, Database Query & WCAG Accessibility Optimization | `feature/network-db-a11y-opt` | F12.1 | Verified DB query plans using indexes, zero redundant polling on inactive tabs, keyboard/screen-reader accessibility audit passed. |

---

### Phase 13 – Deployment and Production Configuration
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F13.1** | Production Build, Managed PostgreSQL Migration & Environment Hardening | `feature/production-deployment-config` | Phase 12 Approved | Verified `next build` + `prisma migrate deploy`, production env schema & `.env.example`, admin bootstrap CLI documented & verified, HTTPS/logging/backup runbook finalized in `DEPLOYMENT_GUIDE.md`. |

---

### Phase 14 – Final End-to-End Validation and Delivery
| Feature ID | Feature Name | Branch | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| **F14.1** | Final Production-Mode End-to-End Walkthrough & Delivery Sign-Off | `feature/final-delivery-validation` | Phase 13 Approved | Complete live fresh-game validation (setup → registration → assignments → messages → ornaments → sync → privacy → reveal → reset), Section 23 Final Delivery Checklist 100% checked, final test report & known limitations delivered. |
