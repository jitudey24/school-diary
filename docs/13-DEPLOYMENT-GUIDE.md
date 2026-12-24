# 13 — Deployment Guide

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-24

---

## 1. Environments

| Env            | URL (example)                  | Purpose                            | Data               |
| -------------- | ------------------------------ | ---------------------------------- | ------------------ |
| **local**      | `localhost:3000` / `:4000`     | Development                        | Seed data          |
| **CI**         | ephemeral                      | Automated tests                    | Synthetic fixtures |
| **staging**    | `staging.school-diary.example` | Pre-release verification, E2E, UAT | Anonymized copy    |
| **production** | `app.school-diary.example`     | Live school                        | Real data          |

Parity rule: staging mirrors production topology (same process layout, same env var set).

---

## 2. Topology

```
                    ┌─────────────────────────────── Internet ──────────────────────────────┐
                    │                                                                       │
                    ▼                                                                       ▼
        ┌───────────────────────┐                                                ┌──────────────────┐
        │ Reverse proxy (nginx/ │  HTTPS + static                            HTTPS  │ MongoDB          │
        │ Caddy)                │ ─────────────► Next.js (node, port 3000)           │ (managed or      │
        │  /        → web       │               Express (node, port 4000) ──────────►│  self-hosted)    │
        │  /api     → api       │                                                │  + auth DB       │
        └───────────────────────┘                                                └────────┬─────────┘
                                                                                          │ nightly │
                                                                                          ▼         ▼
                                                                                  backup bucket (30 days)
```

**Host options (either, pending decision Q-20):**

- **A (proposed):** single VPS (Docker Compose: caddy + web + api + mongo) — simple, cost-effective for one school.
- **B:** managed PaaS (web on Vercel/Render, API on Render/Railway, DB on MongoDB Atlas).

---

## 3. Application Build & Run

| Step       | Command (illustrative — no scripts exist yet)                                 |
| ---------- | ----------------------------------------------------------------------------- |
| Install    | `npm install` (workspace root)                                                |
| Build      | `npm run build` (typecheck + next build + tsc for API)                        |
| Start API  | `node api/dist/index.js` (behind process manager)                             |
| Start Web  | `node web/.next/standalone` or `next start`                                   |
| Migrations | none — Mongoose `ensureIndexes()` on boot; seed via `npm run seed` (dev only) |

**Process management:** PM2 or Docker `restart: unless-stopped` for both apps.

---

## 4. Configuration (production)

| Variable                                  | Production value guidance                                |
| ----------------------------------------- | -------------------------------------------------------- |
| `NODE_ENV`                                | `production`                                             |
| `MONGODB_URI`                             | SRV connection string w/ dedicated user, least privilege |
| `BETTER_AUTH_SECRET`                      | 32+ random chars, vault-managed                          |
| `BETTER_AUTH_URL` / `NEXT_PUBLIC_API_URL` | canonical HTTPS URLs                                     |
| `CORS_ORIGINS`                            | exact web origin (no wildcard)                           |
| `SCHOOL_TIMEZONE`                         | school's IANA tz (Q-13)                                  |
| `LOG_LEVEL`                               | `info`                                                   |
| Rate limits                               | tuned (08 §10)                                           |

- Secrets injected via environment (Compose `env_file` / platform secrets) — **never committed**.
- `.env.example` is the documented template; real `.env` git-ignored.

---

## 5. CI/CD Pipeline

```
PR opened
  ├─ lint + typecheck
  ├─ unit tests
  ├─ integration tests (ephemeral Mongo)
  ├─ security suites (parent/teacher/student/coordinator escape)  ◄─ BLOCKER
  └─ build (next build + tsc)
        │ all green
        ▼
Merge to main
  ├─ full test suite again
  ├─ build images / artifacts
  └─ deploy → staging
        ▼
Staging verification: E2E (Playwright) + smoke checklist
        ▼
Manual approval → deploy → production (rolling or stop-start)
        ▼
Post-deploy smoke: /health, login, attendance read, parent dashboard
```

- **Security suites failing = deploy blocked.** No exceptions.
- Rollback: redeploy previous artifact/image tag; DB changes are index-additive only (backward compatible).
- Hotfix path: same gates, expedited approval.

---

## 6. Database Operations

| Task          | Procedure                                                           |
| ------------- | ------------------------------------------------------------------- |
| Backup        | `mongodump` nightly → object storage, **30-day retention** (NFR-15) |
| Restore drill | Quarterly: restore to staging, verify counts (§7)                   |
| Index changes | Additive; created on boot via `ensureIndexes()`                     |
| Monitoring    | Connection count, replication lag (if replica set), disk usage      |
| Access        | App user: readWrite on app DB only; no admin from app               |

---

## 7. Restore Drill Checklist (NFR-15)

1. Pick a backup from ≥ 7 days ago.
2. Restore into staging.
3. Verify: user counts, student counts, attendance date range, guardian links.
4. Login as seeded parent → linked children visible.
5. Record duration + findings in ops log.

---

## 8. Monitoring, Logging, Alerting

| Signal             | Tool (proposed)                          |
| ------------------ | ---------------------------------------- |
| Uptime `/health`   | UptimeRobot/BetterStack (5-min interval) |
| Logs               | pino JSON → stdout → Loki/Cloud logging  |
| Errors             | Sentry (web + api) — sourcemaps uploaded |
| Metrics (optional) | `/metrics` prometheus endpoint later     |

**Alerts:** endpoint down > 5 min · error rate spike · failed-login burst · backup failure · disk > 85%.

---

## 9. Security Hardening (server)

- [ ] HTTPS only (ACME/Let's Encrypt), HSTS header
- [ ] Firewall: only 80/443 public; DB port private
- [ ] OS/user updates; auto-reboot window outside school hours
- [ ] SSH key-only access; fail2ban
- [ ] Reverse proxy: body size limit, basic bot filtering
- [ ] `helmet` + CORS allowlist verified post-deploy
- [ ] Dependency audit (`npm audit`) in CI
- [ ] Secrets rotated on staff departure

---

## 10. Scaling Outlook

| Stage                 | Action                                                              |
| --------------------- | ------------------------------------------------------------------- |
| 1 school (< 2k users) | Single VPS sufficient; vertical upgrade first                       |
| Growth                | Add replica set; read secondary for reports                         |
| Web tier              | Horizontal stateless replicas behind proxy (sessions in DB)         |
| API tier              | Horizontal replicas; sticky not required (cookie sessions in Mongo) |
| DB                    | Shard only if > 10M attendance docs (years away)                    |

---

## 11. Incident Runbook (top 5)

| Incident                                            | Steps                                                                                                                                              |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site down                                           | Check `/health` → container status → logs → restart failed service → escalate                                                                      |
| Login failures spike                                | Check rate limiter status; verify `BETTER_AUTH_SECRET` unchanged; check DB                                                                         |
| Data reported wrong (e.g., parent sees other child) | **P0 security incident**: disable affected endpoint, preserve logs, root-cause scope resolver, add regression test, deploy fix, notify stakeholder |
| DB full/disk alert                                  | Verify backups running; archive `auditLogs`/`notifications` per rotation; grow disk                                                                |
| Bad deploy                                          | Rollback to previous artifact; verify smoke; post-mortem                                                                                           |

---

## 12. Go-Live Checklist

- [ ] All Phase 1 acceptance criteria met (11 §3–4)
- [ ] Security suites green in staging
- [ ] Real school data import (students/guardians) verified by admin
- [ ] Admin + 2 pilot teachers trained; parent announcement sent
- [ ] Backups configured + restore drill done
- [ ] Monitoring + alerts live
- [ ] DNS/HTTPS verified; CORS verified from production origin
- [ ] Rollback plan tested
- [ ] Documentation matches deployment (this file + README)
