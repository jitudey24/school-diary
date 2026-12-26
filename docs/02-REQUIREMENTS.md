# 02 — Requirements

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-24

---

## 1. Functional Requirements

Each requirement has a stable ID used across tests, the roadmap (`11-IMPLEMENTATION-ROADMAP.md`), and the status tracker (`14-PROJECT-STATUS.md`).

### 1.1 Authentication & Authorization (FR-AUTH)

| ID         | Requirement                                                                                                                                             | Priority |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-AUTH-01 | Students may self-register with the forced `student` role; Parent/Guardian access requires a pending request and Admin verification/approval; privileged roles are Admin-provisioned only | P0       |
| FR-AUTH-02 | Users log in with email + password; sessions use httpOnly, SameSite cookies                                                                             | P0       |
| FR-AUTH-03 | Users can log out; sessions can be revoked individually and all-at-once                                                                                 | P0       |
| FR-AUTH-04 | Users can change their own password (requires current password)                                                                                         | P0       |
| FR-AUTH-05 | Password reset via emailed token (email provider TBD — Q-02; fallback: Admin manual reset)                                                              | P1       |
| FR-AUTH-06 | Every API request is authenticated (except public auth routes) and authorized by role                                                                   | P0       |
| FR-AUTH-07 | Parents are linked to students by explicit records; all parent-facing student data queries are constrained to linked student IDs **at the query level** | P0       |
| FR-AUTH-08 | Session ID regenerated on login (session fixation protection)                                                                                           | P0       |
| FR-AUTH-09 | Failed login attempts are rate-limited and logged                                                                                                       | P0       |
| FR-AUTH-10 | Users can view and revoke their own active sessions                                                                                                     | P1       |
| FR-AUTH-11 | Role changes by Admin are recorded in the audit log                                                                                                     | P0       |

- Parent request fields: name, email, phone, relationship, and Student admission number. No password is collected on the public request form.\n- Admin verifies the guardian against school records, then approves (creates a `parent` account and student link) or rejects the request.\n\n### 1.2 Student Management (FR-STU)

| ID        | Requirement                                                                                            | Priority |
| --------- | ------------------------------------------------------------------------------------------------------ | -------- |
| FR-STU-01 | Admin creates a student record (full name, DOB, admission no., class-section, gender, contact, status) | P0       |
| FR-STU-02 | Admin edits student records and archives (soft-delete) a student                                       | P0       |
| FR-STU-03 | Admin searches/filters students by class, section, name, admission number, status                      | P0       |
| FR-STU-04 | Admin views a student's profile with attendance %, diary, leave history                                | P0       |
| FR-STU-05 | One or more guardians link to a student; each guardian has a user account (role `parent`)              | P0       |
| FR-STU-06 | Unlinking a guardian immediately revokes access to that student's data                                 | P0       |
| FR-STU-07 | Duplicate admission numbers are rejected                                                               | P0       |
| FR-STU-08 | Student list exportable as CSV (Admin only)                                                            | P2       |
| FR-STU-09 | Optional student photo attachment                                                                      | P2       |
| FR-STU-10 | Transferring a student to another section keeps historical attendance/diary intact                     | P1       |

### 1.3 Class & Section Management (FR-CLS)

| ID        | Requirement                                                                      | Priority |
| --------- | -------------------------------------------------------------------------------- | -------- |
| FR-CLS-01 | Admin creates classes (e.g., "Grade 6") and sections within them ("A", "B")      | P0       |
| FR-CLS-02 | Admin assigns exactly one class teacher per section                              | P0       |
| FR-CLS-03 | Admin assigns subject teachers to sections (one teacher per subject per section) | P0       |
| FR-CLS-04 | A student is enrolled in exactly one active section at a time                    | P0       |
| FR-CLS-05 | Records carry an academic year label (full year model TBD — Q-03)                | P1       |
| FR-CLS-06 | Deleting a class/section with active students is blocked; archive instead        | P0       |
| FR-CLS-07 | Admin views class rosters with student counts                                    | P0       |

### 1.4 Teacher Management (FR-TEA)

| ID        | Requirement                                                                   | Priority |
| --------- | ----------------------------------------------------------------------------- | -------- |
| FR-TEA-01 | Admin creates teacher records linked to user accounts                         | P0       |
| FR-TEA-02 | Admin edits teacher profile (name, employee ID, subjects, contact, status)    | P0       |
| FR-TEA-03 | Admin deactivates a teacher (account disabled, historical records retained)   | P0       |
| FR-TEA-04 | Admin assigns teachers as class teacher / subject teacher per section         | P0       |
| FR-TEA-05 | Teachers see only their assigned classes/sections in all teacher-facing views | P0       |

### 1.5 Daily Diary (FR-DIA)

| ID        | Requirement                                                                                                                        | Priority |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-DIA-01 | Class teacher creates one diary entry per section per school day                                                                   | P0       |
| FR-DIA-02 | Diary entry: date, section, subject-wise items (subject, topic taught, notes, homework refs), general remarks, optional attachment | P0       |
| FR-DIA-03 | Teacher edits/deletes drafts; publishing locks the entry (post-publish edits allowed but audited — Q-04)                           | P0       |
| FR-DIA-04 | Students of the section read published entries                                                                                     | P0       |
| FR-DIA-05 | Parents read published entries **only for their linked children's sections**                                                       | P0       |
| FR-DIA-06 | Admin can read all diary entries                                                                                                   | P0       |
| FR-DIA-07 | Teacher can browse past diary entries for their sections                                                                           | P1       |
| FR-DIA-08 | Diary items can reference homework items created for that day                                                                      | P1       |
| FR-DIA-09 | Duplicate entry for same section+date is rejected                                                                                  | P0       |

### 1.6 Attendance Management (FR-ATT)

| ID        | Requirement                                                                     | Priority |
| --------- | ------------------------------------------------------------------------------- | -------- |
| FR-ATT-01 | Class teacher marks attendance per student per date for their section: `present | absent   | late | onLeave` | P0  |
| FR-ATT-02 | Attendance editable until 23:59 school time; Admin can reopen a date (Q-08)     | P0       |
| FR-ATT-03 | Attendance sheet pre-fills the full section roster; fast one-tap marking        | P0       |
| FR-ATT-04 | "Mark all present" bulk action                                                  | P1       |
| FR-ATT-05 | Student sees own attendance history and monthly percentage                      | P0       |
| FR-ATT-06 | Parent sees attendance **only for linked children**                             | P0       |
| FR-ATT-07 | Admin views attendance by class/date and overall attendance %                   | P1       |
| FR-ATT-08 | Marking blocked for configured holidays/weekends (calendar TBD — Q-09)          | P1       |
| FR-ATT-09 | Approved leave automatically sets `onLeave` for those dates                     | P1       |
| FR-ATT-10 | Same student+date is an upsert — never a duplicate record                       | P0       |
| FR-ATT-11 | Teachers can only mark attendance for their assigned sections                   | P0       |

### 1.7 Leave Management (FR-LEV)

| ID        | Requirement                                                                    | Priority |
| --------- | ------------------------------------------------------------------------------ | -------- |
| FR-LEV-01 | Parent or student submits a leave request (from/to dates, type: `sick          | personal | other`, reason)                        | P0  |
| FR-LEV-02 | Status flow: `pending → approved                                               | rejected | cancelled` (terminal states immutable) | P0  |
| FR-LEV-03 | Class teacher (or Admin) approves/rejects with a required comment on rejection | P0       |
| FR-LEV-04 | Requester receives an in-app notification of the decision                      | P0       |
| FR-LEV-05 | Only pending requests can be cancelled, and only by the requester (or Admin)   | P0       |
| FR-LEV-06 | Overlapping leave for the same student+dates is rejected with `409`            | P0       |
| FR-LEV-07 | Parents view leave history **only for linked children**                        | P0       |
| FR-LEV-08 | Backdated leave (past from-date) only approvable by Admin (Q-10)               | P1       |
| FR-LEV-09 | Teachers can only review leave for students in their assigned sections         | P0       |

### 1.8 Homework Management (FR-HW) — Phase 2

| ID       | Requirement                                                                                | Priority |
| -------- | ------------------------------------------------------------------------------------------ | -------- |
| FR-HW-01 | Teacher creates homework: subject, title, description, assigned date, due date, attachment | P1       |
| FR-HW-02 | Homework visible to students of that section and their linked parents                      | P1       |
| FR-HW-03 | Teacher marks per-student status `pending                                                  | done     | notDone` with comment (submission mode TBD — Q-11) | P1  |
| FR-HW-04 | Items past due date are flagged `overdue` automatically                                    | P2       |
| FR-HW-05 | Student text/attachment submissions (only if Q-11 approves submission mode)                | P2       |
| FR-HW-06 | Teachers can only manage homework for their assigned sections                              | P0       |

### 1.9 Study Planner (FR-PLN) — Phase 2

| ID        | Requirement                                                                            | Priority |
| --------- | -------------------------------------------------------------------------------------- | -------- |
| FR-PLN-01 | Teacher/Admin creates planner entries (date range, subject, topic, target) per section | P1       |
| FR-PLN-02 | Students and linked parents view the planner for their section                         | P1       |
| FR-PLN-03 | Students create personal planner items (reminders)                                     | P2       |
| FR-PLN-04 | Students mark personal items completed                                                 | P2       |

### 1.10 Examinations & Results (FR-EXM) — Phase 2

| ID        | Requirement                                                                               | Priority |
| --------- | ----------------------------------------------------------------------------------------- | -------- |
| FR-EXM-01 | Admin defines exams (name, type: `unit                                                    | term     | annual`, date range) | P1  |
| FR-EXM-02 | Admin/teacher defines subjects & max marks per exam per section                           | P1       |
| FR-EXM-03 | Teacher enters marks per student per subject via bulk grid                                | P1       |
| FR-EXM-04 | Marks validated against max marks; absentees explicitly marked                            | P1       |
| FR-EXM-05 | Results published by Admin/teacher; **unpublished results invisible to students/parents** | P0       |
| FR-EXM-06 | Students/parents see published results: subject marks, total, percentage, grade           | P1       |
| FR-EXM-07 | Admin views class summaries and rank lists                                                | P2       |
| FR-EXM-08 | Result export (PDF/CSV) — format TBD (Q-12)                                               | P2       |
| FR-EXM-09 | Only assigned subject teachers enter marks; publish requires teacher-of-subject or Admin  | P0       |

### 1.11 Extracurricular Activities (FR-ACT) — Phase 2

| ID        | Requirement                                                                               | Priority |
| --------- | ----------------------------------------------------------------------------------------- | -------- |
| FR-ACT-01 | Coordinator creates activities (name, description, schedule, venue, instructor, capacity) | P1       |
| FR-ACT-02 | Students enroll (or coordinator enrolls them); capacity enforced with `409` on overflow   | P1       |
| FR-ACT-03 | Coordinator marks participation/attendance per session                                    | P1       |
| FR-ACT-04 | Coordinator records achievements/awards for students                                      | P2       |
| FR-ACT-05 | Students/linked parents view enrolled activities and participation                        | P1       |
| FR-ACT-06 | Coordinators manage only their own activities                                             | P0       |
| FR-ACT-07 | Teachers have read-only visibility of activities                                          | P2       |

### 1.12 Role-based Dashboards (FR-DSH) — Phase 2

| ID        | Requirement                                                                                              | Priority |
| --------- | -------------------------------------------------------------------------------------------------------- | -------- |
| FR-DSH-01 | Each role lands on a dashboard tailored to its capabilities                                              | P1       |
| FR-DSH-02 | **Admin:** counts (students/teachers/classes), today's attendance %, pending leave, recent activity      | P1       |
| FR-DSH-03 | **Teacher:** my sections, today's attendance status, diary status, items awaiting approval               | P1       |
| FR-DSH-04 | **Student:** today's diary, homework due, attendance summary, next exam, activities                      | P1       |
| FR-DSH-05 | **Parent:** one card **per linked child** — attendance today, diary today, pending leave, latest results | P0       |
| FR-DSH-06 | **Coordinator:** my activities, upcoming sessions, enrollment counts                                     | P1       |
| FR-DSH-07 | Dashboard payloads are scoped by the same service-layer guards as detail endpoints                       | P0       |

### 1.13 Notifications (FR-NTF) — Phase 2

| ID        | Requirement                                                                                                                   | Priority |
| --------- | ----------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-NTF-01 | In-app notification center (bell) with unread count                                                                           | P1       |
| FR-NTF-02 | Events notify: leave decision, homework assigned, diary published, result published, activity enrollment, admin announcements | P1       |
| FR-NTF-03 | Mark read (single) and mark-all-read                                                                                          | P1       |
| FR-NTF-04 | Recipients computed **server-side** from role + student links                                                                 | P0       |
| FR-NTF-05 | Parent notifications scoped strictly to their linked children                                                                 | P0       |
| FR-NTF-06 | No notification content for unpublished results/draft diaries                                                                 | P0       |

---

## 2. Non-Functional Requirements (NFR)

| ID     | Category       | Requirement                                                                                                                                  |
| ------ | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-01 | Security       | All student-scoped data access authorized at API/query level; parent scoping enforced in service layer (see `10-AUTHENTICATION-SECURITY.md`) |
| NFR-02 | Security       | Passwords hashed by Better Auth; never stored, logged, or returned in plain text                                                             |
| NFR-03 | Security       | All mutations require an authenticated session + same-origin check (CSRF defense)                                                            |
| NFR-04 | Security       | Rate limiting: auth endpoints strict; general API per-user/IP limits                                                                         |
| NFR-05 | Security       | Zod validation on every endpoint; unvalidated input never reaches Mongoose                                                                   |
| NFR-06 | Security       | No secrets in the repository; environment variables only                                                                                     |
| NFR-07 | Performance    | List endpoints p95 < 400 ms (corpora up to ~10k records)                                                                                     |
| NFR-08 | Performance    | Dashboard endpoints p95 < 800 ms                                                                                                             |
| NFR-09 | Availability   | 99.5% uptime during school hours (07:00–18:00 school time)                                                                                   |
| NFR-10 | Usability      | Attendance for a 40-student section in < 60 seconds                                                                                          |
| NFR-11 | Usability      | Core flows usable at 360 px viewport width                                                                                                   |
| NFR-12 | Accessibility  | WCAG 2.1 AA: keyboard navigable, labeled inputs, ≥4.5:1 contrast                                                                             |
| NFR-13 | Data integrity | Attendance unique per (student, date); leave overlap prevention; referential checks in service layer                                         |
| NFR-14 | Auditability   | Key actions (login, role change, result publish, leave decision, diary publish) written to audit log                                         |
| NFR-15 | Backup         | Daily automated DB backups, 30-day retention, documented restore drill                                                                       |
| NFR-16 | Compatibility  | Latest 2 versions of Chrome, Edge, Firefox, Safari                                                                                           |
| NFR-17 | Localization   | Dates/times rendered in configurable school timezone (Q-13)                                                                                  |
| NFR-18 | Error handling | Consistent JSON error envelope; no stack traces in production                                                                                |
| NFR-19 | Data retention | Archive-not-delete default; hard deletion per approved policy (Q-14)                                                                         |

---

## 3. Gap Analysis — Missing Business Requirements Identified

The brief did not specify the following. **No rule has been invented** — each is an open question (Q-xx) tracked in [`14-PROJECT-STATUS.md`](./14-PROJECT-STATUS.md).

| #   | Missing area                          | Why it matters                              | Proposed default (needs approval)                             |
| --- | ------------------------------------- | ------------------------------------------- | ------------------------------------------------------------- |
| 1   | Account provisioning (Q-01)           | Can anyone self-sign up?                    | Admin-created accounts + invite emails                        |
| 2   | Password reset & email channel (Q-02) | Reset needs email/SMS                       | SMTP provider; v1 fallback: Admin manual reset                |
| 3   | Academic year/term model (Q-03)       | Attendance, classes, exams belong to a year | Single `academicYear` string on records; year mgmt UI Phase 2 |
| 4   | Diary publish/lock semantics (Q-04)   | Edit after parents saw it?                  | Publish state; post-publish edits allowed, audited            |
| 5   | Timetable (Q-05)                      | Diary subjects imply one                    | Out of scope v1; diary subjects free-form per day             |
| 6   | Notification channels (Q-06)          | In-app vs email vs SMS                      | In-app only in v1                                             |
| 7   | Multi-tenancy (Q-07)                  | One school or many?                         | Single school per deployment                                  |
| 8   | Attendance freeze window (Q-08)       | When is data frozen?                        | Edit until 23:59; Admin can reopen a date                     |
| 9   | Holiday/weekend calendar (Q-09)       | No marking on holidays                      | Configurable weekends; holiday list Phase 2                   |
| 10  | Leave backdating (Q-10)               | Approve past leave?                         | Admin-only for past dates                                     |
| 11  | Homework submission model (Q-11)      | Mark-done vs file submissions               | v1 (Phase 2) teacher mark-done; submissions deferred          |
| 12  | Grading/report card (Q-12)            | Grades & PDF format                         | Percentage + Admin-configured letter bands                    |
| 13  | Timezone (Q-13)                       | "Today" differs by locale                   | Single configurable school timezone                           |
| 14  | Data retention for minors (Q-14)      | Legal deletion policy                       | Archive default; hard delete only via audited Admin request   |
| 15  | Sibling/multi-child linking (Q-15)    | One parent, many children?                  | One parent account links to N students (assumed)              |

## 4. Business Rules Confirmed (from brief)

- **BR-01:** Parents/Guardians access **only** their linked children — enforced at backend API **and** database query level; frontend restrictions are cosmetic only.
- **BR-02:** Five roles: Admin, Teacher, Student, Parent/Guardian, Activity Coordinator.
- **BR-03:** Phase 1 / Phase 2 module split as defined in `01-PROJECT-OVERVIEW.md` §4.
- **BR-04:** Tech stack is fixed; substitutions require approval.
- **BR-05:** Documentation precedes all application code.
- **BR-06:** Results visibility: unpublished results are never returned to students/parents (derived from FR-EXM-05 + BR-01).
- **BR-07:** Section-scoped writes (attendance, diary, homework, leave review) are limited to the teacher's assigned sections (derived from FR-TEA-05).

## 5. Explicitly NOT Decided

Listed so no developer invents rules during implementation:

- Grading scale, rank policy, report card layout.
- Parent–teacher messaging (out of scope unless approved).
- Minimum password policy beyond proposal: **min 8 chars, ≥1 uppercase, ≥1 digit** (pending approval).
- Fee, transport, timetable, library modules.
- Whether students see _other_ students' results (default **no** — consistent with BR-01 spirit).
