# DEPLOYMENT_GUIDE.md — Christmas Wonderland

**Project:** Christmas Wonderland  
**Document Status:** Production Verified & Live Deployed (2026-12-18)  
**Live Production URL:** https://christmas-wonderland-seven.vercel.app  
**Host Admin Portal:** https://christmas-wonderland-seven.vercel.app/admin/login  
**Managed PostgreSQL:** Neon Project `ChristmasProject` (`wandering-dream-04141191`, Organization `org-crimson-leaf-19534044`, Branch `production`)  
**Hosting Platform:** Vercel (`christmas19/christmas-wonderland`)

---

## 1. Recommended Production Topology

To maintain simplicity, reliability, and low operational overhead for a private-group Christmas event (per `MASTER_BUILD_PROMPT.md` Section 9 & 21):

| Component | Recommended Platform | Purpose |
|---|---|---|
| **Web & API Hosting** | Vercel (or equivalent Node.js Next.js host) | Serves Next.js frontend, SSR pages, static 3D/ornament assets, and `/api/*` route handlers over automatic HTTPS. |
| **PostgreSQL Database** | Neon PostgreSQL (or Supabase / RDS managed PostgreSQL 15+) | ACID relational storage, connection pooling (`DATABASE_URL` pooled + `DIRECT_URL` unpooled for Prisma migrations), automated daily snapshots. |
| **Secrets Management** | Hosting Provider Encrypted Environment Variables | Stores DB credentials, session signing secret, and admin bootstrap hash — never committed to Git. |

---

## 2. Production Environment Variables (`.env.example`)

See `.env.example` for the template. All real production credentials are stored strictly in Vercel Encrypted Secrets and never committed to Git.

| Variable | Required | Scope | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | Server | Pooled PostgreSQL connection string (`postgresql://...?sslmode=require`) |
| `DIRECT_URL` | Yes (Migrations) | Server / CLI | Direct (non-pooled) PostgreSQL connection string for `prisma migrate deploy` |
| `TEST_DATABASE_URL` | Dev/CI Only | Test Runner | Dedicated isolated PostgreSQL database strictly for automated tests |
| `APP_URL` | Yes | Server & Client | Canonical public origin (e.g., `https://christmas-wonderland.example.com`) used for CSRF origin validation and shareable game links |
| `NODE_ENV` | Yes | Runtime | `development`, `test`, or `production` |
| `ADMIN_USERNAME` | Bootstrap Only | Seed CLI | Initial administrator login username (default: `admin`) |
| `ADMIN_PASSWORD_HASH` | Recommended | Seed CLI | Pre-computed Argon2id PHC hash for secure non-plaintext administrator provisioning |
| `ADMIN_SESSION_TTL_HOURS` | Optional | Server | Administrator cookie lifetime in hours (default: `12`) |
| `LOG_LEVEL` | Optional | Server | Structured log verbosity (`info` in production, `debug` in development) |

---

## 3. Verified Production Deployment Workflow (Executed 2026-12-18)

1. **Provision Managed PostgreSQL:** Create production PostgreSQL instance with TLS (`sslmode=require`) and automated daily backups + point-in-time recovery (PITR).
2. **Configure Secrets:** Set `DATABASE_URL`, `DIRECT_URL`, `APP_URL`, and `NODE_ENV=production` in the hosting provider's encrypted environment settings.
3. **Run Database Migrations:** Execute `npx prisma migrate deploy` using `DIRECT_URL` before routing live traffic.
4. **Seed Ornament Catalogue & Initial Admin Securely:**
   - Generate an Argon2id password hash locally via a dedicated CLI script (`npm run admin:hash-password`) without storing plaintext passwords in shell history or source code.
   - Run `npx prisma db seed` (or dedicated `npm run admin:bootstrap`) with `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` to seed the 8 ornament designs, initial `SETUP` game, and initial administrator record.
5. **Production Build & Deploy:** Execute `npm run build` and deploy to Vercel/Next.js host with HTTPS enforced and HSTS enabled.
6. **Post-Deploy Verification:**
   - Verify `GET /api/health` returns `200 OK` (`database: "connected"`).
   - Verify `/` renders the 3D Christmas Wonderland over HTTPS.
   - Verify `/admin/login` authenticates and rejects invalid credentials cleanly.
   - Verify unauthenticated `/admin` and `/api/admin/game` return `401` / redirect.

---

## 4. Logging, Backups & Recovery Strategy *(Operationalized in Phase 13)*

- **Production Logging:** Structured JSON logs to stdout (captured by hosting platform). Strict redaction list prevents logging passwords, `Cookie`/`Set-Cookie` headers, `X-Participant-Name` abuse dumps, `messageContent`, or `DATABASE_URL`.
- **Database Backups:** Managed PostgreSQL daily automated snapshots (minimum 7-day retention) plus pre-event manual snapshot before administrator opens registration.
- **Recovery Runbook:**
  - *Accidental misconfiguration before registration closes:* Administrator adjusts reveal time or participant count via `/admin` without resetting.
  - *Corrupted/failed deployment:* Roll back hosting deployment to previous immutable build; database migrations follow additive-first forward compatibility.
  - *Catastrophic DB loss:* Restore latest Neon/PostgreSQL point-in-time snapshot, verify `GET /api/health`, and confirm active game state via `/admin`.

---

## 5. Local Development Prerequisites (Upcoming Phase 1)

During Phase 0 inspection, Node.js `v22.14.0`, npm `10.9.2`, and Git `2.49.0` were verified installed locally; `psql` and `docker` were not detected on `PATH`. Before starting **Phase 1 Feature F1.3 (Database Connectivity)**, one of the following must be available locally:
- **Option A (Recommended):** A free Neon PostgreSQL development database URL placed in local `.env` (gitignored).
- **Option B:** Local PostgreSQL 16 installed on Windows with a dedicated `christmas_wonderland_dev` and `christmas_wonderland_test` database.
