# 03 — User Roles & Permissions

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-24

---

## 1. Roles

| Key (stored in DB) | Display Name         | Scope                                              |
| ------------------ | -------------------- | -------------------------------------------------- |
| `admin`            | Admin                | Whole school                                       |
| `teacher`          | Teacher              | Assigned classes/sections only                     |
| `student`          | Student              | Own records only                                   |
| `parent`           | Parent/Guardian      | **Linked children only** (BR-01)                   |
| `coordinator`      | Activity Coordinator | Own activities; student roster read for enrollment |

Role is stored on the Better Auth `user` document (`user.role`). A user has exactly **one** role (multi-role accounts are out of scope — Q-16, tracked in status doc).

---

## 1.1 Account registration and provisioning\n\n- Public Student signup is allowed. The server assigns the default `student` role; clients cannot choose a role.\n- Public Parent/Guardian registration creates only a `pending` request. It does not create an auth user or grant a session.\n- An Admin must verify the guardian against school records before approval. Approval creates a `parent` user and exactly the requested student link; rejection closes the request.\n- Admin, Teacher, and Activity Coordinator accounts are never publicly self-registered.\n\n## 2. Capability Model

Permissions are expressed as **capabilities** (`resource:action`). The backend authorizes with a capability check after role resolution; the frontend uses the same capability list only to decide what to _render_.

### 2.1 Capability Catalogue

| Capability                                                                                                   | Description                                              |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `users:manage`                                                                                               | Create/edit/deactivate users, change roles               |
| `students:manage`                                                                                            | Create/edit/archive students, manage guardian links      |
| `students:read:all`                                                                                          | Read any student profile                                 |
| `students:read:section`                                                                                      | Read students in assigned sections                       |
| `students:read:linked`                                                                                       | Read linked children only (parent — query-scoped)        |
| `students:read:self`                                                                                         | Read own profile (student)                               |
| `classes:manage`                                                                                             | Create/edit classes, sections, assignments               |
| `classes:read`                                                                                               | View class/section structure                             |
| `teachers:manage`                                                                                            | Create/edit teacher records                              |
| `teachers:read`                                                                                              | View teacher list                                        |
| `diary:create`                                                                                               | Create diary entry for assigned section                  |
| `diary:update`                                                                                               | Edit own draft / audited post-publish edit               |
| `diary:publish`                                                                                              | Publish diary entry                                      |
| `diary:read:assigned`                                                                                        | Read diary for assigned sections                         |
| `diary:read:linked`                                                                                          | Read diary for linked children's sections (query-scoped) |
| `diary:read:self`                                                                                            | Read diary for own section (student)                     |
| `diary:read:all`                                                                                             | Read all diary entries (admin)                           |
| `attendance:mark`                                                                                            | Mark/edit attendance for assigned sections               |
| `attendance:read:assigned`                                                                                   | Read attendance of assigned sections                     |
| `attendance:read:linked`                                                                                     | Read attendance of linked children (query-scoped)        |
| `attendance:read:self`                                                                                       | Read own attendance                                      |
| `attendance:read:all`                                                                                        | Read all attendance (admin)                              |
| `attendance:reopen`                                                                                          | Reopen a frozen attendance date (admin)                  |
| `leave:request`                                                                                              | Submit leave request (parent/student)                    |
| `leave:cancel`                                                                                               | Cancel own pending request                               |
| `leave:review`                                                                                               | Approve/reject leave for assigned sections               |
| `leave:read:linked`                                                                                          | Read leave of linked children (query-scoped)             |
| `leave:read:self`                                                                                            | Read own leave requests                                  |
| `leave:read:all`                                                                                             | Read all leave (admin)                                   |
| `homework:create`                                                                                            | Create homework for assigned sections                    |
| `homework:update` / `homework:delete`                                                                        | Manage own homework items                                |
| `homework:read:assigned`                                                                                     | Read homework of assigned sections                       |
| `homework:read:linked`                                                                                       | Read homework of linked children (query-scoped)          |
| `homework:read:self`                                                                                         | Read homework of own section                             |
| `homework:grade`                                                                                             | Mark per-student homework status                         |
| `homework:submit`                                                                                            | Submit homework (student, if Q-11 approved)              |
| `planner:manage`                                                                                             | Create/edit planner entries for assigned sections        |
| `planner:read:assigned` / `planner:read:linked` / `planner:read:self`                                        | Read planner (same scoping pattern)                      |
| `planner:manage:self`                                                                                        | Personal planner items (student)                         |
| `exams:manage`                                                                                               | Define exams, subjects, max marks                        |
| `results:enter`                                                                                              | Enter marks for assigned subjects                        |
| `results:publish`                                                                                            | Publish/unpublish results                                |
| `results:read:all`                                                                                           | Read all results (admin)                                 |
| `results:read:linked`                                                                                        | Read published results of linked children (query-scoped) |
| `results:read:self`                                                                                          | Read own published results                               |
| `activities:manage`                                                                                          | Create/edit own activities                               |
| `activities:manage:all`                                                                                      | Manage all activities (admin)                            |
| `activities:enroll`                                                                                          | Enroll students into activities (coordinator)            |
| `activities:read:self`                                                                                       | View own enrolled activities (student)                   |
| `activities:read:linked`                                                                                     | View linked children's activities (query-scoped)         |
| `activities:read`                                                                                            | Read activity catalogue                                  |
| `notifications:read:self`                                                                                    | Read own notifications                                   |
| `notifications:send`                                                                                         | Send announcements (admin)                               |
| `dashboard:admin` / `dashboard:teacher` / `dashboard:student` / `dashboard:parent` / `dashboard:coordinator` | Access role dashboards                                   |
| `audit:read`                                                                                                 | Read audit logs (admin)                                  |
| `reports:view`                                                                                               | View reports (admin; teachers: own sections)             |
| `settings:manage`                                                                                            | School settings (admin)                                  |

### 2.2 Role → Capability Matrix

| Capability                      |  admin   |        teacher         |       student       |       parent        |  coordinator  |
| ------------------------------- | :------: | :--------------------: | :-----------------: | :-----------------: | :-----------: |
| `users:manage`                  |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `students:manage`               |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `students:read:all`             |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `students:read:section`         |    —     |           ✅           |         ❌          |         ❌          |      ❌       |
| `students:read:linked`          |    —     |           ❌           |         ❌          |         ✅          |      ❌       |
| `students:read:self`            |    —     |           ❌           |         ✅          |         ❌          |      ❌       |
| `students:read:roster`*         |    —     |           ❌           |         ❌          |         ❌          |      ✅       |
| `classes:manage`                |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `classes:read`                  |    ✅    |           ✅           |        ✅**         |        ✅**         |      ✅       |
| `teachers:manage`               |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `teachers:read`                 |    ✅    |           ✅           |         ❌          |         ❌          |      ✅       |
| `diary:create/update/publish`   |    ✅    | ✅ (assigned sections) |         ❌          |         ❌          |      ❌       |
| `diary:read:all`                |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `diary:read:assigned`           |    —     |           ✅           |         ❌          |         ❌          |      ❌       |
| `diary:read:self`               |    —     |           ❌           |  ✅ (own section)   |         ❌          |      ❌       |
| `diary:read:linked`             |    —     |           ❌           |         ❌          |         ✅          |      ❌       |
| `attendance:mark`               |    ✅    | ✅ (assigned sections) |         ❌          |         ❌          |      ❌       |
| `attendance:read:all`           |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `attendance:read:assigned`      |    —     |           ✅           |         ❌          |         ❌          |      ❌       |
| `attendance:read:self`          |    —     |           ❌           |         ✅          |         ❌          |      ❌       |
| `attendance:read:linked`        |    —     |           ❌           |         ❌          |         ✅          |      ❌       |
| `attendance:reopen`             |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `leave:request`                 |    ❌    |           ❌           |         ✅          |         ✅          |      ❌       |
| `leave:cancel` (own pending)    |    ✅    |           ❌           |         ✅          |         ✅          |      ❌       |
| `leave:review`                  |    ✅    | ✅ (assigned sections) |         ❌          |         ❌          |      ❌       |
| `leave:read:all`                |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `leave:read:self`               |    —     |           ❌           |         ✅          |         ❌          |      ❌       |
| `leave:read:linked`             |    —     |           ❌           |         ❌          |         ✅          |      ❌       |
| `homework:create/update/delete` |    ✅    | ✅ (assigned sections) |         ❌          |         ❌          |      ❌       |
| `homework:grade`                |    ✅    | ✅ (assigned sections) |         ❌          |         ❌          |      ❌       |
| `homework:read:self`            |    —     |           ❌           |         ✅          |         ❌          |      ❌       |
| `homework:read:linked`          |    —     |           ❌           |         ❌          |         ✅          |      ❌       |
| `homework:submit`               |    ❌    |           ❌           |         ✅          |         ❌          |      ❌       |
| `planner:manage`                |    ✅    | ✅ (assigned sections) |         ❌          |         ❌          |      ❌       |
| `planner:manage:self`           |    ❌    |           ❌           |         ✅          |         ❌          |      ❌       |
| `planner:read:self`             |    —     |           ❌           |         ✅          |         ❌          |      ❌       |
| `planner:read:linked`           |    —     |           ❌           |         ❌          |         ✅          |      ❌       |
| `exams:manage`                  |    ✅    |         ❌***          |         ❌          |         ❌          |      ❌       |
| `results:enter`                 |    ✅    | ✅ (assigned subject)  |         ❌          |         ❌          |      ❌       |
| `results:publish`               |    ✅    | ✅ (assigned subject)  |         ❌          |         ❌          |      ❌       |
| `results:read:all`              |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `results:read:self`             |    —     |           ❌           | ✅ (published only) |         ❌          |      ❌       |
| `results:read:linked`           |    —     |           ❌           |         ❌          | ✅ (published only) |      ❌       |
| `activities:manage`             | ✅ (all) |     ❌ (read-only)     |         ❌          |         ❌          |   ✅ (own)    |
| `activities:enroll`             |    ✅    |           ❌           |         ❌          |         ❌          |      ✅       |
| `activities:read:self`          |    —     |           ❌           |         ✅          |         ❌          |      ❌       |
| `activities:read:linked`        |    —     |           ❌           |         ❌          |         ✅          |      ❌       |
| `notifications:read:self`       |    ✅    |           ✅           |         ✅          |         ✅          |      ✅       |
| `notifications:send`            |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `dashboard:*`                   | `admin`  |       `teacher`        |      `student`      |      `parent`       | `coordinator` |
| `audit:read`                    |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |
| `reports:view`                  |    ✅    |   ✅ (own sections)    |         ❌          |         ❌          |      ❌       |
| `settings:manage`               |    ✅    |           ❌           |         ❌          |         ❌          |      ❌       |

\* `students:read:roster` — coordinator reads minimal student data (name, ID, class) strictly for enrollment purposes.
\*\* Students/parents see only the section name/label of their own child, not rosters of other sections.
\*\*\* Teachers may create _subject-level_ exam mark entries, but exam definitions (FR-EXM-01) are Admin-managed.

---

## 3. Data-Scoping Rules (Authorization Depth)

Role decides **what you can do**; scope decides **which records**. Both are enforced server-side.

### 3.1 Scope Types

| Scope               | Applies to  | Enforcement                                                                                          |
| ------------------- | ----------- | ---------------------------------------------------------------------------------------------------- |
| **Global**          | admin       | No record filter                                                                                     |
| **Section-scoped**  | teacher     | Query filter: `sectionId ∈ assignedSectionIds` (resolved from `teacherAssignments`)                  |
| **Self**            | student     | Query filter: `studentId === ownStudentId`                                                           |
| **Linked-children** | parent      | Query filter: `studentId ∈ linkedStudentIds` (resolved live from `studentGuardianLinks` per request) |
| **Own-activities**  | coordinator | Query filter: `coordinatorId === ownTeacherId` (activities); minimal roster read for enrollment      |

### 3.2 Guardian Isolation — Binding Rules (BR-01)

1. **Resolve, never trust:** `linkedStudentIds` is loaded from the database for the authenticated user on each request. It is never taken from the request body, query string, or a client-cached value.
2. **Intersect, don't replace:** If a client passes `studentId`/`sectionId`, the service **intersects** the requested ID with the allowed set. If the intersection is empty → `403`.
3. **No existence leak:** Accessing an unlinked student returns `403 Forbidden` (not `404`), so parents cannot probe which student IDs exist.
4. **Section-derived data too:** Diary/planner/homework are section-scoped; for parents the section set is derived from linked children (`sectionId ∈ linkedChildrenSectionIds`), never from a client-provided section.
5. **Live links:** Link removal takes effect on the next request — no session-embedded student lists.
6. **Write ban:** Parents cannot create/edit attendance, diary, or results under any circumstance; they may only `leave:request` / `leave:cancel` for linked children.
7. **Notifications:** Parent notification queries carry the same `studentId ∈ linkedStudentIds` filter.

Full implementation design: [`10-AUTHENTICATION-SECURITY.md`](./10-AUTHENTICATION-SECURITY.md).

### 3.3 Teacher Section Resolution

```
assignedSectionIds = teacherAssignments
  .find({ teacherId: me.teacherId, active: true })
  .map(a => a.sectionId)
```

All section-scoped capabilities (`attendance:mark`, `diary:create`, `homework:create`, `leave:review`, `planner:manage`, `results:enter`) add `sectionId ∈ assignedSectionIds` to the query. Admin bypasses this filter.

---

## 4. Permission Enforcement Layers

| Layer                 | Mechanism                                                                      | Cosmetic?                |
| --------------------- | ------------------------------------------------------------------------------ | ------------------------ |
| 1. Route middleware   | `requireAuth` → `requireRole(...)` / `requireCapability(...)`                  | No — blocks request      |
| 2. Service scoping    | Query filters per §3.1–3.2                                                     | No — **primary defense** |
| 3. Response shaping   | DTO serializers drop fields the caller may not see (e.g., unpublished results) | No — data minimization   |
| 4. Frontend UI gating | Hide nav links/buttons by capability                                           | **Yes — cosmetic only**  |

> Rule for reviewers: any PR that adds data access must show layers 1–3. A change that only touches layer 4 does not satisfy FR-AUTH-07.

---

## 5. Role Lifecycle

| Event                        | Effect                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Admin creates user with role | Account active; role recorded in audit log                                                                    |
| Admin changes role           | New capability set applies **next request**; sessions unaffected but middleware re-reads role from DB/session |
| Admin deactivates user       | `user.banned = true` (Better Auth) → all sessions rejected with `403`                                         |
| Teacher deactivated          | Historical records retained; assignments marked `active: false`                                               |
| Student archived             | Remains readable historically; excluded from active rosters; guardian links retained                          |
| Guardian unlinked            | Immediate loss of access to that student (FR-STU-06)                                                          |

---

## 6. Permission Test Matrix (summary)

Automated tests must cover at minimum (`12-TESTING-STRATEGY.md`):

- Each role × each capability: allowed ✅ / denied `403` ❌.
- **Parent escape suite:** parent requesting unlinked student's attendance, diary, leave, results, notifications → all `403`.
- **Teacher escape suite:** teacher marking attendance for a non-assigned section → `403`.
- **Student escape suite:** student reading another student's results → `403`.
- **Coordinator escape suite:** coordinator editing another coordinator's activity → `403`.
- Unauthenticated request to any `/api/v1/*` (except auth) → `401`.
