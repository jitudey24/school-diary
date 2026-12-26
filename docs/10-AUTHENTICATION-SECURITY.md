# 10 — Authentication & Security Architecture

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-24
**Auth library:** Better Auth · **Enforcement point:** Express API (BR-01)

---

## 1. Threat Model (what we defend against)

| Threat                               | Defense                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| Parent accesses another child's data | **Server-side scope filters** (§5) + escape test suite                                   |
| Stolen XSS token                     | httpOnly cookies (JS cannot read), cookie `Secure` + `SameSite=Lax`                      |
| CSRF                                 | SameSite=Lax + custom-origin check on mutations + Better Auth CSRF token for auth routes |
| Session fixation                     | Session ID regenerated on login (FR-AUTH-08)                                             |
| Credential stuffing                  | Rate limiting + failure logging (FR-AUTH-09)                                             |
| Privilege escalation via body        | Role/scope always derived from session, never from request payload                       |
| IDOR (insecure direct object refs)   | Every object fetch passes through scope resolver — ID alone never grants access          |
| Mass assignment                      | Zod schemas strip unknown fields (`strict`)                                              |
| Enumeration of student IDs           | Parent violation → `403` (not `404`) — no existence oracle                               |
| SQL/NoSQL injection                  | Mongoose parameterized filters; no raw query strings from input                          |
| Secrets leak                         | Env-only secrets; pino redaction; no stack traces in prod                                |
| Insider misuse                       | Audit log on sensitive reads/writes; role changes logged                                 |

---

## 2. Authentication Flow

```
┌──────────┐  POST /api/auth/sign-in/email   ┌──────────────┐
│  Login   │ ───────────────────────────────► │  Better Auth  │
│  Page    │ ◄──── Set-Cookie: session_token  │  (Express     │
└──────────┘   (HttpOnly, SameSite=Lax,       │   handler)    │
               Secure in production)          └──────┬───────┘
                                                     │ verifies credentials
                                                     ▼
                                            MongoDB: users (bcrypt/scrypt hash
                                            inside accounts collection)
```

**Subsequent requests:**

```
Request + cookie → authGuard → betterAuth.api.getSession({ headers })
                  ├─ no session        → 401 UNAUTHENTICATED
                  ├─ user banned       → 403 FORBIDDEN
                  └─ ok → req.user = { id, role (fresh from DB), email, name }
                              ↓
                    requireCapability(...) → role check → 403 on fail
                              ↓
                    controller → service → SCOPED query (§5)
```

### 2.1 Session properties

| Property       | Value                                                                                  |
| -------------- | -------------------------------------------------------------------------------------- |
| Storage        | httpOnly cookie `session_token` (Better Auth default)                                  |
| SameSite       | `Lax`                                                                                  |
| Secure         | `true` in production                                                                   |
| Expiry         | Better Auth defaults (sliding, configurable)                                           |
| Revocation     | sign-out (single), ban user (all sessions), user-initiated session revoke (FR-AUTH-10) |
| Role freshness | Role read from DB per request → role change effective immediately                      |

### 2.2 Account provisioning

- **No public registration** (Q-01, proposed): Admin creates users (`POST /api/v1/users`) with role; invitation/reset email only if email provider exists (Q-02), otherwise Admin communicates initial password through a secure channel and forces change (proposed flow — pending approval).
- Password policy (proposed, pending approval): min 8 chars, ≥1 uppercase, ≥1 digit; checked by Better Auth `passwordPolicy`.

### 2.3 Password reset (Q-02)

- Preferred: Better Auth `forgotPassword` → email token (requires SMTP provider).
- v1 fallback (no provider): Admin-initiated reset via `users:manage` → sets temporary password, flags `mustChangePassword` (proposed).

---

## 3. Authorization Model (summary)

Full matrix: [`03-USER-ROLES-PERMISSIONS.md`](./03-USER-ROLES-PERMISSIONS.md).

```
Request → [authenticated?] → [capability for role?] → [record within scope?] → [Zod valid?] → service
             401                   403                       403                    422
```

Four layers (03 §4): route middleware → **service scoping (primary)** → response shaping → frontend gating (cosmetic).

---

## 4. Better Auth ↔ Express Integration Points

| Concern       | Implementation                                                       |
| ------------- | -------------------------------------------------------------------- |
| Handler mount | `app.use("/api/auth", betterAuth.handler)` (Express request adapter) |
| Session read  | `authGuard` → `betterAuth.api.getSession({ headers: req.headers })`  |
| User role     | Attached from `users` collection on each request (not JWT claims)    |
| Admin actions | Better Auth admin plugin (ban/unban) behind `users:manage`           |
| Mongo adapter | Collections: `users, sessions, accounts, verifications` (05 §3)      |
| Frontend      | Better Auth client (`createAuthClient`) for sign-in/out/session only |

---

## 5. ⭐ Guardian Data Isolation (BR-01) — authoritative design

> **Requirement:** Parents/Guardians must ONLY access their own linked children's information, enforced at the **backend API and database query level**.

### 5.1 Link source of truth

`studentGuardianLinks` (05 §4.6): `{ userId, studentId, status: "active" | "revoked" }`.
Unlinking sets `revoked` → the row stops matching immediately → access ends on the next request (FR-STU-06).

### 5.2 Scope resolver (per request, never cached)

```
resolveLinkedStudentIds(userId) =
  collection("studentGuardianLinks")
    .find({ userId, status: "active" })
    .distinct("studentId")
```

- Runs **every request** for role `parent` (ADR-004: no student IDs embedded in cookies/JWT).
- Result is used only as a **query filter**, never returned to the client.

### 5.3 Enforcement rules (binding for all implementations)

| #    | Rule                                                                                 | Example                                                   |
| ---- | ------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| G-1  | Query always carries `$in: linkedIds` for parent reads                               | `attendance.find({ studentId: { $in: ids } })`            |
| G-2  | Requested ID is **intersected** with allowed set; empty → `403`                      | parent asks `studentId=OTHER` → `403 FORBIDDEN`           |
| G-3  | Response **never** contains an unlinked child's data — not even partial              | no name/ID leakage in errors                              |
| G-4  | Derived scopes (sections) computed from linked children only                         | diary: `sectionId ∈ sectionsOf(linkedIds)`                |
| G-5  | Writes: parents limited to `leave:request`/`leave:cancel` for **linked** students    | attendance POST by parent → `403` regardless of body      |
| G-6  | Bulk endpoints filter server-side, never trust array contents                        | parent dashboard built from links, not from requested IDs |
| G-7  | Notifications scoped: `userId = me AND (studentId = null OR studentId ∈ linkedIds)`  |                                                           |
| G-8  | Unlinked resource → `403`, **not** `404` (prevents ID enumeration)                   |                                                           |
| G-9  | Frontend gating is cosmetic — API must independently enforce every rule              |                                                           |
| G-10 | New parent-facing endpoints require a documented query shape (05 §7.3) + escape test | PR review checklist                                       |

### 5.4 Canonical code path (pseudocode — design, not source)

```
service.listAttendance(actor, query):
  if actor.role == "parent":
     ids = resolveLinkedStudentIds(actor.userId)          // live DB read
     if ids.isEmpty: return []                             // no links → no data
     if query.studentId:
         if query.studentId ∉ ids: throw ForbiddenError    // G-2, G-8
         filter = { studentId: query.studentId }
     else:
         filter = { studentId: { $in: ids } }              // G-1
  elif actor.role == "student":
     filter = { studentId: actor.studentId }               // self
  elif actor.role == "teacher":
     filter = intersectSectionFilter(actor, query)         // assigned sections
  else: filter = queryFilter                               // admin: global
  return repository.findPaged(filter)
```

### 5.5 Where NOT to enforce (explicit anti-patterns)

- ❌ Hiding links in the sidebar React component.
- ❌ Checking `if (user.role === 'parent')` **without** applying `linkedIds` to the query.
- ❌ Filtering results **after** fetching all students (leak + perf bug).
- ❌ Trusting `req.body.studentId` for parents without intersection.
- ❌ Storing linked IDs in the session cookie at login time (stale after unlink).

---

## 6. Input Validation & Data Protection

- Zod `strict` schemas at route level; unknown keys stripped → `422` with `details[]`.
- Body size limit 1 MB; JSON-only.
- Output: DTO mappers — Mongoose documents are never `res.json()`'d raw (prevents field leakage e.g. internal flags).
- Passwords: never logged, never returned, never in audit `meta`.
- File uploads (attachments): deferred (Q-19); when added — MIME allowlist, size cap, random filenames, storage outside web root/CDN with signed URLs.

---

## 7. Rate Limiting & Brute Force

| Scope                       | Limit (proposed)               |
| --------------------------- | ------------------------------ |
| `/api/auth/sign-in`         | 5 attempts / 15 min / IP+email |
| `/api/auth/forgot-password` | 3 / hour / IP                  |
| Global `/api/v1`            | 120 req / min / user           |
| Login failures              | Recorded in audit log with IP  |

Backoff via `express-rate-limit`; `Retry-After` header on 429.

---

## 8. Audit & Monitoring (FR-AUTH-11, NFR-14)

**Audited events:** login success/failure, logout, user create/role change/ban, student create/archive, guardian link/unlink, diary publish, attendance reopen + post-publish diary edit, leave approve/reject, result publish, announcements.
**Fields:** actor, action, entity, entityId, ip, ua, timestamp (05 §4.20).
**Retention:** rotate quarterly (ops, 13-DEPLOYMENT).
**Alerting (proposed):** burst of 403s from one IP, repeated failed logins, mass export attempts.

---

## 9. CORS, Headers, Transport

- CORS: explicit origin allowlist (`CORS_ORIGINS`), `credentials: true`, no `*`.
- `helmet()` defaults: CSP, no-sniff, frameguard, referrer-policy.
- HTTPS enforced at reverse proxy (HSTS).
- Cookies: `Secure` in production.

---

## 10. Security Testing Requirements (must-pass)

| Suite                  | Cases                                                                                                                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Parent escape**      | For each of: students, diary, attendance, leave, homework, planner, results, notifications, dashboard — parent requests linked ✅ / unlinked ❌ `403`. Bulk endpoints: inject foreign IDs → filtered out. |
| **Teacher escape**     | Mark attendance / create diary / review leave outside assigned sections → `403`.                                                                                                                          |
| **Student escape**     | Read another student's results/attendance → `403`.                                                                                                                                                        |
| **Coordinator escape** | Edit foreign activity → `403`.                                                                                                                                                                            |
| **Authn**              | Every `/api/v1` route without cookie → `401`.                                                                                                                                                             |
| **Role forgery**       | Body/header `role: admin` ignored → still `403`.                                                                                                                                                          |
| **State machine**      | Approve already-approved leave → `409`; reject without comment → `422`.                                                                                                                                   |
| **Rate limit**         | 6th login attempt → `429`.                                                                                                                                                                                |

Full plan: [`12-TESTING-STRATEGY.md`](./12-TESTING-STRATEGY.md). **Zero failing tests in these suites is a release blocker.**

---

## 11. Security Checklist (per endpoint PR)

- [ ] Route behind `authGuard` + `requireCapability`
- [ ] Zod schema on params/query/body
- [ ] Service takes `ActorContext`; scope filter applied (documented in 06-API §9)
- [ ] Parent path intersects with `linkedIds` (G-1…G-10)
- [ ] DTO shaping — no raw document
- [ ] 403 vs 404 rule respected (G-8)
- [ ] Audit event if mutation is sensitive
- [ ] Escape test added
\n\n## 9. Student and Parent registration controls\n\n- Better Auth public email/password signup uses `defaultRole: student`; the public form never submits a role. Admin, Teacher, Parent, and Coordinator role assignment remains privileged.\n- The Parent request endpoint stores a pending request only. It creates no user, password, session, or guardian link.\n- Student admission number lookup returns no student details. It is only a request association key, not proof of guardianship.\n- Only `users:manage` can read or review requests. Approval creates a Parent user and an active `studentGuardianLinks` row; rejection creates neither.\n- Admin must independently verify the guardian against school records before approval. Initial password is supplied at approval and must be shared only through a secure, verified channel.\n- Parent-facing data remains protected by the existing live guardian-link scope checks (BR-01).\n