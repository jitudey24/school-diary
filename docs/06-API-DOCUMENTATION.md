# 06 — API Documentation

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-25
**Base URL:** `/api/v1` · **Auth:** Better Auth session cookie (`httpOnly`, `SameSite=Lax`)

---

## 1. Conventions

| Aspect           | Rule                                                                    |
| ---------------- | ----------------------------------------------------------------------- |
| Content type     | `application/json` (except CSV export)                                  |
| Dates            | Body/query: `YYYY-MM-DD` (date-only); responses: ISO 8601               |
| Pagination       | `?page=1&limit=20` (max 100) → `{ data, meta: { page, limit, total } }` |
| Success envelope | `{ "data": <payload> }` (lists: `{ data: [...], meta }`)                |
| Error envelope   | `{ "error": { "code", "message", "details?" } }`                        |
| IDs              | MongoDB ObjectId strings                                                |
| Validation       | Zod on `params` + `query` + `body`                                      |
| Scoping          | **All student-data queries scoped server-side** — see §9                |

### Error codes

| HTTP | `code`                | Meaning                                                               |
| ---- | --------------------- | --------------------------------------------------------------------- |
| 400  | `BAD_REQUEST`         | Malformed request                                                     |
| 401  | `UNAUTHENTICATED`     | No/invalid session                                                    |
| 403  | `FORBIDDEN`           | Authenticated but not permitted (incl. unlinked parent)               |
| 404  | `NOT_FOUND`           | Resource missing **and caller allowed to know**                       |
| 409  | `CONFLICT`            | Duplicate/overlap/state conflict                                      |
| 422  | `VALIDATION_FAILED`   | Zod failure — `details: [{ path, message }]`                          |
| 429  | `RATE_LIMITED`        | Throttled                                                             |
| 500  | `INTERNAL`            | Unexpected (no stack traces)                                          |
| 503  | `SERVICE_UNAVAILABLE` | Dependency not ready (DB still connecting, auth init) — retry shortly |

### Roles referenced below: `A`=admin, `T`=teacher, `S`=student, `P`=parent, `C`=coordinator.

---

## 2. Authentication (Better Auth — mounted at `/api/auth/*`)

Express delegates to Better Auth's handler. Not versioned under `/v1`.

| Method | Path                        | Who          | Description                                      |
| ------ | --------------------------- | ------------ | ------------------------------------------------ |
| POST   | `/api/auth/sign-in/email`   | public       | Email+password login → session cookie            |
| POST   | `/api/auth/sign-out`        | any          | Invalidate current session                       |
| GET    | `/api/auth/get-session`     | any          | Current session (used by frontend)               |
| POST   | `/api/auth/forgot-password` | public       | Send reset email (Q-02; disabled if no provider) |
| POST   | `/api/auth/reset-password`  | token holder | Set new password                                 |
| POST   | `/api/auth/change-password` | any          | Requires current password (FR-AUTH-04)           |
| POST   | `/api/auth/ban-user`        | A            | Better Auth admin: deactivate user               |

Rate limits: login/reset strictly throttled (e.g. 5 attempts / 15 min / IP+email).

**Example — login**

```http
POST /api/auth/sign-in/email
{ "email": "teacher@school.edu", "password": "..." }

200 → Set-Cookie: session_token=...; HttpOnly; SameSite=Lax
{ "data": { "user": { "id": "...", "name": "...", "role": "teacher" } } }
```

---

### Public registration\n\n| Method | Path | Who | Description |\n| --- | --- | --- | --- |\n| POST | `/api/auth/sign-up/email` | public | Student signup; Better Auth assigns default role `student` |\n| POST | `/parent-registration-requests` | public | Submit a Parent/Guardian request; no auth account is created |\n| GET | `/admin/parent-registration-requests` | `users:manage` | Admin-only pending request queue |\n| POST | `/admin/parent-registration-requests/:id/approve` | `users:manage` | Admin supplies initial password; creates parent account and guardian link |\n| POST | `/admin/parent-registration-requests/:id/reject` | `users:manage` | Reject pending request |\n\nParent approval must follow manual school-record verification. Student admission number alone is not proof of guardianship. The initial password is entered by the Admin during approval and must be delivered only to the verified guardian through a secure channel.\n\n## 3. Users & Administration (Phase 1)

| Method | Path                    | Cap            | Description                                                      |
| ------ | ----------------------- | -------------- | ---------------------------------------------------------------- |
| GET    | `/users`                | `users:manage` | List users (filter `role`, `q`, paginated)                       |
| POST   | `/users`                | `users:manage` | Create staff/other accounts with role (A) |
| GET    | `/users/:id`            | `users:manage` | User detail                                                      |
| PATCH  | `/users/:id`            | `users:manage` | Update name/email/role (role change → audit)                     |
| POST   | `/users/:id/deactivate` | `users:manage` | Ban user, revoke sessions                                        |
| POST   | `/users/:id/activate`   | `users:manage` | Unban                                                            |
| GET    | `/me/sessions`          | any            | Own active sessions (FR-AUTH-10)                                 |
| DELETE | `/me/sessions/:id`      | any            | Revoke own session                                               |
| GET    | `/audit-logs`           | `audit:read`   | Paginated audit trail (filter action/entity/date)                |

```http
POST /api/v1/users
{ "name": "Priya Sharma", "email": "priya@school.edu", "role": "teacher" }

201 { "data": { "id": "u_123", "role": "teacher" } }
409 { "error": { "code": "CONFLICT", "message": "Email already exists" } }
```

---

## 4. Students (Phase 1)

| Method | Path                              | Cap                             | Scope          | Description                                              |
| ------ | --------------------------------- | ------------------------------- | -------------- | -------------------------------------------------------- |
| GET    | `/students`                       | `students:read:all` / `:roster` | A / C(minimal) | List + filters `sectionId`, `status`, `q`, `admissionNo` |
| POST   | `/students`                       | `students:manage`               | A              | Create student (unique admissionNo)                      |
| GET    | `/students/:id`                   | see §9                          | scoped         | Profile + summary (attendance %, pending leave)          |
| PATCH  | `/students/:id`                   | `students:manage`               | A              | Edit fields / change `currentSectionId`                  |
| POST   | `/students/:id/archive`           | `students:manage`               | A              | Soft delete (FR-STU-02)                                  |
| GET    | `/students/:id/guardians`         | `students:manage` or linked P   | scoped         | List guardian links                                      |
| POST   | `/students/:id/guardians`         | `students:manage`               | A              | Link guardian user (FR-STU-05)                           |
| DELETE | `/students/:id/guardians/:linkId` | `students:manage`               | A              | Revoke link → immediate access loss (FR-STU-06)          |
| GET    | `/students/export`                | `students:manage`               | A              | CSV export (FR-STU-08)                                   |

```http
POST /api/v1/students
{
  "admissionNo": "2026-0451",
  "firstName": "Aarav", "lastName": "Mehta",
  "dob": "2015-04-12", "gender": "male",
  "currentSectionId": "sec_6A", "academicYear": "2026-2027"
}

201 { "data": { "id": "stu_001", "admissionNo": "2026-0451" } }
422 { "error": { "code": "VALIDATION_FAILED",
      "details": [{ "path": "admissionNo", "message": "Required" }] } }
```

```http
POST /api/v1/students/stu_001/guardians
{ "userId": "u_parent9", "relation": "mother", "isPrimary": true }

201 { "data": { "linkId": "lnk_77", "status": "active" } }
```

---

## 5. Classes, Sections & Teachers (Phase 1)

| Method | Path                       | Cap               | Description                                    |
| ------ | -------------------------- | ----------------- | ---------------------------------------------- |
| GET    | `/classes`                 | `classes:read`    | Tree: classes → sections → counts              |
| POST   | `/classes`                 | `classes:manage`  | Create class                                   |
| PATCH  | `/classes/:id`             | `classes:manage`  | Edit/archive                                   |
| POST   | `/sections`                | `classes:manage`  | Create section                                 |
| PATCH  | `/sections/:id`            | `classes:manage`  | Edit/archive; assign `classTeacherId`          |
| GET    | `/sections/:id/students`   | scoped            | Roster (T assigned / A / P linked-only)        |
| GET    | `/teachers`                | `teachers:read`   | List teacher records                           |
| POST   | `/teachers`                | `teachers:manage` | Create teacher + linked user                   |
| PATCH  | `/teachers/:id`            | `teachers:manage` | Edit/deactivate                                |
| POST   | `/teacher-assignments`     | `classes:manage`  | Assign teacher × section × subject (FR-CLS-03) |
| DELETE | `/teacher-assignments/:id` | `classes:manage`  | Remove assignment                              |

```http
POST /api/v1/teacher-assignments
{ "teacherId": "tch_12", "sectionId": "sec_6A", "subject": "Mathematics", "role": "subjectTeacher" }

201 { "data": { "id": "asg_31" } }
409 { "error": { "code": "CONFLICT", "message": "Assignment already exists" } }
```

---

## 6. Daily Diary (Phase 1)

| Method | Path                 | Cap             | Scope                                                  | Description                                  |
| ------ | -------------------- | --------------- | ------------------------------------------------------ | -------------------------------------------- |
| POST   | `/diary`             | `diary:create`  | T: assigned section                                    | Create draft (unique section+date → 409)     |
| GET    | `/diary`             | scoped          | A all · T assigned · S own section · P linked sections | Filter `sectionId`, `from`, `to`, `status`   |
| GET    | `/diary/:id`         | scoped          | same as list                                           | Entry detail (drafts hidden from S/P)        |
| PATCH  | `/diary/:id`         | `diary:update`  | T owner / A                                            | Edit draft; post-publish edit → audit (Q-04) |
| POST   | `/diary/:id/publish` | `diary:publish` | T owner / A                                            | Draft → published, `publishedAt` set         |
| DELETE | `/diary/:id`         | `diary:update`  | T owner / A                                            | Only drafts deletable                        |

**Example — parent read (scoped automatically):**

```http
GET /api/v1/diary?from=2026-12-20&to=2026-12-24
Cookie: session_token=...

200 { "data": [ { "id": "...", "date": "2026-12-24", "section": { "id": "sec_6A", "name": "Grade 6 - A" },
                  "items": [ { "subject": "Mathematics", "topicTaught": "Fractions" } ],
                  "status": "published" } ] }
```

The service derives `sectionId ∈ sectionsOfLinkedChildren` — the query string cannot widen it.

---

## 7. Attendance (Phase 1)

| Method | Path                             | Cap                 | Scope                              | Description                                                 |
| ------ | -------------------------------- | ------------------- | ---------------------------------- | ----------------------------------------------------------- |
| POST   | `/attendance/bulk`               | `attendance:mark`   | T: assigned section                | Upsert sheet: `[{ studentId, status, note? }]` for one date |
| GET    | `/attendance`                    | scoped              | T assigned · A all                 | `?sectionId&date` → roster with statuses                    |
| GET    | `/attendance/student/:studentId` | scoped              | A · T assigned · P linked · S self | History `?from&to` + monthly %                              |
| GET    | `/attendance/summary`            | scoped              | A (school) · T (sections)          | Date → counts per status                                    |
| POST   | `/attendance/reopen`             | `attendance:reopen` | A                                  | Unlock a frozen date (Q-08)                                 |

```http
POST /api/v1/attendance/bulk
{
  "sectionId": "sec_6A",
  "date": "2026-12-24",
  "records": [
    { "studentId": "stu_001", "status": "present" },
    { "studentId": "stu_002", "status": "late", "note": "Bus delay" }
  ]
}

200 { "data": { "upserted": 2, "date": "2026-12-24" } }
403 { "error": { "code": "FORBIDDEN", "message": "Not your assigned section" } }
```

---

## 8. Leave Management (Phase 1)

| Method | Path                          | Cap             | Scope                                          | Description                     |
| ------ | ----------------------------- | --------------- | ---------------------------------------------- | ------------------------------- |
| POST   | `/leave-requests`             | `leave:request` | P: linked student only · S self                | Create request                  |
| GET    | `/leave-requests`             | scoped          | A all · T assigned sections · P linked · S own | `?status&from&to`               |
| GET    | `/leave-requests/:id`         | scoped          | same                                           | Detail                          |
| POST   | `/leave-requests/:id/approve` | `leave:review`  | T assigned / A                                 | → `approved`                    |
| POST   | `/leave-requests/:id/reject`  | `leave:review`  | T assigned / A                                 | `comment` required → `rejected` |
| POST   | `/leave-requests/:id/cancel`  | `leave:cancel`  | requester / A                                  | Only `pending` → `cancelled`    |

**Example — parent creates leave for linked child:**

```http
POST /api/v1/leave-requests
{
  "studentId": "stu_001",
  "type": "sick",
  "fromDate": "2026-12-25", "toDate": "2026-12-26",
  "reason": "Fever; visiting family doctor."
}

201 { "data": { "id": "lv_55", "status": "pending" } }
403 { "error": { "code": "FORBIDDEN", "message": "Student not linked to your account" } }
409 { "error": { "code": "CONFLICT", "message": "Overlapping leave exists" } }
```

```http
POST /api/v1/leave-requests/lv_55/reject
{ "comment": "Please submit medical certificate." }

200 { "data": { "id": "lv_55", "status": "rejected" } }
422 { "error": { "code": "VALIDATION_FAILED", "message": "Comment required when rejecting" } }
```

---

## 9. Cross-Role Access Rules (authoritative)

| Endpoint group     | admin | teacher                          | student                 | parent                               | coordinator        |
| ------------------ | ----- | -------------------------------- | ----------------------- | ------------------------------------ | ------------------ |
| `/students` read   | all   | assigned sections                | self                    | **linked only**                      | minimal roster     |
| `/diary` read      | all   | assigned sections                | own section             | **linked children's sections**       | —                  |
| `/attendance` read | all   | assigned sections                | self                    | **linked only**                      | —                  |
| `/leave-requests`  | all   | assigned sections review         | own                     | **linked only** + request for linked | —                  |
| `/homework`        | all   | assigned sections                | own section             | **linked children's sections**       | —                  |
| `/results`         | all   | assigned subject (enter/publish) | own, **published only** | **linked, published only**           | —                  |
| `/activities`      | all   | read-only                        | own enrollments         | **linked children's**                | **own activities** |
| `/notifications`   | own   | own                              | own                     | own (linked-children events)         | own                |

> Parent rows are implemented via the scope resolvers in `05-DATABASE-DESIGN.md` §7 — the table describes intent, the query filter is the enforcement.

---

## 10. Phase 2 Endpoints

### 10.1 Homework

| Method | Path                   | Cap               | Scope                                                  |
| ------ | ---------------------- | ----------------- | ------------------------------------------------------ |
| POST   | `/homework`            | `homework:create` | T assigned                                             |
| GET    | `/homework`            | scoped            | T assigned · S own section · P linked sections · A all |
| PATCH  | `/homework/:id`        | `homework:update` | creator / A                                            |
| DELETE | `/homework/:id`        | `homework:delete` | creator / A                                            |
| POST   | `/homework/:id/status` | `homework:grade`  | T assigned — bulk `[{ studentId, status, comment }]`   |
| GET    | `/homework/:id/status` | scoped            | T assigned · S self · P linked                         |

### 10.2 Study Planner

| Method | Path              | Cap                   | Scope                                          |
| ------ | ----------------- | --------------------- | ---------------------------------------------- |
| POST   | `/planner`        | `planner:manage`      | T assigned / A                                 |
| GET    | `/planner`        | scoped                | T assigned · S own section · P linked sections |
| PATCH  | `/planner/:id`    | `planner:manage`      | creator / A                                    |
| GET    | `/planner/me`     | `planner:manage:self` | S personal items                               |
| POST   | `/planner/me`     | `planner:manage:self` | S create personal item                         |
| PATCH  | `/planner/me/:id` | `planner:manage:self` | S complete/edit                                |

### 10.3 Examinations & Results

| Method | Path                          | Cap                         | Scope                                                              |
| ------ | ----------------------------- | --------------------------- | ------------------------------------------------------------------ |
| POST   | `/exams`                      | `exams:manage`              | A                                                                  |
| GET    | `/exams`                      | `classes:read`              | A, T (assigned), S/P (published only)                              |
| POST   | `/exams/:id/subjects`         | `exams:manage`              | A — section×subject×maxMarks                                       |
| PUT    | `/results/bulk`               | `results:enter`             | T assigned subject — `[{ studentId, marks }]` validated ≤ maxMarks |
| POST   | `/exams/:id/publish`          | `results:publish`           | A / assigned T → reveals to S/P                                    |
| GET    | `/results/me`                 | `results:read:self`         | S — published exams only                                           |
| GET    | `/results/student/:studentId` | `results:read:linked`       | P — linked + published only                                        |
| GET    | `/results/section/:sectionId` | `results:read:all` / report | A; T assigned                                                      |

```http
GET /api/v1/results/student/stu_001
Parent session (linked) →

200 { "data": [ { "exam": "Unit Test 2", "status": "published",
                  "subjects": [ { "subject": "Mathematics", "marks": 42, "maxMarks": 50, "grade": "A" } ],
                  "total": 176, "percentage": 88.0, "grade": "A" } ] }

Parent session (NOT linked) →
403 { "error": { "code": "FORBIDDEN" } }
```

### 10.4 Activities

| Method | Path                               | Cap                 | Scope                                                    |
| ------ | ---------------------------------- | ------------------- | -------------------------------------------------------- |
| POST   | `/activities`                      | `activities:manage` | C (self) / A                                             |
| GET    | `/activities`                      | `activities:read`   | A · C own · S enrolled · P linked enrolled · T read-only |
| PATCH  | `/activities/:id`                  | `activities:manage` | owner / A                                                |
| POST   | `/activities/:id/enroll`           | `activities:enroll` | C / A — capacity → 409                                   |
| DELETE | `/activities/:id/enroll/:enrollId` | `activities:enroll` | C / A — withdraw                                         |
| POST   | `/activities/:id/participation`    | `activities:enroll` | C — bulk mark date attendance                            |
| POST   | `/activities/:id/achievement`      | `activities:enroll` | C — record award                                         |

### 10.5 Notifications

| Method | Path                          | Cap                       | Scope                          |
| ------ | ----------------------------- | ------------------------- | ------------------------------ |
| GET    | `/notifications`              | `notifications:read:self` | own, paginated, `?unread=true` |
| GET    | `/notifications/unread-count` | `notifications:read:self` | badge count                    |
| POST   | `/notifications/:id/read`     | `notifications:read:self` | own only                       |
| POST   | `/notifications/read-all`     | `notifications:read:self` | own only                       |
| POST   | `/notifications/announce`     | `notifications:send`      | A — server computes recipients |

### 10.6 Dashboards & Reports

| Method | Path                      | Cap                     | Description                                               |
| ------ | ------------------------- | ----------------------- | --------------------------------------------------------- |
| GET    | `/dashboards/admin`       | `dashboard:admin`       | counts, today's attendance %, pending leave, recent audit |
| GET    | `/dashboards/teacher`     | `dashboard:teacher`     | my sections, today's marking status, items to review      |
| GET    | `/dashboards/student`     | `dashboard:student`     | own diary/homework/exams/activities                       |
| GET    | `/dashboards/parent`      | `dashboard:parent`      | **array — one block per linked child**                    |
| GET    | `/dashboards/coordinator` | `dashboard:coordinator` | my activities, upcoming sessions, enrollments             |
| GET    | `/reports/attendance`     | `reports:view`          | `?from&to&sectionId` aggregates                           |
| GET    | `/reports/leave`          | `reports:view`          | leave stats                                               |

**Parent dashboard shape (illustrates per-child scoping):**

```json
{
  "data": {
    "children": [
      {
        "studentId": "stu_001",
        "name": "Aarav Mehta",
        "section": "Grade 6 - A",
        "attendanceToday": "present",
        "diaryPublished": true,
        "pendingLeave": 0,
        "latestResult": { "percentage": 88.0 }
      },
      {
        "studentId": "stu_004",
        "name": "Diya Mehta",
        "section": "Grade 3 - B",
        "attendanceToday": "absent",
        "diaryPublished": false,
        "pendingLeave": 1,
        "latestResult": null
      }
    ]
  }
}
```

The array is built **only** from linked student IDs — an unlinked child can never appear.

---

## 11. Request/Response Envelopes (canonical)

**Success**

```json
{ "data": { "id": "lv_55", "status": "approved" } }
```

**Validation failure**

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Invalid request",
    "details": [{ "path": "toDate", "message": "toDate must be ≥ fromDate" }]
  }
}
```

**Forbidden (parent escape attempt)**

```json
{ "error": { "code": "FORBIDDEN", "message": "Not permitted" } }
```

---

## 12. Endpoint Count Summary

| Area                      | Phase | Endpoints |
| ------------------------- | ----- | --------- |
| Auth (Better Auth)        | 1     | 6         |
| Users/audit               | 1     | 8         |
| Students & guardians      | 1     | 9         |
| Classes/sections/teachers | 1     | 11        |
| Diary                     | 1     | 6         |
| Attendance                | 1     | 5         |
| Leave                     | 1     | 6         |
| Homework                  | 2     | 6         |
| Planner                   | 2     | 6         |
| Exams/results             | 2     | 8         |
| Activities                | 2     | 7         |
| Notifications             | 2     | 5         |
| Dashboards/reports        | 2     | 8         |
| **Total**                 |       | **~91**   |
