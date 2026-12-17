# DATABASE_DESIGN.md — Christmas Wonderland

**Project:** Christmas Wonderland  
**Database Engine:** PostgreSQL 15+ (Managed Neon PostgreSQL recommended for production; local or Neon dev branch for development)  
**ORM & Migration Tool:** Prisma ORM  
**Document Status:** Phase 0 Technical Specification (`Completed – Approved` on 2026-12-17)

---

## 1. Design Principles

1. **Relational Integrity First:** Every business invariant that can be enforced in PostgreSQL (uniqueness, foreign keys, non-self-assignment, single active game, valid participant limits) is enforced at the database layer in addition to application validation.
2. **UTC Everywhere:** All timestamps use PostgreSQL `TIMESTAMPTZ` stored in UTC. Administrator display timezone (`admin_timezone`) is stored separately for UI presentation only.
3. **Zero Retained Private Messages After Reset:** Game resets hard-delete all participant messages, aliases, assignments, and participants inside a single ACID transaction.
4. **Extensibility for Multi-Game Future:** Every gameplay table carries `game_id`. Current single-active-game enforcement is cleanly isolated to a partial unique index on `games`, enabling future multi-game expansion without schema rewrites.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    GAMES ||--o{ PARTICIPANTS : "has"
    GAMES ||--o{ ASSIGNMENTS : "has"
    GAMES ||--o{ CONTRIBUTIONS : "has"
    PARTICIPANTS ||--o| ASSIGNMENTS : "as_santa"
    PARTICIPANTS ||--o| ASSIGNMENTS : "as_child"
    ASSIGNMENTS ||--o| CONTRIBUTIONS : "has_one"
    ORNAMENT_DESIGNS ||--o{ CONTRIBUTIONS : "selected_by"
    ADMINISTRATORS ||--o{ ADMIN_SESSIONS : "owns"

    GAMES {
        uuid id PK
        int participant_limit "nullable in SETUP; CHECK 3..100"
        timestamptz reveal_at "nullable in SETUP; UTC"
        varchar admin_timezone "default UTC"
        game_status status "ENUM"
        timestamptz created_at
        timestamptz updated_at
        timestamptz reset_at "nullable"
    }

    PARTICIPANTS {
        uuid id PK
        uuid game_id FK
        varchar display_name "trimmed, collapsed spaces"
        varchar normalized_name "lowercase NFC unique per game"
        timestamptz created_at
        timestamptz updated_at
    }

    ASSIGNMENTS {
        uuid id PK
        uuid game_id FK
        uuid santa_participant_id FK "unique per game"
        uuid child_participant_id FK "unique per game, <> santa"
        timestamptz created_at
    }

    CONTRIBUTIONS {
        uuid id PK
        uuid game_id FK
        uuid assignment_id FK "unique"
        text message_content "1..2000 chars"
        varchar alias "1..60 chars"
        varchar ornament_design_id FK "nullable while draft"
        int tree_slot_index "nullable while draft, unique per game"
        timestamptz created_at
        timestamptz updated_at
        timestamptz submitted_at "nullable while draft"
    }

    ORNAMENT_DESIGNS {
        varchar id PK "stable slug"
        varchar name
        varchar asset_path
        varchar thumbnail_path
        varchar description
        jsonb material_config
        boolean active
        int sort_order
    }

    ADMINISTRATORS {
        uuid id PK
        varchar username UK
        varchar password_hash "Argon2id PHC"
        timestamptz created_at
        timestamptz updated_at
    }

    ADMIN_SESSIONS {
        uuid id PK
        uuid administrator_id FK
        char token_hash UK "SHA-256 of cookie token"
        timestamptz expires_at
        timestamptz revoked_at "nullable"
        timestamptz created_at
    }
```

---

## 3. Enumerations

### `GameStatus`
```sql
CREATE TYPE game_status AS ENUM (
  'SETUP',
  'REGISTRATION_OPEN',
  'ASSIGNMENTS_GENERATED',
  'CONTRIBUTIONS_IN_PROGRESS',
  'READY_FOR_REVEAL',
  'REVEAL_AVAILABLE',
  'RESET'
);
```
> **Note on `REVEAL_AVAILABLE`:** Even when the persisted `status` column is `ASSIGNMENTS_GENERATED`, `CONTRIBUTIONS_IN_PROGRESS`, or `READY_FOR_REVEAL`, the backend computes `effectiveStatus = 'REVEAL_AVAILABLE'` dynamically whenever `serverUtcNow >= game.reveal_at`. The enum includes `REVEAL_AVAILABLE` so both persisted status transitions and derived state share one canonical type.

---

## 4. Detailed Table Specifications

### 4.1 `games`
| Column | SQL Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique game identifier |
| `participant_limit` | `INTEGER` | `NULL` (non-null once configured) | Configured number of participants (`3..100`) |
| `reveal_at` | `TIMESTAMPTZ` | `NULL` (non-null once configured) | UTC timestamp when reveal becomes unlocked |
| `admin_timezone` | `VARCHAR(64)` | `NOT NULL DEFAULT 'UTC'` | IANA timezone used for admin display/input formatting |
| `status` | `game_status` | `NOT NULL DEFAULT 'SETUP'` | Persisted lifecycle state |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Game creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Last update timestamp |
| `reset_at` | `TIMESTAMPTZ` | `NULL` | Timestamp when the game was invalidated/reset |

**Table Constraints & Indexes:**
- **Partial Unique Index (Single Active Game):**
  `CREATE UNIQUE INDEX uq_games_single_active ON games ((true)) WHERE status <> 'RESET';`
  Ensures at most one active (non-reset) game exists at any instant, preventing concurrent reset/bootstrap race conditions.
- **Check Constraints:**
  - `chk_games_participant_limit_range`: `CHECK (participant_limit IS NULL OR (participant_limit >= 3 AND participant_limit <= 100))`
  - `chk_games_configured_when_active`: `CHECK (status IN ('SETUP', 'RESET') OR (participant_limit IS NOT NULL AND reveal_at IS NOT NULL))`
  - `chk_games_reset_timestamp`: `CHECK ((status = 'RESET' AND reset_at IS NOT NULL) OR (status <> 'RESET' AND reset_at IS NULL))`

---

### 4.2 `participants`
| Column | SQL Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique participant ID |
| `game_id` | `UUID` | `NOT NULL REFERENCES games(id) ON DELETE CASCADE` | Owning game |
| `display_name` | `VARCHAR(60)` | `NOT NULL` | Trimmed display name as entered by participant |
| `normalized_name` | `VARCHAR(60)` | `NOT NULL` | `normalizeName(display_name)`: trim, collapse whitespace, Unicode NFC, lowercase |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Registration time |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Last update time |

**Table Constraints & Indexes:**
- `UNIQUE (game_id, normalized_name)` — enforces case-insensitive and whitespace-normalized uniqueness per game at DB level.
- `INDEX idx_participants_game_id (game_id)` — fast count & listing within a game.
- `CHECK (length(btrim(display_name)) >= 1 AND length(btrim(normalized_name)) >= 1)`.

---

### 4.3 `assignments`
| Column | SQL Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique assignment ID |
| `game_id` | `UUID` | `NOT NULL REFERENCES games(id) ON DELETE CASCADE` | Owning game |
| `santa_participant_id` | `UUID` | `NOT NULL REFERENCES participants(id) ON DELETE CASCADE` | Secret Santa (giver) |
| `child_participant_id` | `UUID` | `NOT NULL REFERENCES participants(id) ON DELETE CASCADE` | Christmas child (recipient) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Generation timestamp |

**Table Constraints & Indexes:**
- `UNIQUE (game_id, santa_participant_id)` — each participant is Secret Santa to at most one child.
- `UNIQUE (game_id, child_participant_id)` — each participant is Christmas child to at most one Secret Santa.
- `UNIQUE (game_id, santa_participant_id, child_participant_id)` — unique pairing within the game.
- `CHECK (santa_participant_id <> child_participant_id)` — database-enforced non-self-assignment invariant.
- `INDEX idx_assignments_game_id (game_id)`.

> **Cross-game integrity:** Application transactions verify both `santa_participant_id` and `child_participant_id` belong to `game_id`. For extra defense-in-depth, composite foreign keys `(game_id, santa_participant_id)` and `(game_id, child_participant_id)` referencing `participants(game_id, id)` are added in the SQL migration!

---

### 4.4 `contributions`
| Column | SQL Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique contribution & public ornament ID |
| `game_id` | `UUID` | `NOT NULL REFERENCES games(id) ON DELETE CASCADE` | Owning game |
| `assignment_id` | `UUID` | `NOT NULL UNIQUE REFERENCES assignments(id) ON DELETE CASCADE` | Exactly one contribution per assignment |
| `message_content` | `TEXT` | `NOT NULL` | Secret Santa's private letter (1–2,000 chars) |
| `alias` | `VARCHAR(60)` | `NOT NULL` | Secret Santa's playful signature/alias (1–60 chars) |
| `ornament_design_id` | `VARCHAR(64)` | `NULL REFERENCES ornament_designs(id) ON DELETE RESTRICT` | Selected ornament design; required before submission |
| `tree_slot_index` | `INTEGER` | `NULL` | Deterministic 3D branch slot (`0..participant_limit-1`); assigned on submission |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Draft creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Last edit timestamp |
| `submitted_at` | `TIMESTAMPTZ` | `NULL` | Non-null once ornament is confirmed and placed on tree |

**Table Constraints & Indexes:**
- `UNIQUE (assignment_id)` — one contribution per assignment/participant.
- Partial unique index `uq_contributions_game_slot`:
  `CREATE UNIQUE INDEX uq_contributions_game_slot ON contributions (game_id, tree_slot_index) WHERE tree_slot_index IS NOT NULL;`
  Guarantees no two ornaments in the same game ever occupy the same 3D tree branch slot.
- `CHECK (length(btrim(message_content)) >= 1 AND length(message_content) <= 2000)`
- `CHECK (length(btrim(alias)) >= 1 AND length(alias) <= 60)`
- `CHECK (submitted_at IS NULL OR (ornament_design_id IS NOT NULL AND tree_slot_index IS NOT NULL))` — enforces required ornament design before contribution completion.
- `INDEX idx_contributions_game_submitted (game_id, submitted_at)` — optimizes `GET /api/tree/ornaments` and completion count queries.

---

### 4.5 `ornament_designs`
| Column | SQL Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(64)` | `PRIMARY KEY` | Stable slug identifier (e.g., `crimson-gold-bauble`) |
| `name` | `VARCHAR(80)` | `NOT NULL` | Display name |
| `asset_path` | `VARCHAR(255)` | `NOT NULL` | Local 3D model/procedural geometry asset path |
| `thumbnail_path` | `VARCHAR(255)` | `NOT NULL` | Optimized local preview thumbnail path |
| `description` | `VARCHAR(240)` | `NOT NULL` | Evocative festive description |
| `material_config` | `JSONB` | `NOT NULL` | PBR visual recipe (geometry shape, colors, metalness, roughness, clearcoat, pattern) |
| `active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Soft-toggle availability without breaking references |
| `sort_order` | `INTEGER` | `NOT NULL DEFAULT 0` | Catalogue display ordering |

**Indexes:**
- `INDEX idx_ornament_designs_active_order (active, sort_order)`.

**Initial Seeded Luxury Ornament Catalogue (8 Designs):**
1. `crimson-gold-bauble` — Royal Crimson & Gold Glass Bauble
2. `emerald-velvet-sphere` — Deep Emerald Ribbon Glass Sphere
3. `golden-filigree-orb` — Imperial Golden Filigree Orb
4. `frost-crystal-teardrop` — Frosted Crystal Icicle Teardrop
5. `silver-snowflake-medallion` — Winter Silver Snowflake Medallion
6. `champagne-pearl-bauble` — Champagne Pearl Lustre Bauble
7. `ruby-starlight-finial` — Ruby & Gold Starlight Finial
8. `midnight-sapphire-globe` — Midnight Sapphire Starry Globe

---

### 4.6 `administrators`
| Column | SQL Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique admin ID |
| `username` | `VARCHAR(64)` | `NOT NULL UNIQUE` | Case-normalized administrator login username |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Argon2id PHC-encoded password hash |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Account creation time |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Last password/account update time |

---

### 4.7 `admin_sessions`
| Column | SQL Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique session ID |
| `administrator_id` | `UUID` | `NOT NULL REFERENCES administrators(id) ON DELETE CASCADE` | Owning administrator |
| `token_hash` | `CHAR(64)` | `NOT NULL UNIQUE` | Hex SHA-256 hash of opaque session cookie token |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Session expiration timestamp (UTC) |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Non-null after explicit logout or invalidation |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Session creation timestamp |

**Indexes:**
- `INDEX idx_admin_sessions_admin_id (administrator_id)`
- `INDEX idx_admin_sessions_expires_at (expires_at)`

---

## 5. Cascade & Referential Integrity Policy

| Relationship | `ON DELETE` Rule | Rationale |
|---|---|---|
| `participants.game_id → games.id` | `CASCADE` | Removing a game cleanly removes its participants (no orphans). |
| `assignments.game_id → games.id` | `CASCADE` | Removing a game cleanly removes its assignments. |
| `assignments.santa/child_participant_id → participants.id` | `CASCADE` | Participant deletion during reset cascades cleanly without orphaned pairings. |
| `contributions.game_id → games.id` | `CASCADE` | Guarantees private messages cannot survive game deletion. |
| `contributions.assignment_id → assignments.id` | `CASCADE` | Prevents orphaned contributions without an assignment. |
| `contributions.ornament_design_id → ornament_designs.id` | `RESTRICT` | Prevents accidentally deleting an ornament design referenced by active ornaments (use `active = false` instead). |
| `admin_sessions.administrator_id → administrators.id` | `CASCADE` | Deleting an admin revokes all sessions immediately. |

---

## 6. Critical Transactional Workflows

### 6.1 Atomic Participant Registration & Assignment Generation
```sql
BEGIN;
  -- 1. Lock the single active game row to serialize concurrent registrations
  SELECT id, status, participant_limit
  FROM games
  WHERE status <> 'RESET'
  FOR UPDATE;

  -- 2. Verify status = 'REGISTRATION_OPEN'
  -- 3. Count existing participants in this game; abort if count >= participant_limit
  -- 4. Insert new participant (UNIQUE (game_id, normalized_name) catches duplicates)
  -- 5. If new_count == participant_limit:
  --      a. Load all N participant IDs for game_id
  --      b. Run CSPRNG derangement generator & verify invariants
  --      c. Bulk INSERT all N rows into assignments
  --      d. UPDATE games SET status = 'ASSIGNMENTS_GENERATED', updated_at = NOW() WHERE id = $gameId
COMMIT;
```
**Concurrency Guarantees:**
- Two simultaneous final-slot registrations serialize on the `games` row lock.
- Request #1 registers the `N`-th participant, generates all `N` assignments, transitions status to `ASSIGNMENTS_GENERATED`, and commits.
- Request #2 immediately unblocks, sees `status = 'ASSIGNMENTS_GENERATED'`, and receives a clean `409 Conflict (REGISTRATION_CLOSED)` without creating an `(N+1)`-th participant or duplicating assignments.

### 6.2 Atomic Contribution Submission & Tree Slot Allocation
```sql
BEGIN;
  -- 1. Lock active game row
  SELECT id, status, participant_limit, reveal_at
  FROM games
  WHERE status <> 'RESET'
  FOR UPDATE;

  -- 2. Verify status IN ('ASSIGNMENTS_GENERATED', 'CONTRIBUTIONS_IN_PROGRESS', 'READY_FOR_REVEAL')
  --    AND NOW() < reveal_at
  -- 3. Verify requesting participant's assignment exists in this game
  -- 4. Verify selected ornament_design_id exists and is active
  -- 5. Upsert contribution; if submitting for the first time, assign next unused tree_slot_index
  -- 6. Recompute submitted count for game_id:
  --      - If submitted_count == participant_limit -> UPDATE games SET status = 'READY_FOR_REVEAL'
  --      - Else if status == 'ASSIGNMENTS_GENERATED' -> UPDATE games SET status = 'CONTRIBUTIONS_IN_PROGRESS'
COMMIT;
```

### 6.3 Atomic Administrator Game Reset
```sql
BEGIN ISOLATION LEVEL SERIALIZABLE;
  -- 1. Lock active game row
  SELECT id, status FROM games WHERE status <> 'RESET' FOR UPDATE;

  -- 2. Hard-delete all private & game-scoped data (explicit order for clarity)
  DELETE FROM contributions WHERE game_id = $activeGameId;
  DELETE FROM assignments   WHERE game_id = $activeGameId;
  DELETE FROM participants  WHERE game_id = $activeGameId;

  -- 3. Mark old game as RESET (no private data remains)
  UPDATE games
  SET status = 'RESET', reset_at = NOW(), updated_at = NOW()
  WHERE id = $activeGameId;

  -- 4. Create fresh active game in SETUP state
  INSERT INTO games (status, admin_timezone)
  VALUES ('SETUP', $previousAdminTimezone);
COMMIT;
```
**Failure Safety:** If any statement fails (or two admin reset requests race concurrently), PostgreSQL rolls back the entire transaction cleanly, leaving the prior game completely intact and consistent — never half-deleted.

---

## 7. Migration & Seeding Strategy

1. **Prisma Schema (`prisma/schema.prisma`)** defines all models, relations, enums, and standard unique/regular indexes.
2. **Custom SQL Constraints in Migrations (`prisma/migrations/`)**: Because Prisma schema syntax does not natively express PostgreSQL `CHECK` constraints or partial unique indexes (`WHERE status <> 'RESET'`, `WHERE tree_slot_index IS NOT NULL`, composite cross-game FK), Phase 2 migrations include explicit SQL DDL statements appended to the Prisma migration SQL file so every migration run (`prisma migrate deploy`) applies 100% of DB constraints reproducibly.
3. **Idempotent Seed Script (`prisma/seed.ts`)**:
   - Upserts the 8 luxury `ornament_designs`.
   - Ensures an initial active `SETUP` game exists if `games` is empty.
   - Provisions/updates the initial `Administrator` account **strictly from environment variables** (`ADMIN_USERNAME` and `ADMIN_INITIAL_PASSWORD` / `ADMIN_PASSWORD_HASH`) without ever hardcoding passwords in source code.
4. **Test Database Isolation:** Automated integration/concurrency tests run against a dedicated `TEST_DATABASE_URL` schema/database, never touching development or production game data.
