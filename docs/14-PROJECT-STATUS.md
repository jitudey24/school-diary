# 14 — Project Status

**Project:** School Diary
**Last updated:** 2026-12-27

---

## 1. Current Status

| Aspect                 | Status                                                                     |
| ---------------------- | -------------------------------------------------------------------------- |
| Phase                  | **Phase 1A complete — Phase 1B approved and in progress**     |
| Documentation          | ✅ All 16 documents complete; updated alongside Phase 1A (06/07/08/11/14)  |
| Application code       | ✅ Phase 1A backend (auth/RBAC/scope + 6 modules) + admin frontend built  |
| Tests                  | ✅ 59/59 passing (local mongod **and** Atlas `school_diary_test`)          |
| Dependencies installed | ✅ npm workspaces (`api`, `web`) — `npm audit`: **0 vulnerabilities**      |
| Next step              | Review Phase 1A → approval → Phase 1B per `11-IMPLEMENTATION-ROADMAP.md`   |

### Phase 0 Acceptance Criteria (AC-0) — result

| #   | Criterion                                                     | Result                                                                                                     |
| --- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | `GET /health` returns `{ status: "ok", db: "up" }`            | ✅ Verified live (200; MongoDB connected)                                                                  |
| 2   | Better Auth login flow (`sign-in` sets cookie, `get-session`) | ✅ **Delivered in Phase 1A** (D-09): curl + browser E2E sign-in sets httpOnly session cookie (2026-12-25)   |
| 3   | Sample protected route returns 401/200                        | ✅ **Delivered in Phase 1A**: `GET /api/v1/me` → 401 without cookie, 200 with cookie                         |
| 4   | Checks green: lint + typecheck (+ smoke)                      | ✅ `npm run lint`, `npm run typecheck`, `npm run format:check`, API `build`, health smoke — all exit 0     |
| 5   | No business modules yet — infrastructure only                 | ✅ Historical Phase 0 state; superseded by Phase 1A (modules now intentionally present)                      |

> Criteria 2–3 moved to Phase 1A per D-09 and are now verified — the AC-0 deferral is closed.

### Phase 1A Acceptance Criteria (AC-1A) — result (2026-12-25)

| #   | Criterion                                                                 | Result                                                                                                        |
| --- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1   | Provisioning chain: user → teacher → class → section → student → guardian | ✅ Chain works end-to-end (integration tests + idempotent dev seed); all admin pages verified rendering live data in browser E2E — full manual click-through deferred to UAT |
| 2   | Duplicate admissionNo / email / assignment → `409`                        | ✅ Covered by integration tests                                                                                |
| 3   | Teacher sees only assigned sections                                       | ✅ Seeded scope test proves `resolveAssignedSectionIds` filtering                                               |
| 4   | Parent-escape: linked student readable, unlinked ID → `403`               | ✅ Security suite (phase1a) — never 404, never partial data                                                     |
| 5   | Unlink → next request `403`                                               | ✅ Live-link test in security suite                                                                             |
| 6   | Archive: out of active rosters, kept in history                           | ✅ Integration-tested archive flow                                                                              |
| 7   | Scope-resolver unit tests ≥ 90% branch coverage                           | ✅ `src/lib/scope.ts` **93.9%** branches (31/33)                                                               |
| 8   | Every mutation writes an audit row                                        | ✅ Verified in integration tests (incl. audit step in assignment flow)                                          |

### Documentation deliverables (16 files)

| #   | File                                 | Status           |
| --- | ------------------------------------ | ---------------- |
| 1   | `docs/01-PROJECT-OVERVIEW.md`        | ✅ Complete      |
| 2   | `docs/02-REQUIREMENTS.md`            | ✅ Complete      |
| 3   | `docs/03-USER-ROLES-PERMISSIONS.md`  | ✅ Complete      |
| 4   | `docs/04-SYSTEM-ARCHITECTURE.md`     | ✅ Complete      |
| 5   | `docs/05-DATABASE-DESIGN.md`         | ✅ Complete      |
| 6   | `docs/06-API-DOCUMENTATION.md`       | ✅ Complete      |
| 7   | `docs/07-FRONTEND-STRUCTURE.md`      | ✅ Complete      |
| 8   | `docs/08-BACKEND-STRUCTURE.md`       | ✅ Complete      |
| 9   | `docs/09-UI-UX-GUIDELINES.md`        | ✅ Complete      |
| 10  | `docs/10-AUTHENTICATION-SECURITY.md` | ✅ Complete      |
| 11  | `docs/11-IMPLEMENTATION-ROADMAP.md`  | ✅ Complete      |
| 12  | `docs/12-TESTING-STRATEGY.md`        | ✅ Complete      |
| 13  | `docs/13-DEPLOYMENT-GUIDE.md`        | ✅ Complete      |
| 14  | `docs/14-PROJECT-STATUS.md`          | ✅ This document |
| 15  | `README.md`                          | ✅ Complete      |
| 16  | `AGENTS.md`                          | ✅ Complete      |

### Phase 0 code deliverables (infrastructure only)

| Area             | Files                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Root workspace   | `package.json` (workspaces + dev scripts), `.gitignore`, `.prettierrc`, `.prettierignore`                                      |
| API — config     | `api/package.json`, `api/tsconfig.json`, `api/tsconfig.build.json`, `api/eslint.config.mjs`, `api/.env.example`                |
| API — source     | `src/index.ts`, `src/app.ts`, `src/config/{env,constants}.ts`, `src/lib/{logger,errors}.ts`, `src/db/connection.ts`            |
| API — middleware | `src/middleware/{requestContext,errorHandler,notFound}.ts`, `src/routes/health.ts`, `src/types/express.d.ts`                   |
| Web — scaffold   | `web/package.json`, `web/tsconfig.json`, `web/next.config.ts`, `web/eslint.config.mjs`, `web/components.json`, `web/AGENTS.md` |
| Web — source     | `web/src/app/{layout,page}.tsx`, `web/src/app/globals.css`, `web/src/components/ui/button.tsx`, `web/src/lib/utils.ts`         |

### Phase 1A code deliverables

| Area                | Delivered                                                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth / RBAC         | `modules/auth/` (Better Auth config, lazy `getAuth()`, role access-control), `middleware/authGuard.ts`, `middleware/requireCapability.ts`                                      |
| Scope (BR-01)       | `lib/scope.ts` — `resolveLinkedStudentIds`, `resolveAssignedSectionIds`, actor hydration + unit tests (93.9% branch coverage)                                                  |
| Domain modules      | `modules/{users,teachers,classes,students,guardians,audit}/` — routes → controller → service → repository → schemas, Zod-validated, audited                                     |
| Seed                | `api/scripts/seed-dev.ts` — idempotent dev seed (5 roles, class/section, students, guardian links)                                                                            |
| Frontend data layer | `web/src/lib/{api,types,auth-client,capabilities,schemas,session}.ts` — one typed API client, `ApiError`, server role gate                                                     |
| Frontend shell      | `web/src/proxy.ts` (cookie redirect), `AppShell` (responsive sidebar/drawer/topbar), `PermissionGate` (cosmetic), `app/error.tsx` boundary                                     |
| Frontend routes     | `(public)/login`, `(admin)/admin/*` (dashboard, users, students incl. guardians, classes, teachers, audit-logs), role layouts + dashboards for teacher/student/parent/coordinator, `app/page.tsx` role redirect, `api/export/students` CSV proxy |

---

## 2. Business Decisions (Q-01 … Q-20)

The registration workflow in Q-01 was approved on 2026-12-27. Other pending questions remain subject to approval.

| Q    | Topic                                                    | Affects                  | Proposed default                                  | Status                |
| ---- | -------------------------------------------------------- | ------------------------ | ------------------------------------------------- | --------------------- |
| Q-01 | Account provisioning and registration                    | FR-AUTH-01               | Student self-signup; Parent request + Admin verification; staff Admin-provisioned | ✅ resolved (2026-12-27) |
| Q-02 | Email provider for password reset                        | FR-AUTH-05               | SMTP provider; v1 fallback: admin manual reset    | ⏳ pending            |
| Q-03 | Academic year/term data model                            | FR-CLS-05, all schemas   | `academicYear` string field; year mgmt UI Phase 2 | ✅ resolved (2026-12-27) |
| Q-04 | Diary edit-after-publish semantics                       | FR-DIA-03                | Edits allowed, audited, timestamp updated         | ✅ resolved (2026-12-27) |
| Q-05 | Timetable scope                                          | 01 §4.3                  | Out of scope v1; diary subjects free-form         | ⏳ pending            |
| Q-06 | Notification channels (in-app/email/SMS/push)            | FR-NTF, ADR-006          | In-app only in v1                                 | ⏳ pending            |
| Q-07 | Multi-tenancy (one school vs many)                       | whole architecture       | Single school per deployment                      | ✅ resolved (2026-12-27) |
| Q-08 | Attendance freeze window                                 | FR-ATT-02/08             | Edit until 23:59 school time; admin reopen        | ✅ resolved (2026-12-27) |
| Q-09 | Holiday/weekend calendar                                 | FR-ATT-08                | Configurable weekends; holiday list Phase 2       | ✅ resolved (2026-12-27) |
| Q-10 | Leave backdating rules                                   | FR-LEV-08                | Past-date approval: admin only                    | ✅ resolved (2026-12-27) |
| Q-11 | Homework submission model (mark-done vs uploads)         | FR-HW-03/05              | v1 teacher mark-done; submissions deferred        | ⏳ pending            |
| Q-12 | Grading scale & report card format                       | FR-EXM-06/08             | Percentage + admin-configured letter bands        | ⏳ pending            |
| Q-13 | School timezone/locale                                   | NFR-17, dates everywhere | `Asia/Dhaka` for v1                                | ✅ resolved (2026-12-27) |
| Q-14 | Data retention/deletion policy (minors)                  | NFR-19                   | Archive default; audited hard delete on request   | ⏳ pending            |
| Q-15 | Sibling linking: one parent → many children              | FR-STU-05                | Supported (assumed; design already multi-child)   | ⏳ pending            |
| Q-16 | Multi-role users (e.g., teacher who is also coordinator) | 03 §1                    | One role per user                                 | ⏳ pending            |
| Q-17 | Do students get login accounts?                          | 05 §4.5 `userId?`        | Yes, optional login for students                  | ⏳ pending            |
| Q-18 | Repo layout: monorepo (`apps/`) vs separate folders      | 07 §8                    | npm workspaces monorepo                           | ✅ **decided (D-07)** |
| Q-19 | File attachment storage (diary/homework/photos)          | FR-DIA-02, FR-STU-09     | Local disk v1 → object storage later              | ⏳ pending            |
| Q-20 | Hosting target: single VPS (Compose) vs PaaS             | 13 §2                    | Single VPS + Docker Compose                       | ⏳ pending            |

**Additional micro-decision:** password policy (min 8, mixed case + digit) — proposed in `02` §5, pending approval.

---

## 3. Decisions Log (approved)

| ID      | Decision                                                                                                                                                                                                                                                                      | Source           | Date       |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------- |
| D-01    | Tech stack: Next.js + TS, Tailwind/shadcn, Express, MongoDB/Mongoose, Better Auth, Zod, REST `/api/v1`                                                                                                                                                                        | Brief (BR-04)    | 2026-12-24 |
| D-02    | Five roles: admin, teacher, student, parent, coordinator                                                                                                                                                                                                                      | Brief (BR-02)    | 2026-12-24 |
| D-03    | Phase 1 / Phase 2 module split                                                                                                                                                                                                                                                | Brief (BR-03)    | 2026-12-24 |
| D-04    | Parent access enforced at backend API **and** DB query level; frontend gating cosmetic                                                                                                                                                                                        | Brief (BR-01)    | 2026-12-24 |
| D-05    | Documentation before any code                                                                                                                                                                                                                                                 | Brief (BR-05)    | 2026-12-24 |
| ADR-003 | Capability-based RBAC with per-role data scopes                                                                                                                                                                                                                               | Docs review      | 2026-12-24 |
| ADR-004 | Guardian links resolved live from DB per request (never in JWT/cookie)                                                                                                                                                                                                        | Docs review      | 2026-12-24 |
| ADR-005 | Soft-delete/archive for academic records                                                                                                                                                                                                                                      | Docs review      | 2026-12-24 |
| D-06    | Prettier added as repo-wide formatter (tooling, not business)                                                                                                                                                                                                                 | Phase 0          | 2026-12-24 |
| D-07    | **Q-18 resolved:** root-level npm workspaces `web/` + `api/` (no `apps/` folder); shared-schema package deferred to Phase 1A                                                                                                                                                  | User instruction | 2026-12-24 |
| D-08    | Dependency security upgrades during Phase 0: **Mongoose 8 → 9** (critical mongodb-driver CVEs) and **Zod 3 → 4** (GHSA-mrhx-c7xc-m3w5)                                                                                                                                        | `npm audit`      | 2026-12-24 |
| D-09    | Phase 0 scope = user's explicit 11-task list; Better Auth + protected route + CI/test-harness deferred to Phase 1A                                                                                                                                                            | User instruction | 2026-12-24 |
| D-10    | **Project-wide ESM mandate:** `"type": "module"` in root/`api`/`web`; api TS `module/moduleResolution: NodeNext` + explicit `.js` extensions on relative imports; one CJS default-import (`pino-http`) converted to named import; web keeps Next-managed `bundler` resolution | User instruction | 2026-12-25 |

---

## 4. Review Log

### Documentation review (2026-12-24)

| Check                                       | Result      | Notes                                                                                                                                                               |
| ------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Architecture consistency (01/04/07/08)      | ✅ Pass     | Two-tier design consistent; module maps align (04 §4 ↔ 08 §2)                                                                                                       |
| Database ↔ API consistency (05/06)          | ✅ Pass     | All API resources map to collections; scoping table (05 §7.3) matches access rules (06 §9)                                                                          |
| DB relationships verified (05 §2)           | ✅ Pass     | ERD ↔ collection definitions ↔ indexes consistent; unique constraints cover FR-ATT-10, FR-DIA-09, FR-STU-07                                                         |
| API contracts reviewed (06)                 | ✅ Pass     | Envelope/error codes uniform; ~91 endpoints cover all FR IDs; Phase 2 sections marked                                                                               |
| Role permissions audited (03)               | ✅ Pass     | Matrix covers all capabilities; enforcement layers defined                                                                                                          |
| **Guardian data isolation audited (10 §5)** | ✅ Pass     | G-1…G-10 rules + scope resolvers + P-01…P-15 escape tests; BR-01 referenced in 01/03/04/05/06/07/10/12                                                              |
| Missing requirements check (02 §3)          | ✅ Pass     | 15 gaps identified → Q-01…Q-15 (later Q-16…Q-20 added during cross-doc review)                                                                                      |
| Acceptance criteria per phase (11)          | ✅ Pass     | AC-0, AC-1A, AC-1B, AC-2A, AC-2B, AC-FINAL                                                                                                                          |
| Cross-references valid                      | ✅ Pass     | All doc links resolve within `docs/`                                                                                                                                |
| Fixes applied during review                 | ✅ Resolved | (a) `03` §2.2 footnote 3 stray backtick → corrected; (b) `04` §4 module map aligned with `08` §2 — `audit` moved to cross-cutting `lib/`, `dashboards` module added |

### Phase 0 validation (2026-12-24)

| Check                                      | Result  | Evidence                                                                                               |
| ------------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------ |
| Dependencies install (root workspaces)     | ✅ Pass | `npm install` — 500+ packages, lockfile created                                                        |
| `npm audit`                                | ✅ Pass | **0 vulnerabilities** (after Mongoose 9 + Zod 4 upgrades, D-08)                                        |
| Backend dev server                         | ✅ Pass | `npm run dev:api` on :4000                                                                             |
| `GET /health`                              | ✅ Pass | `200 {"status":"ok","db":"up",…}` — live MongoDB connection                                            |
| Error handling (no skip)                   | ✅ Pass | Unknown route → `404 {error:{code:"NOT_FOUND"}}`; malformed JSON → `400 {code:"BAD_REQUEST"}`          |
| Frontend dev server                        | ✅ Pass | `npm run dev:web` — HTTP 200, title `School Diary` (bound to :3001, :3000 occupied by foreign process) |
| Tailwind + shadcn/ui render                | ✅ Pass | `button.tsx` component renders on landing page                                                         |
| ESLint (`npm run lint`)                    | ✅ Pass | Both workspaces, exit 0                                                                                |
| TypeScript (`npm run typecheck`)           | ✅ Pass | Both workspaces, exit 0                                                                                |
| Prettier (`npm run format:check`)          | ✅ Pass | All files match style                                                                                  |
| API production build (`tsc`)               | ✅ Pass | `api/dist/` emitted, exit 0                                                                            |
| Env examples present, no secrets committed | ✅ Pass | `api/.env.example` only; `.gitignore` covers `.env*`                                                   |

### Phase 1A validation (2026-12-25)

| Check                                          | Result  | Evidence                                                                                          |
| ---------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------- |
| API typecheck (`tsc --noEmit`)                 | ✅ Pass | exit 0                                                                                            |
| API lint (ESLint)                              | ✅ Pass | exit 0 (3 unused-var errors found & fixed in this pass)                                           |
| API tests — local mongod                       | ✅ Pass | **59/59** (`vitest run`, `school_diary_test` on localhost)                                        |
| API tests — Atlas                              | ✅ Pass | **59/59** against configured `MONGODB_URI_TEST`                                                   |
| Scope-resolver coverage                        | ✅ Pass | `src/lib/scope.ts` 93.9% branches (31/33) ≥ 90% gate                                              |
| Web typecheck / lint / build                   | ✅ Pass | `tsc` exit 0 · ESLint 0 errors (12 warnings: `react-hooks/incompatible-library` from `watch()`) · `next build` 22 routes, exit 0 |
| Prettier (`npm run format:check`)              | ✅ Pass | repo-wide, exit 0                                                                                 |
| Unauthenticated smoke                          | ✅ Pass | `/`, `/admin/*`, `/teacher`, `/parent/children` → 307 → `/login` without session cookie           |
| Sign-in smoke (curl)                           | ✅ Pass | `POST /api/auth/sign-in/email` → 200 + session cookie; `GET /api/v1/me` → 200 role `admin`        |
| Browser E2E (login → admin)                    | ✅ Pass | `/` → `/login` → sign-in → `/admin` renders live data (3 students / 9 users / 2 teachers), **0 console errors** |
| Role redirect (server-side)                    | ✅ Pass | admin visiting `/teacher` → `/admin`; `/parent/children` → `/admin` (via `requireRole` + `/me`)    |
| Auth init bug (eager Better Auth `init()`)      | ✅ Fix  | lazy `getAuth()` + 503-until-DB-ready + self-heal on rejected `$context` (documented in 08 §8)     |

> **Environment notes:** local mongod (`localhost:27017`, v9.0.4) used for fast iteration; final validation ran against Atlas. Dev seed generated password was displayed once at seed time and is **not stored anywhere** (rotating it = re-run seed with a new `SEED_PASSWORD`). Port 3000 previously held by a foreign dev server has been released — `next start` serves :3000.

---

## 5. Open Items / Next Steps

1. Implement and validate Phase 1B (diary, attendance, leave) against AC-1B.
2. **CI pipeline still open** (roadmap Phase 0 task 6; D-09 absorbed it into Phase 1A but it was not built) — typecheck + lint + test workflow on PR.
3. Resolve remaining non-blocking Q-xx items during the relevant phase.
4. Confirm hosting target (Q-20) before deployment work.
5. UAT: full manual click-through of the provisioning chain (AC-1A criterion 1 is test/seed-verified; every step visible in UI confirmed page-by-page, not yet as one continuous human session).
6. Known lint warnings: 12 × `react-hooks/incompatible-library` from react-hook-form `watch()` — upstream issue, no action required.


## 4. Public entry pages update (2026-12-26)

- Added a public landing page at `/`; visitors can now view the product overview without being redirected to sign-in.
- Added `/register` as an account-access guidance page. It intentionally does not create accounts because FR-AUTH-01 prohibits public self-signup; accounts are provisioned by school administrators (Q-01 remains pending).
- `/login` remains available, and role-protected dashboard routes continue to enforce authentication through the existing proxy and server layouts.


## 6. Phase 1B approvals (2026-12-27)

The user approved the following defaults for Phase 1B:

- Q-03: Keep `academicYear` as a string label (for example `2026-2027`); defer year-management UI to Phase 2.
- Q-07: One school per deployment; no multi-tenancy in v1.
- Q-04: Published diary entries may be edited; edits are audited and update the timestamp.
- Q-08: Attendance is editable until 23:59 in the school timezone; after that only Admin can reopen it.
- Q-09: Weekend days are configurable; holiday calendar is deferred to Phase 2.
- Q-10: Backdated leave requests may only be approved by Admin.
- Q-13: Use `Asia/Dhaka` as the v1 school timezone.

These approvals unblock Phase 1B development. They do not approve deployment or Phase 2 scope.
