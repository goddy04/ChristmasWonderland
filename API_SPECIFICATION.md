# API_SPECIFICATION.md — Christmas Wonderland

**Project:** Christmas Wonderland  
**Protocol:** HTTP/JSON REST API via Next.js App Router Route Handlers (`/api/*`)  
**Document Status:** Phase 0 Technical Specification (`Completed – Approved` on 2026-12-17)

---

## 1. API Conventions & Cross-Cutting Rules

### 1.1 Content Type & Encoding
- All JSON endpoints accept and return `application/json; charset=utf-8`.
- All timestamps in requests and responses use **ISO 8601 UTC** format (e.g. `"2026-12-25T18:30:00.000Z"`).
- Responses include `Cache-Control: no-store` on all dynamic/private API routes (`GET /api/game/status`, `GET /api/participants/assignment`, `GET /api/contributions/me`, `GET /api/tree/ornaments`, `GET /api/ornaments/:id/open`, `/api/admin/**`). Only `GET /api/ornaments/designs` may use short public caching (`public, max-age=300`).

### 1.2 Standard Response Envelope

**Success Response:**
```json
{
  "ok": true,
  "data": { }
}
```

**Error Response (never leaks stack traces, SQL, or internal IDs):**
```json
{
  "ok": false,
  "error": {
    "code": "DUPLICATE_PARTICIPANT_NAME",
    "message": "That name is already registered in this Christmas game. Please choose a different name.",
    "details": {}
  }
}
```

### 1.3 Participant Name-Based Identity Header
Per `MASTER_BUILD_PROMPT.md` Sections 3.2 & 14.1, participants use **name-only identification** (no participant passwords, PINs, or session tokens).
- On **GET** participant endpoints (`GET /api/participants/assignment`, `GET /api/contributions/me`, `GET /api/ornaments/:id/open`), the client passes the URL-encoded UTF-8 participant name in header:
  ```http
  X-Participant-Name: %47%6F%64%77%69%6E
  ```
  (Using a header prevents participant names from leaking into query string logs/browser history; server decodes with `decodeURIComponent` and normalizes identically via `normalizeName()`.)
- On **POST / PATCH** participant endpoints, `participantName` (or `name` on register/identify) is passed in the JSON request body.
- **Documented Security Limitation:** Name-only identification is not strong authentication. Anyone knowing another participant's exact registered name can submit requests using that name. Server-side authorization still strictly isolates each participant to their own assignment, outgoing contribution, and post-reveal incoming ornament, and never exposes complete participant lists or assignment mappings.

### 1.4 Name Normalization & Validation Rules
- `displayName`: trimmed of leading/trailing whitespace, internal consecutive spaces collapsed to a single space, Unicode NFC normalized. Length: **2 to 50 characters** (Wait: allow **1 to 50 characters**? Let's use **2 to 50 characters** for meaningful names, allowing Unicode letters, numbers, spaces, hyphens, apostrophes, and periods — rejecting control characters and HTML angle brackets `< >`).
- `normalizedName`: `displayName.toLowerCase()` (Unicode NFC).
- Example: `"  Godwin  "`, `"godwin"`, and `"GODWIN"` all normalize to `"godwin"` and collide as duplicates.

### 1.5 HTTP Status Codes Used
| Code | Meaning |
|---|---|
| `200 OK` | Request succeeded |
| `201 Created` | Resource created (registration, initial contribution) |
| `400 Bad Request` | Malformed JSON or Zod schema validation error |
| `401 Unauthorized` | Missing, invalid, or expired administrator session |
| `403 Forbidden` | Authorization failure (pre-reveal access, opening another participant's ornament, CSRF origin mismatch) |
| `404 Not Found` | Participant or ornament not found in active game |
| `409 Conflict` | Business state conflict (duplicate name, registration closed, limit reached, edit after reveal, invalid state transition) |
| `429 Too Many Requests` | Rate limit exceeded (`Retry-After` header included) |
| `500 Internal Server Error` | Unexpected sanitized server error |

---

## 2. Infrastructure Endpoints

### 2.1 `GET /api/health`
Verifies application process and PostgreSQL connectivity.
- **Auth:** Public
- **Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "status": "healthy",
      "database": "connected",
      "serverTime": "2026-12-20T12:00:00.000Z"
    }
  }
  ```
- **Response `503 Service Unavailable`** (if DB unreachable; never exposes connection string):
  ```json
  {
    "ok": false,
    "error": {
      "code": "DATABASE_UNAVAILABLE",
      "message": "Service is temporarily unavailable."
    }
  }
  ```

---

## 3. Public & Participant Endpoints

### 3.1 `GET /api/game/status`
Returns authoritative public state of the current active game.
- **Auth:** Public
- **Privacy Guarantee:** NEVER returns participant names list, Secret Santa assignments, aliases, or message contents.
- **Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "gameId": "b1f0d934-...",
      "status": "CONTRIBUTIONS_IN_PROGRESS",
      "effectiveStatus": "CONTRIBUTIONS_IN_PROGRESS",
      "participantCount": 5,
      "participantLimit": 5,
      "revealAt": "2026-12-25T18:30:00.000Z",
      "isRevealAvailable": false,
      "completedContributionsCount": 3,
      "serverTime": "2026-12-20T12:00:00.000Z",
      "ornamentsSummary": {
        "totalPlaced": 3,
        "totalExpected": 5
      }
    }
  }
  ```

---

### 3.2 `POST /api/participants/register`
Registers a new unique participant in the active game. If this participant fills the final slot (`participantCount === participantLimit`), atomically closes registration and generates all Secret Santa assignments inside the same DB transaction.
- **Auth:** Public (rate-limited: 20 requests / 10 min per IP)
- **Request Body:**
  ```json
  {
    "name": "Godwin"
  }
  ```
- **Validation (Zod):**
  - `name`: string, trimmed length 2..50, allowed characters (letters, digits, spaces, `'`, `-`, `.`).
- **Success Response `201 Created`:**
  ```json
  {
    "ok": true,
    "data": {
      "participant": {
        "id": "e7a9c120-...",
        "displayName": "Godwin"
      },
      "gameId": "b1f0d934-...",
      "registrationStatus": "REGISTERED",
      "participantCount": 3,
      "participantLimit": 5,
      "gameStatus": "REGISTRATION_OPEN",
      "effectiveStatus": "REGISTRATION_OPEN",
      "assignmentsGenerated": false
    }
  }
  ```
  *(When the final N-th participant registers, `gameStatus` and `effectiveStatus` return `"ASSIGNMENTS_GENERATED"` and `assignmentsGenerated` returns `true`.)*
- **Error Responses:**
  - `400 VALIDATION_ERROR`: Missing, too short/long, or invalid characters in name.
  - `409 GAME_NOT_CONFIGURED`: Game is in `SETUP`.
  - `409 REGISTRATION_CLOSED`: Game status is no longer `REGISTRATION_OPEN` or participant limit reached.
  - `409 DUPLICATE_PARTICIPANT_NAME`: Normalized name already exists in the current game.
  - `429 RATE_LIMITED`: Too many registration attempts.

---

### 3.3 `POST /api/participants/identify`
Allows an already-registered participant to resume their experience after refresh, browser switch, or during post-registration stages without creating a duplicate registration.
- **Auth:** Public (rate-limited: 30 requests / 10 min per IP)
- **Privacy Guarantee:** Does not list existing names; returns uniform `404` when no match exists.
- **Request Body:**
  ```json
  {
    "name": "Godwin"
  }
  ```
- **Success Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "gameId": "b1f0d934-...",
      "participant": {
        "id": "e7a9c120-...",
        "displayName": "Godwin"
      },
      "gameStatus": "ASSIGNMENTS_GENERATED",
      "effectiveStatus": "ASSIGNMENTS_GENERATED",
      "hasAssignment": true,
      "contributionStatus": "NOT_STARTED"
    }
  }
  ```
  `contributionStatus` ∈ `"NOT_STARTED" | "DRAFT" | "SUBMITTED"`.
- **Error Responses:**
  - `400 VALIDATION_ERROR`: Invalid name format.
  - `404 PARTICIPANT_NOT_FOUND`: No registered participant matches that name in the active game.

---

### 3.4 `GET /api/participants/assignment`
Returns ONLY the requesting participant's own assigned Christmas child.
- **Auth:** Participant name identity via `X-Participant-Name` header.
- **Privacy Guarantee:** NEVER returns any other participant's assignment, never returns who is assigned to the requester, and never returns the full assignment map.
- **Success Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "gameId": "b1f0d934-...",
      "participantName": "Godwin",
      "christmasChildName": "Clara",
      "assignmentStatus": "ASSIGNED",
      "contributionStatus": "NOT_STARTED",
      "canEditContribution": true
    }
  }
  ```
- **Error Responses:**
  - `400 MISSING_PARTICIPANT_IDENTITY`: `X-Participant-Name` header absent or malformed.
  - `404 PARTICIPANT_NOT_FOUND`: Name not registered in the active game.
  - `409 ASSIGNMENTS_NOT_READY`: Game is still in `SETUP` or `REGISTRATION_OPEN`.

---

### 3.5 `GET /api/contributions/me`
Retrieves the requesting participant's OWN **outgoing** contribution (the letter & ornament they wrote for their Christmas child) so they can preview or edit it prior to reveal.
- **Auth:** Participant name identity via `X-Participant-Name` header.
- **Privacy Guarantee:** Queries strictly by `assignment.santaParticipantId === requester.id`. NEVER returns the incoming gift written for the requester!
- **Success Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "christmasChildName": "Clara",
      "contribution": {
        "id": "c41b7a90-...",
        "messageContent": "Wishing you warmth and laughter this Christmas...",
        "alias": "Midnight Reindeer",
        "ornamentDesignId": "crimson-gold-bauble",
        "treeSlotIndex": 2,
        "submittedAt": "2026-12-20T14:15:00.000Z",
        "updatedAt": "2026-12-20T14:15:00.000Z"
      },
      "canEdit": true
    }
  }
  ```
  *(If the participant has not started a contribution yet, `contribution` is `null`.)*
- **Error Responses:** `400`, `404`, `409 ASSIGNMENTS_NOT_READY`.

---

### 3.6 `POST /api/contributions`
Creates (and optionally submits) the requesting participant's Secret Santa contribution.
- **Auth:** Participant name identity (`participantName` in body).
- **Request Body:**
  ```json
  {
    "participantName": "Godwin",
    "messageContent": "Wishing you warmth and laughter this Christmas...",
    "alias": "Midnight Reindeer",
    "ornamentDesignId": "crimson-gold-bauble",
    "submit": true
  }
  ```
- **Validation (Zod):**
  - `participantName`: valid normalized participant name.
  - `messageContent`: trimmed string, length `1..2000`.
  - `alias`: trimmed string, length `1..60`.
  - `ornamentDesignId`: optional string when `submit: false` (saving Stage 4 letter draft); **required active design ID** when `submit: true` (completing Stage 5 ornament placement).
  - `submit`: boolean (defaults to `true` if `ornamentDesignId` is supplied, `false` if omitted).
- **Success Response `201 Created`:**
  ```json
  {
    "ok": true,
    "data": {
      "contribution": {
        "id": "c41b7a90-...",
        "recipientName": "Clara",
        "alias": "Midnight Reindeer",
        "ornamentDesignId": "crimson-gold-bauble",
        "treeSlotIndex": 2,
        "submittedAt": "2026-12-20T14:15:00.000Z"
      },
      "gameStatus": "CONTRIBUTIONS_IN_PROGRESS"
    }
  }
  ```
- **Error Responses:**
  - `400 VALIDATION_ERROR`: Empty message/alias, length exceeded, or missing `ornamentDesignId` when `submit: true`.
  - `404 PARTICIPANT_NOT_FOUND` / `404 ORNAMENT_DESIGN_NOT_FOUND`.
  - `409 ASSIGNMENTS_NOT_READY`: Game not yet in assignment/contribution stage.
  - `409 CONTRIBUTION_ALREADY_EXISTS`: Participant already created a contribution (use `PATCH /api/contributions` to edit).
  - `409 REVEAL_ALREADY_STARTED`: `serverUtcNow >= revealAt` — contributions are locked.

---

### 3.7 `PATCH /api/contributions`
Updates the requesting participant's own existing draft or submitted contribution before reveal time (allows editing message, alias, changing ornament design, or transitioning a draft to submitted).
- **Auth:** Participant name identity (`participantName` in body).
- **Request Body:**
  ```json
  {
    "participantName": "Godwin",
    "messageContent": "Updated heartfelt Christmas message...",
    "alias": "Starlight Elf",
    "ornamentDesignId": "golden-filigree-orb",
    "submit": true
  }
  ```
- **Rules:**
  - Enforces ownership via `assignment.santaParticipantId === requester.id`.
  - Strictly blocked once `serverUtcNow >= revealAt` (`409 REVEAL_ALREADY_STARTED`).
  - Once submitted (`submittedAt !== null`), cannot be reverted back to unsubmitted draft (must retain a valid active `ornamentDesignId` and preserves its `treeSlotIndex`).
- **Success Response `200 OK`:** Updated contribution summary + current `gameStatus`.
- **Error Responses:** `400`, `404 CONTRIBUTION_NOT_FOUND`, `404 ORNAMENT_DESIGN_NOT_FOUND`, `409 REVEAL_ALREADY_STARTED`.

---

### 3.8 `GET /api/ornaments/designs`
Returns all active ornament designs available in the luxury ornament catalogue.
- **Auth:** Public
- **Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "designs": [
        {
          "id": "crimson-gold-bauble",
          "name": "Royal Crimson & Gold Glass Bauble",
          "assetPath": "/ornaments/crimson-gold-bauble.glb",
          "thumbnailPath": "/ornaments/thumbs/crimson-gold-bauble.svg",
          "description": "Hand-blown ruby glass finished with brushed gold trim.",
          "materialConfig": { "shape": "sphere", "color": "#8B1122", "accent": "#D4AF37", "roughness": 0.14, "metalness": 0.2, "clearcoat": 1.0 },
          "sortOrder": 1
        }
      ]
    }
  }
  ```

---

### 3.9 `GET /api/tree/ornaments`
Returns all **submitted** ornaments currently hanging on the shared 3D Christmas tree.
- **Auth:** Public
- **Privacy Guarantee:** NEVER includes `messageContent`, `alias`, `santaParticipantId`, `assignmentId`, or unsubmitted drafts!
- **Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "gameId": "b1f0d934-...",
      "participantLimit": 5,
      "isRevealAvailable": false,
      "ornaments": [
        {
          "id": "c41b7a90-...",
          "recipientName": "Clara",
          "ornamentDesignId": "crimson-gold-bauble",
          "ornamentDesign": {
            "id": "crimson-gold-bauble",
            "name": "Royal Crimson & Gold Glass Bauble",
            "assetPath": "/ornaments/crimson-gold-bauble.glb",
            "materialConfig": { }
          },
          "treeSlotIndex": 2,
          "completionState": "PLACED",
          "submittedAt": "2026-12-20T14:15:00.000Z"
        }
      ]
    }
  }
  ```

---

### 3.10 `GET /api/ornaments/:id/open`
Reveals the private Christmas letter inside ornament `:id` strictly to its intended recipient once the server UTC clock has reached `revealAt`.
- **Auth:** Participant name identity via `X-Participant-Name` header (rate-limited: 30 requests / 10 min per IP).
- **Mandatory Server-Side Authorization Checks (all must pass):**
  1. Active game exists and has assignments (`status ∈ {ASSIGNMENTS_GENERATED, CONTRIBUTIONS_IN_PROGRESS, READY_FOR_REVEAL, REVEAL_AVAILABLE}`).
  2. **Server UTC reveal time check:** `clock.now() >= game.revealAt`. (Client clocks are ignored completely.)
  3. Requesting participant exists in the active game.
  4. Contribution `:id` exists in the active game, has `submittedAt !== null`, AND `contribution.assignment.childParticipantId === requestingParticipant.id`.
- **Success Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "ornamentId": "c41b7a90-...",
      "recipientName": "Clara",
      "alias": "Midnight Reindeer",
      "messageContent": "Wishing you warmth and laughter this Christmas...",
      "ornamentDesignId": "crimson-gold-bauble",
      "revealAt": "2026-12-25T18:30:00.000Z"
    }
  }
  ```
  *(Supports repeated opens by the authorized recipient after reveal time, including across browser refreshes. Still NEVER exposes the Secret Santa's real name!)*
- **Error Responses:**
  - `400 MISSING_PARTICIPANT_IDENTITY` / `400 INVALID_ORNAMENT_ID`
  - `403 REVEAL_NOT_AVAILABLE`: Reveal time has not yet arrived (`details: { revealAt, serverTime }`).
  - `403 ORNAMENT_ACCESS_DENIED`: Generic response whenever the ornament does not belong to the requesting participant (or ornament ID is invalid/not theirs) — discloses zero information about any other participant or message.

---

## 4. Administrator Endpoints

All endpoints under `/api/admin/**` (except `POST /api/admin/login`) require a valid, unexpired, unrevoked `cw_admin_session` HttpOnly cookie. All mutating admin endpoints also verify the `Origin` header against the configured application origin (CSRF defense).

### 4.1 `POST /api/admin/login`
Authenticates administrator credentials using Argon2id and creates a DB-backed session cookie.
- **Auth:** Public (strict rate limit: **5 attempts per 15 minutes** per IP + username; constant-time dummy hash check when username is unknown to prevent username timing enumeration).
- **Request Body:**
  ```json
  {
    "username": "admin",
    "password": "..."
  }
  ```
- **Success Response `200 OK`:**
  - Sets header: `Set-Cookie: cw_admin_session=<opaque-64-hex-token>; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200; Secure` (`Secure` in production/HTTPS).
  ```json
  {
    "ok": true,
    "data": {
      "authenticated": true,
      "username": "admin",
      "expiresAt": "2026-12-21T00:00:00.000Z"
    }
  }
  ```
- **Error Responses:**
  - `400 VALIDATION_ERROR`
  - `401 INVALID_CREDENTIALS`: Generic `"Invalid username or password."`
  - `429 RATE_LIMITED`: Too many failed login attempts.

---

### 4.2 `POST /api/admin/logout`
Revokes the current administrator session in `admin_sessions` and expires the cookie.
- **Auth:** Admin session cookie + CSRF Origin check.
- **Success Response `200 OK`:** Clears `cw_admin_session` cookie (`Max-Age=0`).
  ```json
  {
    "ok": true,
    "data": {
      "authenticated": false
    }
  }
  ```

---

### 4.3 `GET /api/admin/game`
Returns administrator-visible game configuration and aggregate progress.
- **Auth:** Admin session cookie.
- **Privacy Guarantee:** Does **NOT** return private participant messages, aliases, or the Secret Santa assignment mapping.
- **Success Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "gameId": "b1f0d934-...",
      "status": "REGISTRATION_OPEN",
      "effectiveStatus": "REGISTRATION_OPEN",
      "participantLimit": 5,
      "registeredCount": 2,
      "assignmentsGenerated": false,
      "completedContributionsCount": 0,
      "draftContributionsCount": 0,
      "revealAt": "2026-12-25T18:30:00.000Z",
      "adminTimezone": "Asia/Kolkata",
      "isRevealAvailable": false,
      "serverTime": "2026-12-20T12:00:00.000Z"
    }
  }
  ```
- **Error Responses:** `401 ADMIN_UNAUTHORIZED`.

---

### 4.4 `POST /api/admin/game/configure`
Configures or updates the active game's participant count and reveal timestamp.
- **Auth:** Admin session cookie + CSRF Origin check.
- **Request Body:**
  ```json
  {
    "participantLimit": 5,
    "revealAt": "2026-12-25T18:30:00.000Z",
    "adminTimezone": "Asia/Kolkata"
  }
  ```
- **Validation & State Rules:**
  - `participantLimit`: integer `3..100`.
    - In `SETUP`: required; transitions game to `REGISTRATION_OPEN`.
    - In `REGISTRATION_OPEN`: allowed only if `participantLimit >= currentRegisteredCount`. If set equal to `currentRegisteredCount` (and `>= 3`), rejects with `409` or asks admin to set strictly greater than `currentRegisteredCount` unless closing — cleaner rule: **must be strictly `>= currentRegisteredCount` and `>= 3`; if set equal to `currentRegisteredCount`, atomically closes registration and generates assignments in the same transaction!**
    - After `ASSIGNMENTS_GENERATED`: `participantLimit` cannot be modified (`409 PARTICIPANT_LIMIT_LOCKED`).
  - `revealAt`: valid ISO 8601 UTC timestamp; must be in the future relative to `serverUtcNow` when configuring in `SETUP` or `REGISTRATION_OPEN` (and valid timestamp when adjusting reveal time).
  - `adminTimezone`: valid IANA timezone identifier (validated via `Intl.DateTimeFormat`).
- **Success Response `200 OK`:** Updated admin game summary.
- **Error Responses:** `400 VALIDATION_ERROR`, `401 ADMIN_UNAUTHORIZED`, `403 CSRF_REJECTED`, `409 PARTICIPANT_LIMIT_LOCKED`, `409 INVALID_PARTICIPANT_LIMIT`.

---

### 4.5 `POST /api/admin/game/reset`
Performs an explicit, confirmation-gated, transactional full game reset.
- **Auth:** Admin session cookie + CSRF Origin check.
- **Request Body:**
  ```json
  {
    "confirmReset": true,
    "confirmationPhrase": "RESET CHRISTMAS WONDERLAND"
  }
  ```
- **Rules:**
  - Rejects with `400 CONFIRMATION_REQUIRED` if `confirmReset !== true` or `confirmationPhrase !== "RESET CHRISTMAS WONDERLAND"`.
  - Atomically deletes all contributions/messages, assignments, and participants of the active game, marks the prior game `RESET` with `resetAt = NOW()`, and creates a fresh `SETUP` game.
- **Success Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "previousGameId": "b1f0d934-...",
      "newGameId": "f92c1104-...",
      "status": "SETUP",
      "resetAt": "2026-12-26T09:00:00.000Z"
    }
  }
  ```
- **Error Responses:** `400 CONFIRMATION_REQUIRED`, `401 ADMIN_UNAUTHORIZED`, `403 CSRF_REJECTED`, `500 RESET_FAILED` (guaranteed full rollback).

---

## 5. Authorization & Privacy Summary Matrix

| Endpoint | Role | Exposes Assignments? | Exposes Messages? | Rate Limited? |
|---|---|---|---|---|
| `GET /api/health` | Public | Never | Never | No |
| `GET /api/game/status` | Public | Never | Never | Light |
| `GET /api/ornaments/designs` | Public | Never | Never | Light |
| `GET /api/tree/ornaments` | Public | Never (recipient name only) | Never | Light |
| `POST /api/participants/register` | Public | Never | Never | Yes |
| `POST /api/participants/identify` | Public | Never | Never | Yes |
| `GET /api/participants/assignment` | Named Participant | Own child ONLY | Never | Yes |
| `GET /api/contributions/me` | Named Participant | Own child ONLY | Own outgoing draft ONLY | Yes |
| `POST / PATCH /api/contributions` | Named Participant | Own child ONLY | Own outgoing note ONLY | Yes |
| `GET /api/ornaments/:id/open` | Recipient Participant | Never (alias only) | Own incoming note ONLY, after `revealAt` | Yes |
| `POST /api/admin/login` | Admin | Never | Never | Strict (5/15m) |
| `POST /api/admin/logout` | Admin | Never | Never | Light |
| `GET /api/admin/game` | Admin | Never | Never | Light |
| `POST /api/admin/game/configure` | Admin | Never | Never | Light |
| `POST /api/admin/game/reset` | Admin | Never (purges all) | Never (purges all) | Yes |
