# 08 — Backend Structure

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-25
**Runtime:** Node.js 20 LTS · Express 4 · TypeScript · Mongoose 9 · Zod 4 · Better Auth · **ESM everywhere** (`"type": "module"`; TS `module/moduleResolution: NodeNext`; relative imports include the `.js` extension — see AGENTS.md §5)

---

## 1. Design Principles

1. **Vertical slices per domain** — each module owns routes → controller → service → repository → schemas. Cross-module access goes through the service, never another module's repository.
2. **Services own business rules AND data scoping** — controllers stay HTTP-thin; repositories stay dumb.
3. **Scoping is mandatory** — every service method that touches student data takes an `ActorContext` and applies the scope filters from `05-DATABASE-DESIGN.md` §7.
4. **Zod at the edge, Zod at the env** — no unvalidated input anywhere.
5. **Fail loudly at boot** (env validation), **fail safely at runtime** (typed errors → envelope).

---

## 2. Folder Structure

```
api/
├── src/
│   ├── index.ts                     # boot: env → listen → non-blocking db connect (/health db:"down" until ready)
│   ├── app.ts                       # express app assembly (exported for tests)
│   │
│   ├── config/
│   │   ├── env.ts                   # Zod-validated process.env (fail fast)
│   │   └── constants.ts             # enums, limits, error codes
│   │
│   ├── db/
│   │   ├── connection.ts            # mongoose connect/disconnect
│   │   └── indexes.ts               # ensureIndexes on boot
│   │
│   ├── middleware/
│   │   ├── requestContext.ts        # requestId, logger, timing
│   │   ├── rateLimit.ts             # global + strict auth limiter
│   │   ├── authGuard.ts             # better-auth session → req.user   ◄─ step 1
│   │   ├── requireRole.ts           # role gate                        ◄─ step 2
│   │   ├── requireCapability.ts     # capability gate                  ◄─ step 2
│   │   ├── validate.ts              # zod(params/query/body)           ◄─ step 3
│   │   ├── requireSectionScope.ts   # section intersection helper      ◄─ scope
│   │   └── errorHandler.ts          # ApiError → JSON envelope         ◄─ last
│   │
│   ├── lib/
│   │   ├── errors.ts                # ApiError, ForbiddenError, ConflictError…
│   │   ├── logger.ts                # pino (redacts password/token)
│   │   ├── pagination.ts            # page/limit parsing (max 100)
│   │   ├── dates.ts                 # date-only helpers, school timezone
│   │   ├── audit.ts                 # audit.record(actor, action, entity, id)
│   │   └── scope.ts                 # ⭐ resolveLinkedStudentIds / resolveAssignedSectionIds
│   │
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts       # mounts Better Auth handler + /me
│   │   │   ├── better-auth.ts       # betterAuth() config (mongo adapter, role field)
│   │   │   └── password.policy.ts
│   │   ├── users/
│   │   │   ├── users.routes.ts
│   │   │   ├── users.controller.ts
│   │   │   ├── users.service.ts
│   │   │   ├── users.repository.ts
│   │   │   └── users.schemas.ts
│   │   ├── students/                # same 5-file pattern
│   │   ├── classes/                 # classes + sections + teacherAssignments
│   │   ├── teachers/
│   │   ├── diary/
│   │   ├── attendance/
│   │   ├── leave/
│   │   ├── homework/                # Phase 2
│   │   ├── planner/                 # Phase 2
│   │   ├── exams/                   # Phase 2 (exams + examSubjects + results)
│   │   ├── activities/              # Phase 2
│   │   ├── notifications/           # Phase 2
│   │   ├── reports/
│   │   └── dashboards/              # Phase 2 (role-specific aggregation)
│   │
│   ├── routes/
│   │   └── index.ts                 # /api/v1 router: mounts all modules
│   │
│   └── types/
│       ├── express.d.ts             # req.user typing
│       └── actor.ts                 # ActorContext { userId, role, studentId?, teacherId? }
│
├── tests/
│   ├── unit/                        # services, scope resolvers, zod schemas
│   ├── integration/                 # supertest against app + test DB
│   └── security/                    # ⭐ parent/teacher/student escape suites
├── .env.example
└── package.json                     # (created only when development is approved)
```

---

## 3. The Module Pattern (canonical example: `leave`)

```
leave.routes.ts
  router.post("/", authGuard, requireCapability("leave:request"),
                  validate(createLeaveSchema), leaveController.create)
  router.post("/:id/review", authGuard, requireCapability("leave:review"),
                  validate(reviewLeaveSchema), leaveController.review)

leave.controller.ts
  create(req, res)  → leaveService.create(req.user, req.body) → res.status(201).json({ data })
  (no business logic, no direct Mongoose)

leave.service.ts
  create(actor, input):
    - studentId = assertParentOwnsStudent(actor, input.studentId)   ← BR-01 guard
    - verify student exists & active
    - overlap check → ConflictError
    - repository.insert(...)
    - audit.record(...); notifications.enqueue(...)   (Phase 2)
    - return DTO

  review(actor, id, decision):
    - load request → NotFound (if invisible to actor's scope: Forbidden)
    - verify actor may review: section of student ∈ assignedSectionIds (or admin)
    - state machine: only pending → approved/rejected; rejection requires comment
    - backdating rule (Q-10)
    - repository.update(...); audit; notification

leave.repository.ts
  insert, findById, findPaged(filter), updateStatus, findOverlaps(...)

leave.schemas.ts
  createLeaveSchema, reviewLeaveSchema, listLeaveQuerySchema   (Zod)
```

---

## 4. ActorContext & Scope Helpers (`lib/scope.ts`)

```ts
// Conceptual signatures (design, not final code)
type ActorContext = {
  userId: string;
  role: "admin" | "teacher" | "student" | "parent" | "coordinator";
  studentId?: string;      // resolved for role=student
  teacherId?: string;      // resolved for role=teacher / coordinator
};

resolveLinkedStudentIds(userId): Promise<ObjectId[]>        // parent — live from DB
resolveAssignedSectionIds(teacherId): Promise<ObjectId[]>   // teacher
resolveActor(req): Promise<ActorContext>                    // per-request hydration

assertParentOwnsStudent(actor, studentId): void             // throws ForbiddenError if not linked
assertSectionAllowed(actor, sectionId): void                // throws ForbiddenError if not assigned
scopeAttendanceQuery(actor, base): FilterQuery              // injects $in filters
scopeStudentQuery(actor, base): FilterQuery
scopeDiaryQuery(actor, base): FilterQuery                   // sectionId $in (derived from linked children)
```

**Rules:**

- Every parent-scoped service method calls `resolveLinkedStudentIds` **at request time** (ADR-004). Results are not cached across requests.
- The requested `studentId`/`sectionId` is **intersected** with the allowed set; empty intersection → `ForbiddenError`.
- These helpers are the **single choke point** for BR-01 — unit-tested exhaustively (`12-TESTING-STRATEGY.md` §4).

---

## 5. Middleware Chain (order matters)

```
app.use(requestContext)        # requestId + pino child logger
app.use(helmet())
app.use(cors(allowlist))       # credentials: true; origin from env
app.use(express.json({ limit: "1mb" }))
app.use(rateLimit.global)
app.use("/api/auth", authRateLimit, betterAuthHandler)   # strict throttle
app.use("/api/v1", apiRouter)
app.use(notFoundHandler)
app.use(errorHandler)          # ApiError → envelope; ZodError → 422; unknown → 500
```

Route-level: `authGuard → requireCapability → validate → controller`.

---

## 6. Error Handling Contract

| Error class                         | HTTP | `code`                                     |
| ----------------------------------- | ---- | ------------------------------------------ |
| `AuthenticationError`               | 401  | `UNAUTHENTICATED`                          |
| `ForbiddenError` (scope/capability) | 403  | `FORBIDDEN`                                |
| `NotFoundError`                     | 404  | `NOT_FOUND`                                |
| `ConflictError` (dup/overlap/state) | 409  | `CONFLICT`                                 |
| `ValidationError` (Zod)             | 422  | `VALIDATION_FAILED` + `details`            |
| `RateLimitError`                    | 429  | `RATE_LIMITED`                             |
| unknown                             | 500  | `INTERNAL` (log stack; hide from response) |

Central `errorHandler` is the **only** place that formats `{ error: {...} }`.

---

## 7. Validation Strategy

| Layer         | Tool                              | Covers                                           |
| ------------- | --------------------------------- | ------------------------------------------------ |
| Env           | Zod `envSchema`                   | boot-time config                                 |
| HTTP boundary | Zod per route (params/query/body) | types, enums, lengths, date format               |
| Cross-record  | Service checks                    | existence, ownership, overlap, state transitions |
| DB            | Mongoose schema + unique indexes  | last line of defense                             |

Shared schemas should live in a shared workspace so frontend forms reuse them; **the backend copy always runs server-side** regardless. (Packaging decision deferred to Phase 1A — Q-18 resolved the repo layout as root-level `web/` + `api/`; a `packages/` folder does not exist yet.)

---

## 8. Authentication Integration (Better Auth)

- `better-auth.ts`: mongo adapter (collections `users, sessions, accounts, verifications`), `role` field on user, session cookie options (`httpOnly`, `sameSite: "lax"`, `secure` in prod), password policy (min 8, mixed case + digit — pending approval).
- Express receives the cookie; `authGuard` calls `betterAuth.api.getSession({ headers })` and hydrates `req.user` (including `role` from DB — a role change takes effect next request).
- Logout/ban: `banned: true` → session rejected by Better Auth → 403.
- **Lazy, self-healing init:** `betterAuth()` runs `init()` eagerly at construction (adapter index creation touches the DB) and caches the outcome, while the server boots with a non-blocking DB connect. `better-auth.ts` therefore exports `getAuth()` — an async factory that returns `503 SERVICE_UNAVAILABLE` until `isDbUp()`, and **rebuilds the instance if `$context` ever rejects**, so a transient init failure can never be cached forever. `authGuard`, `users.service`, `teachers.service` await `getAuth()`; the Express mount (`authHandler`) awaits it per request and caches `toNodeHandler(auth)` per instance.
- Full design: [`10-AUTHENTICATION-SECURITY.md`](./10-AUTHENTICATION-SECURITY.md).

---

## 9. Logging, Audit, Observability

- **pino** JSON logs; redact `password`, `authorization`, `cookie`.
- Request log: `{ requestId, method, path, userId, role, status, ms }`.
- **Audit** (`audit.record`): login (success/failure), user create/role change/ban, student create/archive, guardian link/unlink, diary publish, attendance reopen, leave approve/reject, result publish. Failures logged, never block the main operation (best-effort, documented).
- Health: `GET /health` → `{ status, db: up/down }` for uptime checks.

---

## 10. Environment Variables (`.env.example`)

```
API_PORT=4000
MONGODB_URI=mongodb://localhost:27017/school_diary
BETTER_AUTH_SECRET=            # required, min 32 chars
BETTER_AUTH_URL=http://localhost:4000
NEXT_PUBLIC_API_URL=http://localhost:4000
CORS_ORIGINS=http://localhost:3000
SCHOOL_TIMEZONE=Asia/Kolkata
LOG_LEVEL=info
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=120
AUTH_RATE_LIMIT_MAX=5
NODE_ENV=development
```

---

## 11. Testing Hooks

- `app.ts` exports the app **without** listening → supertest integration tests.
- `db/connection.ts` supports `MONGODB_URI_TEST` + `afterAll` teardown.
- Scope helpers accept injected repositories for unit tests (no network in unit layer).

---

## 12. Dependency List (for later install — NOT installed now)

**Runtime:** `express`, `mongoose`, `zod`, `better-auth`, `pino`, `pino-http`, `helmet`, `cors`, `express-rate-limit`, `cookie-parser`, `date-fns-tz`
**Dev:** `typescript`, `tsx`, `vitest`, `supertest`, `@types/*`, `eslint`, `prettier`

> Per BR-05/strict rules: **no `npm install` and no `package.json` creation until development is approved.**
