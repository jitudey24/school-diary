# 04 — System Architecture

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-24

---

## 1. Architecture Style

**Two-tier service architecture with a layered backend:**

- **Frontend:** Next.js (App Router) — presentation only.
- **Backend:** Express.js REST API — sole owner of business rules, authorization, and data access.
- **Database:** MongoDB via Mongoose.
- **Auth:** Better Auth — owns credentials/sessions; Express validates every request.

```
┌──────────────────────────────────────────────────────────────┐
│  Browser                                                     │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ Next.js App (App Router)                               │  │
│  │  • Server Components (initial render)                  │  │
│  │  • Client Components (interactive)                     │  │
│  │  • Typed API client (fetch wrapper)                    │  │
│  │  • UI gating by capability  ← COSMETIC ONLY            │  │
│  └───────────────────────────┬────────────────────────────┘  │
└──────────────────────────────┼───────────────────────────────┘
                               │ HTTPS · httpOnly session cookie
                               ▼
┌──────────────────────────────────────────────────────────────┐
│  Express API  (Node.js)                                      │
│                                                              │
│  1. Global middleware: helmet · cors · rate-limit · json     │
│  2. Auth middleware:  Better Auth session resolution         │
│  3. RBAC middleware:  requireRole / requireCapability        │
│  4. Validation:       Zod schema per route                   │
│  5. Controller:       HTTP concerns (status, res shape)      │
│  6. Service:          business rules + SCOPED QUERIES  ◄─┐   │
│  7. Repository:       Mongoose data access           ◄───┤   │
│  8. Error handler:    unified JSON envelope               │   │
│                                              ▲            │   │
│                                              └─ parent/   │   │
│                                                 teacher   │   │
│                                                 scoping   │   │
└──────────────────────────────┬───────────────────────────────┘
                               │
              ┌────────────────┴────────────────┐
              ▼                                 ▼
        MongoDB (Mongoose)               Better Auth stores
        app data collections             users · sessions ·
                                         accounts · verifications
```

---

## 2. Why This Split

| Decision                                          | Rationale                                                                                           |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Separate Express API (not Next.js route handlers) | Brief mandates Express; keeps business logic framework-agnostic and independently testable/scalable |
| Authorization in Express only                     | Single enforcement point; frontend cannot bypass (BR-01)                                            |
| Service layer owns scoping                        | Controllers stay thin; scoping logic is reusable and unit-testable                                  |
| Repository layer wraps Mongoose                   | Services testable with in-memory repos; query rules centralized                                     |
| Zod at the boundary                               | One schema = validation + inferred TS types; no `any` enters the service                            |
| Cookie sessions (Better Auth)                     | httpOnly cookies are not readable by JS → XSS cannot steal tokens                                   |

---

## 3. Request Lifecycle (protected endpoint)

Example: `POST /api/v1/attendance/mark`

```
1.  Browser sends POST with session cookie + JSON body
2.  Global middleware (helmet, cors, rate-limit, json parse)
3.  authGuard:
      - betterAuth.api.getSession({ headers }) → session | null
      - null → 401 { error: "UNAUTHENTICATED" }
      - attaches req.user = { id, role, email, ... }
4.  requireCapability("attendance:mark")
      - capability map lookup for req.user.role → denied → 403
5.  validateBody(attendanceMarkSchema)   // Zod
      - failure → 422 with field errors
6.  controller:
      - parses validated input, calls service
7.  service:
      - loads assignedSectionIds for teacher (or admin bypass)
      - INTERSECTS payload sectionId with allowed set → empty → 403
      - business rules (roster membership, date window, holiday check)
      - repository.upsertAttendance(...)   // unique (studentId, date)
8.  audit log write (mutation action)
9.  controller responds 200 { data: ... }
10. On any thrown error → errorMiddleware → unified envelope
```

**Parent example (isolation in action):** `GET /api/v1/attendance?studentId=S123`

```
authGuard            → session ok (role: parent)
requireCapability("attendance:read:linked") → ok
controller           → calls service.listAttendance(requester, { studentId: "S123" })
service              → linkedIds = links.find({ userId }).map(studentId)
                       "S123" ∉ linkedIds  →  throw ForbiddenError
response             → 403 { error: "FORBIDDEN" }   // never 200, never 404
```

---

## 4. Backend Module Map

Each domain is a **vertical slice**: routes → controller → service → repository → zod schema.

| Module          | Owns                                                                     | Key rules                                 |
| --------------- | ------------------------------------------------------------------------ | ----------------------------------------- |
| `auth`          | Better Auth integration, login/logout/session endpoints, password policy | Session resolution, rate limits           |
| `users`         | User accounts (admin CRUD), role changes, deactivation                   | `users:manage`, audit                     |
| `students`      | Student CRUD, guardian links, search, CSV export                         | Guardian link integrity (FR-STU-05/06)    |
| `classes`       | Classes, sections, teacher assignments, rosters                          | `classes:manage`, assignment uniqueness   |
| `teachers`      | Teacher records                                                          | Linked to user accounts                   |
| `diary`         | Daily diary entries (draft/publish)                                      | Section scoping; unique (sectionId, date) |
| `attendance`    | Marking, queries, reports, reopen                                        | Unique (studentId, date); date window     |
| `leave`         | Requests, approval workflow, notifications                               | Overlap check; status machine             |
| `homework`      | CRUD, per-student status (Phase 2)                                       | Section scoping                           |
| `planner`       | Planner entries + personal items (Phase 2)                               | Section vs self scoping                   |
| `exams`         | Exams, subjects, marks, publish (Phase 2)                                | Publish gating (FR-EXM-05)                |
| `activities`    | Activities, enrollment, participation (Phase 2)                          | Coordinator ownership; capacity           |
| `notifications` | In-app notifications, read state (Phase 2)                               | Server-side recipient computation         |
| `dashboards`    | Role-specific aggregation endpoints (Phase 2)                            | Same scope guards as detail endpoints     |
| `reports`       | Aggregations for exports                                                 | Read-only; scoped                         |

Cross-cutting (shared): `middleware/` (auth, rbac, validate, rateLimit, error), `lib/` (logger, pagination, ApiError, **audit recorder**), `config/` (env).

---

## 5. Frontend Architecture

```
Next.js App Router
├── Route groups per role: (admin) (teacher) (student) (parent) (coordinator)
├── Server Components fetch initial data via API client (cookie forwarded)
├── Client Components for interactive forms (attendance grid, editors)
├── Capability context (usePermissions) → cosmetic UI gating
└── Shared UI: shadcn/ui + Tailwind design tokens
```

- **Data flow:** UI → typed API client (`lib/api.ts`) → Express. No direct DB access from Next.js.
- **Auth pages:** `/login`, `/forgot-password` are public; everything else behind role layout guards (redirect only — real enforcement is in Express).
- **Error handling:** API client normalizes the error envelope → toast + form field errors.

Details: [`07-FRONTEND-STRUCTURE.md`](./07-FRONTEND-STRUCTURE.md).

---

## 6. Cross-Cutting Concerns

### 6.1 Error Handling

Unified envelope (see `06-API-DOCUMENTATION.md` §Error Model): `{ error: { code, message, details? } }`. Codes: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_FAILED`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL`. Stack traces never leave the server in production.

### 6.2 Logging

Structured JSON logs (pino): request id, method, path, user id, role, status, duration. Passwords/tokens never logged.

### 6.3 Audit

`auditLogs` collection for: login success/failure, role change, student create/archive, guardian link/unlink, diary publish, attendance reopen, leave decision, result publish. Written via `audit.record()` fire-and-forget with failure logging.

### 6.4 Validation

Zod schemas colocated with each module (`module/schemas/*.ts`). Route middleware validates `params`, `query`, `body`. Service layer re-validates cross-record rules (existence, ownership, overlap) — schema validation alone is insufficient.

### 6.5 Pagination & Lists

Cursor or page/limit pagination (`?page=1&limit=20`, max 100). Lists always filtered by scope **before** pagination so counts cannot leak totals of unscoped data.

### 6.6 Concurrency

- Attendance: `findOneAndUpdate` upsert with unique index.
- Result marks: version-less last-write-wins within allowed window; publish freezes edits.
- Leave overlap: checked inside a transaction-like flow (find + insert with unique partial index on overlapping ranges is impractical → service-level check + `409`; accepted residual race is documented).

---

## 7. Environment & Configuration

| Var                   | Purpose                     |
| --------------------- | --------------------------- |
| `MONGODB_URI`         | DB connection               |
| `BETTER_AUTH_SECRET`  | Auth signing secret         |
| `BETTER_AUTH_URL`     | Public base URL             |
| `NEXT_PUBLIC_API_URL` | API base for browser        |
| `API_PORT`            | Express port (default 4000) |
| `SCHOOL_TIMEZONE`     | e.g. `Asia/Kolkata` (Q-13)  |
| `RATE_LIMIT_*`        | Throttling knobs            |
| `LOG_LEVEL`           | Logging verbosity           |

No secrets in code; validated at boot with Zod env schema (fail fast).

---

## 8. Deployment Topology (summary)

```
Internet → CDN/Static (Next.js)  ─┐
                                  ├→  VPS/Container host
Internet → Express API ───────────┘        │
                                           ▼
                                    MongoDB (managed or self-hosted)
                                    Daily backups → object storage
```

Details: [`13-DEPLOYMENT-GUIDE.md`](./13-DEPLOYMENT-GUIDE.md).

---

## 9. Architecture Decision Records (ADR-001 … ADR-006)

| ADR     | Decision                                                                  | Status                           |
| ------- | ------------------------------------------------------------------------- | -------------------------------- |
| ADR-001 | Separate Express API from Next.js frontend                                | Approved (brief)                 |
| ADR-002 | Cookie sessions via Better Auth, validated per request in Express         | Approved (brief)                 |
| ADR-003 | Capability-based RBAC with per-role data scopes                           | Proposed                         |
| ADR-004 | Guardian scoping resolved live from DB per request (not JWT claims)       | Proposed — **required by BR-01** |
| ADR-005 | Soft-delete (archive) for students/classes/teachers; no hard delete in UI | Proposed                         |
| ADR-006 | In-app notifications only in v1 (Q-06)                                    | Pending Q-06                     |
