# ARCHITECTURE.md — Christmas Wonderland

**Project:** Christmas Wonderland  
**Document Status:** Phase 0 Technical Specification (Draft – Awaiting Approval)  
**Architecture Style:** Modular Monolithic Full-Stack Web Application  
**Primary Authoritative Requirements:** `MASTER_BUILD_PROMPT.md` & `PROCEDURE.md`

---

## 1. System Overview & Architectural Philosophy

**Christmas Wonderland** is a full-stack, interactive 3D Secret Santa web application designed around a single shared, visually atmospheric 3D Christmas tree. Rather than presenting participants with a generic dashboard or CRUD form, every participant interaction orbits the shared Christmas tree through cohesive festive overlays, guided letter-writing flows, physically convincing 3D glass ornaments, and a server-gated magical reveal.

### Core Architectural Priorities (in strict order)
1. **Correctness of business logic** — mathematically guaranteed Secret Santa derangements, dynamic participant counts, atomic state transitions, and zero hardcoded limits.
2. **Privacy and security** — strict server-side authorization for assignments, private messages, reveal timing, and administrator operations.
3. **Reliability and data consistency** — PostgreSQL ACID transactions, row-level locking (`SELECT ... FOR UPDATE`), database-level constraints, and graceful refresh recovery.
4. **Exceptional Christmas experience** — realistic 3D Christmas Wonderland rendered via Three.js / React Three Fiber with luxury emerald, crimson, and warm gold aesthetics, mobile responsiveness, and reduced-motion accessibility.
5. **Maintainable architecture** — clean 5-layer separation with TypeScript end-to-end and zero business logic trapped inside React UI components.
6. **Performance and responsiveness** — lazy-loaded 3D assets, instanced rendering for lights and snow, intelligent visibility-aware polling, and graceful WebGL fallback.
7. **Production readiness** — reproducible migrations, strict environment-variable secret handling, structured logging, and verified deployment procedures.

---

## 2. Repository & Environment Baseline (Phase 0 Inspection)

Prior to authoring this specification, the local workspace (`d:\Judah\Projects\Christmas`) and remote repository (`https://github.com/goddy04/ChristmasWonderland`) were inspected:

| Check | Observation |
|---|---|
| Workspace files | `MASTER_BUILD_PROMPT.md` (2,256 lines), `PROCEDURE.md` (874 lines) — greenfield project with no pre-existing application source code |
| Remote GitHub repo | `https://github.com/goddy04/ChristmasWonderland.git` — accessible, currently empty (0 refs, 0 commits) |
| Local Git setup | Git `2.49.0.windows.1` initialized locally on `main` preserving initial spec docs; Phase 0 work isolated on branch `feature/phase-0-technical-specification` |
| Local Runtime | Node.js `v22.14.0`, npm `10.9.2` |
| Missing Local Services | `pnpm`, `psql`, and `docker` are not present on `PATH`. Phase 1/2 requires either a local PostgreSQL installation or a managed PostgreSQL instance (e.g., Neon PostgreSQL). `npm` is selected as the project package manager for native host compatibility. |

### Documentation Directory Standardization
`MASTER_BUILD_PROMPT.md` Section 17 lists phase docs under `docs/PHASE_XX_*.md`, whereas `PROCEDURE.md` Section 11 organizes them into `docs/phases/PHASE_XX_*.md` alongside `docs/test-cases/PHASE_XX_TEST_CASES.md`. To keep phase specifications and test cases cleanly separated without duplication, this project standardizes on the `PROCEDURE.md` layout:
- `docs/phases/PHASE_XX_*.md`
- `docs/test-cases/PHASE_XX_TEST_CASES.md`

---

## 3. Technology Stack & Engineering Decisions

| Layer | Technology Choice | Rationale | Alternatives Considered |
|---|---|---|---|
| **Framework** | Next.js (App Router) + React + TypeScript | Unified full-stack TypeScript codebase, integrated Route Handlers, SSR/CSR flexibility, first-class Vercel deployment, zero separate backend service overhead. | Separate Express/Fastify + Vite SPA (rejected: extra deployment & CORS complexity for a small-group monolith). |
| **Package Manager** | npm (`10.9.2` on Node `22.14.0`) | Installed natively on development machine; reproducible `package-lock.json`. | pnpm / yarn (not installed locally). |
| **Styling & Motion** | Tailwind CSS + Framer Motion (`framer-motion`) | Rapid luxury Christmas theme token system (deep emerald, crimson, warm gold, parchment), responsive utilities, accessible `useReducedMotion` transitions. | Raw CSS Modules / Styled Components (slower responsive iteration). |
| **3D Engine** | Three.js + React Three Fiber (`@react-three/fiber`) + Drei (`@react-three/drei`) | Declarative 3D scene graph inside React, PBR glass/metallic ornament materials, instanced fairy lights & snowfall, built-in raycasting for ornament picking, mobile DPR scaling. | Babylon.js (heavier bundle), static 2D canvas (violates 3D specification). |
| **Client State** | Zustand (single store with isolated slices) | Lightweight, minimal re-renders for 3D scene interactions, avoids overlapping state libraries. Server responses remain authoritative. | Redux Toolkit (overkill), React Context only (excessive 3D tree re-renders). |
| **Validation** | Zod | Shared runtime validation & static TypeScript inference across API route boundaries, service inputs, and forms. | Yup / Joi (weaker TS inference). |
| **Database & ORM** | PostgreSQL + Prisma ORM | ACID transactions, `SELECT ... FOR UPDATE` row locks, partial unique indexes, CHECK constraints, type-safe queries, reproducible SQL migrations. | MongoDB / SQLite (weaker concurrency/relational guarantees for atomic derangements). |
| **Admin Auth** | Argon2id (`argon2`) + DB-backed opaque HttpOnly session cookies | Industry-standard memory-hard password hashing; DB-backed `AdminSession` enables immediate server-side revocation on logout and expiration enforcement. | JWT-only cookies (cannot revoke immediately on logout without denylist); bcrypt (weaker GPU resistance than Argon2id). |
| **Synchronization** | Visibility-aware lightweight HTTP polling (every 4s) + action-triggered revalidation | Matches small-group scale without WebSocket infrastructure complexity; pauses when tab is hidden (`document.visibilityState`) and immediately refreshes on focus. Wrapped behind a `TreeSyncClient` abstraction for future SSE/WS extensibility. | WebSockets / Pusher (unnecessary infrastructure & stateful serverless complications). |
| **Testing** | Vitest + React Testing Library + Playwright | Fast TypeScript unit/integration/API/concurrency tests in Vitest; real browser, multi-session, mobile viewport, and reduced-motion E2E tests in Playwright. | Jest + Cypress (slower TS setup, heavier runner). |

---

## 4. Modular Monolith 5-Layer Architecture

Strict unidirectional dependency boundaries prevent business rules from leaking into UI components or raw SQL into route handlers:

```mermaid
flowchart TD
    P["1. Presentation Layer\n(Next.js Pages, Participant UI, Admin UI, 3D R3F Scene, Zustand Store)"]
    A["2. API Layer\n(Next.js Route Handlers: Validation, AuthN/AuthZ, Rate Limiting, Error Formatting)"]
    B["3. Business Logic Layer\n(Pure Services: Registration, Derangement Engine, Contributions, Ornaments, Reveal, Admin, Game State)"]
    D["4. Data Access Layer\n(Prisma Client, Repositories, Transactions, Row Locks, DB Constraints)"]
    I["5. Infrastructure Layer\n(Env Config, Structured Logger, Clock Service, Security/Crypto, Health, Static Assets)"]
    DB[("PostgreSQL Database")]

    P --> A
    A --> B
    B --> D
    D --> DB
    A -.-> I
    B -.-> I
    D -.-> I
```

### Layer Responsibilities

1. **Presentation Layer (`src/app/**`, `src/components/**`, `src/hooks/**`, `src/store/**`)**
   - Renders the persistent 3D Christmas Wonderland backdrop and stage-appropriate overlays.
   - Manages local UI transitions, draft letter previews, camera focus targets, and responsive layouts.
   - Contains **no authoritative business rules** (never computes assignments, never gates reveal solely on client clocks, never trusts hidden UI controls for security).
2. **API Layer (`src/app/api/**`)**
   - Parses and validates all HTTP headers, query parameters, and JSON bodies using Zod schemas.
   - Enforces administrator session cookies, CSRF origin verification, and rate limiting.
   - Delegates work strictly to Business Logic services and maps domain errors to sanitized HTTP responses (no stack traces or SQL leaks).
3. **Business Logic Layer (`src/services/**`)**
   - `game/`: Active game lookup, state machine transition validator, derived `effectiveStatus` calculator, configuration rules, atomic transactional reset.
   - `participants/`: Name trimming/Unicode normalization, case-insensitive uniqueness check, atomic registration + threshold trigger, returning participant lookup.
   - `assignments/`: Cryptographically seeded Fisher-Yates derangement generator (`crypto.randomInt`), non-self & bijection validator, atomic persistence, single-participant private retrieval.
   - `contributions/`: Guided prompt provider, draft & submission lifecycle, pre-reveal edit enforcement, recipient-safe projection, deterministic 3D tree slot allocator.
   - `ornaments/`: Active catalogue retrieval, public tree ornament projection (strips private fields unconditionally).
   - `reveal/`: Server-clock reveal gate (`serverNow >= revealAt`), strict recipient authorization (`childParticipantId === requester.id`), note delivery.
   - `admin/`: Argon2id credential verification, session lifecycle, aggregate progress computation (excludes private message bodies and assignment pairings).
4. **Data Access Layer (`prisma/`, `src/lib/db/`)**
   - Prisma client singleton, transaction wrappers with retry-on-serialization-conflict helpers, and raw row-locking helpers (`SELECT id FROM games WHERE id = $1 FOR UPDATE`).
5. **Infrastructure Layer (`src/lib/config/`, `src/lib/security/`, `src/lib/logging/`, `src/lib/errors/`)**
   - Zod-validated environment configuration (`env.ts`) failing fast at startup on missing required variables.
   - Structured JSON logger redacting cookies, passwords, session tokens, and private participant message contents.
   - `Clock` abstraction (`now(): Date`) defaulting to system UTC clock and injectable in automated tests for deterministic reveal-time verification.
   - Standardized `AppError` hierarchy (`ValidationError`, `ConflictError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `RateLimitError`).

---

## 5. Application State Machine

### 5.1 Persisted vs. Effective Game States

All 7 states required by `MASTER_BUILD_PROMPT.md` Section 7 are explicitly modeled:

| State | Persisted in DB? | Description |
|---|---|---|
| `SETUP` | Yes | Initial or freshly reset active game awaiting administrator configuration (`participant_limit` and `reveal_at`). |
| `REGISTRATION_OPEN` | Yes | Game is configured; participants can register unique names until `registeredCount === participant_limit`. |
| `ASSIGNMENTS_GENERATED` | Yes | Entered atomically when the final (`N`-th) participant registers and derangement assignments are committed. Registration is permanently locked. |
| `CONTRIBUTIONS_IN_PROGRESS` | Yes | At least one participant has created or submitted a contribution, while fewer than `N` contributions are completed. |
| `READY_FOR_REVEAL` | Yes | All `N` participants have submitted complete contributions (message + alias + ornament) and are waiting for `reveal_at`. |
| `REVEAL_AVAILABLE` | **Derived (and optionally materialized)** | **Effective state** whenever `persistedStatus ∈ {ASSIGNMENTS_GENERATED, CONTRIBUTIONS_IN_PROGRESS, READY_FOR_REVEAL}` AND `serverUtcNow >= game.revealAt`. Guarantees reveal activates automatically at the exact server UTC instant without manual admin intervention. |
| `RESET` | Yes (terminal historical state) | Assigned to the invalidated game record during an atomic admin reset (after hard-deleting all its participants, assignments, and contributions), paired with inserting a new active `SETUP` game. |

### 5.2 State Transition Diagram

```mermaid
stateDiagram-v2
    [*] --> SETUP : Initial bootstrap / Post-reset
    SETUP --> REGISTRATION_OPEN : Admin configures participant_limit & reveal_at
    REGISTRATION_OPEN --> ASSIGNMENTS_GENERATED : N-th unique participant registers (atomic derangement)
    ASSIGNMENTS_GENERATED --> CONTRIBUTIONS_IN_PROGRESS : First contribution saved/submitted
    ASSIGNMENTS_GENERATED --> READY_FOR_REVEAL : All N contributions submitted (edge: single batch)
    CONTRIBUTIONS_IN_PROGRESS --> READY_FOR_REVEAL : N-th contribution submitted
    ASSIGNMENTS_GENERATED --> REVEAL_AVAILABLE : serverUtcNow >= reveal_at (derived)
    CONTRIBUTIONS_IN_PROGRESS --> REVEAL_AVAILABLE : serverUtcNow >= reveal_at (derived)
    READY_FOR_REVEAL --> REVEAL_AVAILABLE : serverUtcNow >= reveal_at (derived)

    SETUP --> RESET : Admin confirmed reset
    REGISTRATION_OPEN --> RESET : Admin confirmed reset
    ASSIGNMENTS_GENERATED --> RESET : Admin confirmed reset
    CONTRIBUTIONS_IN_PROGRESS --> RESET : Admin confirmed reset
    READY_FOR_REVEAL --> RESET : Admin confirmed reset
    REVEAL_AVAILABLE --> RESET : Admin confirmed reset
    RESET --> SETUP : New active game created in same transaction
```

### 5.3 Operation Permission Matrix by Effective State

| Operation | `SETUP` | `REGISTRATION_OPEN` | `ASSIGNMENTS_GENERATED` | `CONTRIBUTIONS_IN_PROGRESS` | `READY_FOR_REVEAL` | `REVEAL_AVAILABLE` |
|---|---|---|---|---|---|---|
| Admin configure limit | Allowed | Allowed (`>= registeredCount`) | Blocked (immutable) | Blocked | Blocked | Blocked |
| Admin configure reveal time | Allowed | Allowed | Allowed | Allowed | Allowed | Allowed (if extending/re-testing before reset) |
| Admin reset (with confirmation) | Allowed | Allowed | Allowed | Allowed | Allowed | Allowed |
| Participant register | Blocked | Allowed | Blocked | Blocked | Blocked | Blocked |
| Participant identify (returning) | Blocked | Allowed | Allowed | Allowed | Allowed | Allowed |
| Retrieve own assignment | Blocked | Blocked | Allowed | Allowed | Allowed | Allowed |
| Create / edit own contribution | Blocked | Blocked | Allowed | Allowed | Allowed | Blocked (locked at reveal) |
| View public shared tree | Empty tree | Tree + waiting count | Tree | Tree + ornaments | Tree + all ornaments | Tree + own ornament highlighted |
| Open own ornament note | Blocked | Blocked | Blocked | Blocked | Blocked | **Allowed (recipient only)** |

### 5.4 Configurable Participant Count Policy
- **Minimum participant count:** `3` (operational default). Rationale: `N = 1` has 0 valid derangements; `N = 2` has only 1 derangement (`A→B, B→A`), completely eliminating Secret Santa secrecy because each person knows immediately who their Santa is. With `N ≥ 3`, genuine secrecy is preserved. *(Highlighted for Project Owner confirmation during Phase 0 approval; algorithm supports `N ≥ 2` without structural change if `2` is ever requested for testing.)*
- **Maximum participant count:** `100` (documented operational limit). Keeps 3D tree ornament spacing legible and mobile WebGL frame rates smooth while avoiding hardcoded small-group assumptions.

---

## 6. Secret Santa Derangement Engine

### Algorithm Design
1. Execute inside a PostgreSQL transaction after acquiring `SELECT ... FOR UPDATE` on the active `Game` row (serializing concurrent final-slot registrations).
2. Confirm `registeredParticipants.length === game.participantLimit` and `existingAssignmentsCount === 0`.
3. Generate a uniform random derangement over participant IDs `[p_0, ..., p_{n-1}]` using **Sattolo's / Fisher-Yates shuffle with rejection** backed by Node.js CSPRNG (`crypto.randomInt`):
   - Copy `recipients = [...participants]`.
   - Perform Fisher-Yates shuffle using `crypto.randomInt(0, i + 1)`.
   - Verify `recipients[i].id !== participants[i].id` for all `i`.
   - Probability a random permutation is a derangement converges to `1 / e ≈ 36.79%`, so expected attempts `< 3` (uniform across ALL valid derangements, including multi-cycle derangements — strictly better than a single-cycle Sattolo shift which excludes disjoint sub-cycles!).
   - Cap retries (e.g., 64 attempts) with deterministic fallback shuffle-fix if needed, followed by mandatory invariant verification:
     - `assignments.length === N`
     - Every Santa appears exactly once (`Set(santas).size === N`)
     - Every Child appears exactly once (`Set(children).size === N`)
     - For every pair: `santaId !== childId`
4. Bulk-insert all `N` rows into `assignments` (where database UNIQUE and `CHECK (santa_participant_id <> child_participant_id)` constraints provide a second defense-in-depth guarantee).
5. Update `game.status = 'ASSIGNMENTS_GENERATED'` in the same transaction.
6. Commit atomically. If any step fails, roll back the entire transaction cleanly.

---

## 7. Shared 3D Christmas Tree & Ornament Architecture

### 7.1 Scene Composition (`src/components/christmas/`)
- **`ChristmasWorld.tsx`**: Persistent full-viewport Three.js `<Canvas>` wrapper with WebGL capability detection, graceful **2D Luxury Illustrated Fallback** (when WebGL is disabled/unsupported), adaptive DPR (`[1, 1.5]` on mobile, `[1, 2]` on desktop), and `prefers-reduced-motion` awareness.
- **`ChristmasTree.tsx`**: Multi-tiered procedural evergreen fir tree (instanced/layered curved pine boughs with deep emerald PBR foliage, dark wood trunk, festive tree skirt, glowing golden 3D star topper, warm garland strands). Designed for crisp luxury aesthetics and compact bundle footprint without copyrighted third-party models.
- **`TreeLights.tsx`**: Instanced warm-white & golden fairy light bulbs wrapped spirally around tree tiers with subtle gentle breathing glow (disabled/static under reduced-motion).
- **`FallingSnow.tsx`**: GPU-efficient instanced/points snow particle system with depth parallax, reduced particle count on mobile, and static starry snowfield under reduced-motion.
- **`Ornament.tsx` & `OrnamentCollection.tsx`**:
  - Supports **8 distinct luxury ornament designs** (Red & Gold Glass Bauble, Emerald Velvet Sphere, Golden Filigree Orb, Frost Crystal Teardrop, Silver Snowflake Medallion, Champagne Pearl Bauble, Ruby Starlight Finial, Midnight Sapphire Globe) seeded in `ornament_designs`.
  - Uses physically based `MeshPhysicalMaterial` (glass clearcoat, specular reflections, metallic gold caps & hanging hooks, custom procedural canvas textures/normal details, and optional optimized locally authored `.glb` meshes).
  - Multiple participants may independently choose the same ornament design.
  - Each placed ornament displays the **intended Christmas child's `recipientName`** via a clean festive gold-rimmed floating nameplate / tag (`<Html>` or sprite texture toggled cleanly so overlapping text is avoided and mobile legibility is crisp).
- **`OrnamentReveal.tsx`**:
  - When `effectiveStatus === REVEAL_AVAILABLE`, the current participant's own ornament (matching `recipientName`) receives a luminous golden aura, gentle pulsing halo, and camera focus prompt.
  - Clicking/tapping opens the ornament with a smooth 3D parting/bloom animation, golden particle burst, and transition into the luxury parchment Christmas Letter modal displaying the Secret Santa's message and alias.
  - Other ornaments remain non-openable (clicking them shows a gentle festive tooltip: *"This ornament belongs to [Name]"* without any backend leakage).

### 7.2 Deterministic 3D Tree Slot Placement
To ensure **all browsers render every ornament at the exact same 3D coordinates** regardless of participant count `N ∈ [3, 100]`:
- When a contribution is submitted, the backend assigns the next available integer `treeSlotIndex` (`0 .. participantLimit - 1`) inside a transaction.
- A shared pure deterministic math utility (`src/lib/tree/slotPosition.ts`) maps `(treeSlotIndex, participantLimit)` onto the outer conical mantle of the tree using a **golden-angle phyllotaxis spiral** (`θ = i * 137.507764°`) distributed vertically across the decorated tree tiers (`y ∈ [yMin, yMax]`) with radius matched to the exact branch contour at height `y`.
- Result: zero overlapping ornaments, balanced 360° distribution for `N = 3`, `5`, `12`, `30`, or `100`, and 100% identical positions across all clients.

### 7.3 Shared Tree Synchronization (`src/hooks/useTreeSync.ts`)
- Polls `GET /api/game/status` and `GET /api/tree/ornaments` every **4 seconds** while the browser tab is active (`document.visibilityState === 'visible'`).
- Immediately pauses polling when the tab is hidden (`visibilitychange`), and triggers an immediate refresh when the tab returns to foreground or after any mutating user action (registration, contribution submission, admin reset).
- Abstracts the sync transport behind `subscribeToTreeUpdates()` so SSE or WebSockets can replace polling later without changing UI components.

---

## 8. Frontend Component Hierarchy & State Isolation

### 8.1 Route Map
- `/` — Unified immersive participant experience centered on the 3D Christmas tree (stage-driven overlays for Welcome/Registration, Waiting Room, Assignment Reveal, Guided Message Letter Editor, Ornament Selection Gallery, Waiting Countdown, and Magical Reveal).
- `/admin/login` — Separate password-protected administrator login page (no public signup, no link cluttering participant immersion).
- `/admin` — Server-protected administrator control center (game status, participant count & reveal time configuration, shareable link copy, and confirmation-gated game reset).

### 8.2 Proposed Module Layout (`src/`)
Follows `MASTER_BUILD_PROMPT.md` Section 13 (created incrementally only as each phase/feature is implemented):
- `src/app/` — App Router pages (`page.tsx`, `admin/page.tsx`, `admin/login/page.tsx`) and API route handlers (`api/**`).
- `src/components/christmas/` — 3D scene (`ChristmasWorld`, `ChristmasTree`, `TreeLights`, `FallingSnow`, `Ornament`, `OrnamentCollection`, `OrnamentReveal`, `WebGLFallback`).
- `src/components/participant/` — Participant overlays (`WelcomeScreen`, `NameRegistration`, `WaitingForParticipants`, `AssignmentReveal`, `MessageEditor`, `MessagePreview`, `OrnamentSelector`, `RevealExperience`).
- `src/components/admin/` — Admin components (`AdminLogin`, `GameConfiguration`, `GameStatus`, `ResetGameDialog`).
- `src/components/shared/` — Cross-cutting UI (`LoadingState`, `ErrorState`, `Countdown`, `ConfirmationDialog`).
- `src/services/` — Server-only domain services (`game`, `participants`, `assignments`, `contributions`, `ornaments`, `reveal`, `admin`).
- `src/hooks/`, `src/store/`, `src/types/`, `src/lib/`, `src/styles/`.

### 8.3 Zustand Store Slice Separation (`src/store/`)
Strict separation guarantees private data never contaminates shared public state:
1. **`publicGameSlice`**: Authoritative output from `GET /api/game/status` & `GET /api/tree/ornaments` (status, counts, reveal timestamp, server clock offset, public ornaments).
2. **`participantIdentitySlice`**: Current browser's identified `displayName` & `gameId` (persisted in `localStorage` purely for refresh convenience; automatically invalidated if `gameId` changes after an admin reset!).
3. **`privateAssignmentSlice`**: Current participant's own assigned Christmas child name (in-memory only, fetched from `GET /api/participants/assignment`, cleared on identity switch or game reset).
4. **`contributionDraftSlice`**: Participant's own letter text, alias, selected ornament design, save/submit loading & error states (never holds incoming gift messages).
5. **`ornamentInteractionSlice`**: Hovered/selected 3D ornament ID, camera focus target, reveal animation phase, opened gift letter payload (populated strictly by `GET /api/ornaments/:id/open` after reveal time).
6. **`adminSlice`**: Admin session state, configuration form state, reset modal state (strictly isolated to `/admin` routes).

---

## 9. Security & Privacy Architecture

### 9.1 Explicit Documentation of Name-Only Participant Identity Limitation
Per `MASTER_BUILD_PROMPT.md` Sections 3.2 and 14.1, participants identify themselves using **names only** — there are intentionally **no participant passwords, PINs, invitation codes, or account creation**.
- **Security Reality (Documented Limitation):** Name-only identification is an **identification mechanism, not strong cryptographic authentication**. In a shared link scenario, anyone who knows another registered participant's exact name could enter that name and impersonate them (viewing their assigned child, editing their draft before reveal, or opening their ornament after reveal).
- **Mitigations Implemented Within Product Constraints:**
  1. Never expose the full list of registered names on public registration/identification forms (no name dropdowns).
  2. Never expose the complete assignment map or another participant's assignment in any API payload or HTML/JS bundle.
  3. Never return private message content in `GET /api/game/status`, `GET /api/tree/ornaments`, or SSR HTML before reveal.
  4. Enforce all ownership, assignment, and reveal-time checks strictly on the server using authoritative PostgreSQL records and server UTC time.
  5. Rate-limit registration, identification, and ornament-open endpoints to deter name enumeration/brute-force guessing.

### 9.2 Pre-Reveal Message & Assignment Privacy Guarantees
- `GET /api/game/status` and `GET /api/tree/ornaments` use explicit Prisma `select` projections (allow-list, never `include` with secret fields) so `messageContent`, `alias`, and `santaParticipantId` are physically never queried or serialized.
- `GET /api/contributions/me` queries strictly by `assignment.santaParticipantId === requester.id` (outgoing note written by requester).
- `GET /api/ornaments/:id/open` queries strictly by `contribution.id === :id AND assignment.childParticipantId === requester.id` AND `clock.now() >= game.revealAt` (incoming note addressed to requester).
- Even the Administrator API (`GET /api/admin/game`) returns aggregate counts only and **never** exposes private participant messages or the assignment mapping.

### 9.3 Administrator Security
- Credentials provisioned via secure CLI/seed script reading environment variables (`ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` or initial bootstrap password hashed immediately with Argon2id — never hardcoded in source).
- **Argon2id parameters:** `type: argon2id`, `memoryCost: 65536` (64 MiB), `timeCost: 3`, `parallelism: 1`.
- **Session cookies:** Opaque 256-bit cryptographically random token stored hashed (SHA-256) in `admin_sessions`. Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (enabled whenever `NODE_ENV === 'production'` or HTTPS). Default TTL: 12 hours, sliding/checked on every admin request.
- **CSRF protection:** All mutating admin endpoints (`POST /api/admin/**`) validate `Origin` / `Referer` against allowed app origin in addition to `SameSite=Lax` cookies.
- **Rate limiting:** Sliding-window rate limiter on `POST /api/admin/login` (e.g., max 5 attempts per 15 minutes per IP + username), plus sensible limits on participant registration, identification, and ornament-open endpoints.
- **Security headers:** Configured via Next.js middleware/config (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security` in production).
- **XSS & SQLi protection:** Parameterized Prisma queries only (zero string-interpolated SQL); React auto-escaping for all user messages/names/aliases (no `dangerouslySetInnerHTML`); Zod length and control-character sanitization.

---

## 10. Performance, Accessibility & Responsiveness

### 10.1 Performance Budgets
- **Initial shell FCP:** Core Christmas welcome overlay renders immediately while the 3D scene hydrates asynchronously behind a festive loading shimmer.
- **3D Frame Rate Targets:** ~60 FPS on desktop, ≥30 FPS on mid-range mobile devices (adaptive DPR, reduced snow particle density, optional simplified shadows on touch/low-power GPUs).
- **Network efficiency:** Polling halted on hidden tabs; immutable static textures/models cached with long `Cache-Control` headers.
- **Form resilience:** Registration, letter writing, and ornament selection remain 100% functional even if the 3D canvas degrades to the 2D WebGL fallback.

### 10.2 Accessibility (WCAG 2.1 AA Targets)
- Keyboard-navigable overlays, modal focus trapping, Escape-to-close dialogs, and an accessible **"My Ornament" / Ornament List keyboard trigger** complementing 3D raycast clicking so screen-reader and keyboard-only users can inspect and open their ornament effortlessly.
- Full `prefers-reduced-motion` compliance (disables continuous snow drift, camera orbit swoops, and intense bloom/sparkle bursts; replaces with gentle opacity cross-fades).
- High-contrast warm ivory/gold text over deep emerald/midnight glassmorphic cards; legible serif letter typography (`Playfair Display` / `Cormorant Garamond` / `Lora` + `Inter` sans-serif for controls via `next/font/google`).
- Touch targets `≥ 44×44px` on mobile, zero horizontal overflow across 320px–2560px viewports.

---

## 11. Requirements-to-Module Traceability Matrix

| Requirement (MASTER_BUILD_PROMPT) | Target Module(s) | Phase(s) |
|---|---|---|
| 3.1 Admin-configurable participant count & reveal time | `services/admin`, `services/game`, `components/admin` | Phase 2, 3 |
| 3.2 Name-only participant registration & case-insensitive uniqueness | `services/participants`, `components/participant` | Phase 2, 4 |
| 3.3 Automatic registration closure at limit | `services/participants`, `services/game` | Phase 4 |
| 3.4 Atomic random derangement Secret Santa engine | `services/assignments` | Phase 4 |
| 3.5 Christmas child assignment reveal screen | `components/participant/AssignmentReveal` | Phase 4, 7 |
| 3.6 Guided Christmas letter writing, alias, preview, pre-reveal edit | `services/contributions`, `components/participant/MessageEditor` | Phase 5 |
| 3.7 Luxury ornament catalogue, selection, duplicate designs allowed | `services/ornaments`, `components/participant/OrnamentSelector` | Phase 5 |
| 3.8 Shared 3D Christmas tree, dynamic placement, cross-browser sync | `components/christmas/*`, `hooks/useTreeSync` | Phase 6 |
| 3.9 Server-enforced pre-reveal ornament & assignment privacy | `services/ornaments`, `services/reveal`, API routes | Phase 4, 5, 8, 10 |
| 3.10 Interactive magical Christmas reveal & own-ornament restriction | `services/reveal`, `components/christmas/OrnamentReveal`, `components/participant/RevealExperience` | Phase 8 |
| 3.11 Server-side UTC reveal timing & auto-activation | `services/game/effectiveState`, `lib/clock` | Phase 2, 3, 8 |
| 5.2 / 11.7 Admin auth & transactional game reset | `services/admin`, `services/game/reset`, `components/admin/ResetGameDialog` | Phase 3, 9 |
| 14 Security hardening, rate limiting, headers, audit | `lib/security`, middleware, all API routes | Phase 3, 10 |
| 15 Performance, mobile optimization, WebGL fallback, a11y | `components/christmas/*`, `next.config` | Phase 6, 12 |
| 21 Production deployment, backups, recovery | `DEPLOYMENT_GUIDE.md`, `.env.example`, Prisma migrations | Phase 13, 14 |

---

## 12. Technical Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| **Local PostgreSQL not installed yet on dev host** | High | Confirmed `psql` and `docker` are not on `PATH`. Before Phase 1 database connectivity verification (F1.3), provision either a local PostgreSQL 16 service or a free Neon PostgreSQL dev branch and set `DATABASE_URL` in local `.env` (gitignored). |
| **Concurrent final-slot registrations causing >N participants or double assignment** | Critical | Acquire PostgreSQL row lock (`SELECT ... FOR UPDATE`) on the active `Game` row inside a transaction; verify count and generate assignments atomically before commit; add concurrency test suite in Phase 4 & 11. |
| **Pre-reveal message leakage via API or SSR props** | Critical | Strict allow-list Prisma `select` projections on all public endpoints; automated negative security tests asserting zero message/Santa strings in public responses and HTML. |
| **Name-only impersonation** | Medium (Product Constraint) | Preserved strictly per product requirements (no participant passwords/PINs). Documented transparently; mitigate enumeration via rate limiting and no public participant name dropdown. |
| **3D scene performance or WebGL unavailability on low-end mobile** | Medium | Procedural lightweight geometries + instanced lights/snow + adaptive DPR + dedicated 2D Luxury Illustrated Tree fallback. |
| **Native `argon2` prebuilt binary issues on Windows Node 22** | Low | Verify `argon2` install in Phase 3; if native compilation is blocked in any host environment, evaluate `@node-rs/argon2` (Rust N-API prebuilt Windows binaries) which implements identical Argon2id PHC format. |
