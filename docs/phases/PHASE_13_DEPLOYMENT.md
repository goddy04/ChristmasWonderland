# PHASE_13_DEPLOYMENT.md — Deployment and Production Configuration

**Phase:** Phase 13 – Deployment and Production Configuration  
**Phase Status:** Completed – Live Deployed (2026-12-18)  
**Feature Included:** `F13.1` (`feature/production-deployment-config`)  
**Live Production URL:** https://christmas-wonderland-seven.vercel.app  
**Host Admin Login:** https://christmas-wonderland-seven.vercel.app/admin/login  
**Neon Project Console:** https://console.neon.tech/app/projects/wandering-dream-04141191/

---

## 1. Live Production Infrastructure

- **Frontend & API Hosting:** Vercel (`christmas19/christmas-wonderland`) over enforced HTTPS + HSTS (`max-age=63072000; includeSubDomains; preload`) with hardened CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **Managed PostgreSQL:** Neon project `ChristmasProject` (`wandering-dream-04141191`, org `org-crimson-leaf-19534044`, branch `production`, region `ap-southeast-1`), migrated via `prisma migrate deploy` and seeded with all 8 luxury ornament designs + initial `SETUP` game.
- **Administrator Account:** Provisioned directly in Neon using Argon2id password hashing (`username: "admin"`, zero plaintext credentials stored in Git or logs).
- **Environment Hardening:**
  - `src/lib/config/env.ts` supports explicit `APP_URL` and automatic `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` fallback.
  - `package.json` includes `"postinstall": "prisma generate"`.
  - `.gitignore` & `.vercelignore` strictly exclude `.env`, `.env.*`, `.vercel/`, `.neon`, `.pgdata/`, and test artifacts.

---

## 2. Live Production Smoke Checks (2026-12-18)

- `GET https://christmas-wonderland-seven.vercel.app/` → **200 OK** (publicly accessible, full CSP & HSTS headers)
- `GET https://christmas-wonderland-seven.vercel.app/api/health` → **200 OK** (`status: "healthy"`, `database: "connected"`)
- `GET https://christmas-wonderland-seven.vercel.app/api/game/status` → **200 OK** (`status: "SETUP"`)
- `GET https://christmas-wonderland-seven.vercel.app/api/ornaments/designs` → **200 OK** (8 active luxury designs)
- `GET https://christmas-wonderland-seven.vercel.app/admin` (unauthenticated) → **307 Redirect** to `/admin/login`
- `POST /api/admin/login` → `GET /api/admin/game` → `POST /api/admin/logout` → **200 OK** end-to-end verified on live HTTPS production!
