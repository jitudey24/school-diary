# 11 — Implementation Roadmap

**Project:** School Diary
**Status:** Phase 1B approved on 2026-12-27; implementation in progress
**Last updated:** 2026-12-25
**Rule:** No application code until documentation is approved (BR-05) — satisfied 2026-12-25.

---

## 1. Overview

| Phase                     | Duration (est.) | Modules                                        | Gate     |
| ------------------------- | --------------- | ---------------------------------------------- | -------- |
| **0 — Setup**             | 2–3 days        | Monorepo scaffold, CI, DB, auth wiring         | AC-0     |
| **1A — Core backbone**    | 1.5 weeks       | Auth/AuthZ, users, students, classes, teachers | AC-1A    |
| **1B — Daily operations** | 1.5 weeks       | Diary, attendance, leave                       | AC-1B    |
| **2A — Academics**        | 1.5 weeks       | Homework, planner, exams/results               | AC-2A    |
| **2B — Engagement**       | 1 week          | Activities, dashboards, notifications          | AC-2B    |
| **Hardening**             | 3–5 days        | Security suites, perf, a11y, UAT               | AC-FINAL |

Estimates assume 1–2 developers. Each milestone ends with a review against its acceptance criteria.

---

## 2. Phase 0 — Setup & Foundation

**Tasks**

- [x] Scaffold monorepo (Q-18 decided: root-level workspaces): `web/`, `api/`, `docs/`
- [x] TypeScript configs, ESLint/Prettier, path aliases
- [x] Express app skeleton: middleware chain, error handler, `/health`, pino logging (08 §5–6)
- [x] Zod env loader; `.env.example`
- [x] Mongoose connection + `indexes.ts`
- [x] Better Auth configured with Mongo adapter; login/logout/session working against curl
- [x] Next.js scaffold: root layout, providers, `/login` page calling Better Auth client
- [ ] CI pipeline: typecheck + lint + test on PR
- [x] Test harness: vitest + supertest + test DB (12 §3)

> Better Auth, the Next.js `/login` scaffold and the test harness were deferred from Phase 0 to Phase 1A by D-09 and are now delivered. **CI (task 6) remains the only open Phase 0 item.**

**Acceptance criteria — AC-0**

1. `GET /health` returns `{ status: "ok", db: "up" }`.
2. Login via `POST /api/auth/sign-in/email` sets an httpOnly cookie; `get-session` returns the user.
3. A sample protected route returns `401` without cookie, `200` with cookie.
4. CI green on empty app (lint + typecheck + smoke test).
5. No business modules yet — only infrastructure.

---

## 3. Phase 1A — Core Backbone

**Tasks**

- [x] Capability map + `requireRole`/`requireCapability` middleware (03 §2)
- [x] `lib/scope.ts`: actor hydration, `resolveLinkedStudentIds`, `resolveAssignedSectionIds` + **unit tests**
- [x] Users module (admin CRUD, ban/unban, audit)
- [x] Teachers module (CRUD + linked users)
- [x] Classes & sections module (CRUD, rosters, teacher assignments)
- [x] Students module (CRUD, search, archive, CSV)
- [x] Guardian links module (link/unlink, partial unique index)
- [x] Admin frontend: layouts, users, teachers, classes, students pages (07 §2)
- [x] Audit logging for all mutations

**Acceptance criteria — AC-1A**

1. Admin can create: user → teacher record → class → section → student → link guardian; each step visible in UI.
2. Duplicate admissionNo / email / assignment → `409`.
3. Teacher sees only assigned sections in list endpoints (seeded test proves it).
4. **Parent-escape smoke: after linking, parent can read linked student; unlinked student ID → `403`.**
5. Unlinking a guardian → next request returns `403` for that student (live-link test).
6. Archive flow: archived student disappears from active rosters but remains in history.
7. Unit tests for scope resolvers ≥ 90% branch coverage.
8. Every mutation writes an audit row (verified in integration tests).

---

## 4. Phase 1B — Daily Operations

**Tasks**

- [ ] Diary module: draft/publish, unique (section, date), teacher UI editor, student/parent read views; published edits audited (Q-04)
- [ ] Attendance module: bulk upsert, roster grid UI, "mark all present", summaries, reopen (admin); freeze at 23:59 Asia/Dhaka (Q-08)
- [ ] Leave module: request/approve/reject/cancel, state machine, overlap check, notifications stub; past-date approval Admin-only (Q-10)
- [ ] Parent views: linked children diary/attendance/leave pages + child switcher
- [ ] Teacher views: attendance marking flow, leave queue
- [ ] Scope filters for every new endpoint (05 §7.3 table updated)

**Acceptance criteria — AC-1B**

1. Teacher marks a 40-student section end-to-end in < 60 s (NFR-10, timed E2E).
2. Re-saving attendance upserts — row count unchanged (FR-ATT-10 test).
3. Diary: draft invisible to students/parents; published visible only to that section (integration test per role).
4. Leave: overlap → `409`; reject without comment → `422`; cancel non-pending → `409`.
5. Parent requesting another child's attendance/diary/leave → `403` **in all 9 parent-escape cases**.
6. Teacher attempting attendance for non-assigned section → `403`.
7. Approved leave flips student status to `onLeave` (FR-ATT-09) when Phase 1B automation enabled.
8. Attendance freeze: edit after 23:59 → `403` until admin reopen.
9. All Phase 1 UI flows usable at 360 px.

---

## 5. Phase 2A — Academics

**Tasks**

- [ ] Homework module (teacher CRUD, per-student status, student/parent read)
- [ ] Study planner (section entries + personal student items)
- [ ] Exams module: exam CRUD, subject/maxMarks config, bulk marks entry grid
- [ ] Results: validation vs maxMarks, publish/unpublish, student/parent published views, grade computation (Q-12 bands)
- [ ] Phase 2 frontend pages per 07 §2

**Acceptance criteria — AC-2A**

1. Marks > maxMarks or negative → `422`.
2. **Unpublished results: student/parent endpoints return empty/`403` — zero leakage (FR-EXM-05 test).**
3. After publish, the same student sees results; after unpublish, hidden again.
4. Teacher enters marks only for assigned subject; foreign section → `403`.
5. Homework visible only to own section students + their linked parents.
6. Personal planner items visible only to their owner (`studentId = me` test).
7. Overdue flag appears after due date without manual action (FR-HW-04).

---

## 6. Phase 2B — Engagement

**Tasks**

- [ ] Activities module (coordinator ownership, enroll/withdraw, capacity, participation, achievements)
- [ ] Dashboards: five role dashboards (06 §10.6), parent per-child aggregation
- [ ] Notifications: event fan-out (server-side recipient computation), bell UI, read state
- [ ] Announcements (admin broadcast)

**Acceptance criteria — AC-2B**

1. Coordinator can only edit own activities → foreign edit `403`.
2. Enrollment beyond capacity → `409` (test with full activity).
3. Parent dashboard array contains **exactly** linked children — seeded unlinked child absent (FR-DSH-05 test).
4. Notification for leave decision reaches requester; parent notifications never reference unlinked children (FR-NTF-05 test).
5. Unpublished results/draft diary generate **no** notifications (FR-NTF-06 test).
6. Unread badge count matches list count.
7. All five dashboards < 800 ms p95 on seeded dataset (NFR-08).

---

## 7. Hardening & Release

**Tasks**

- [ ] Full security suite green (10 §10) — zero failures
- [ ] Load test: attendance marking + dashboards on 500-student seed (NFR-07/08)
- [ ] Accessibility audit (axe) — zero critical violations
- [ ] Cross-browser pass (NFR-16)
- [ ] Backup/restore drill (NFR-15)
- [ ] UAT script with real stakeholders (admin/teacher/parent personas)
- [ ] Resolve or formally defer all Q-xx open questions

**Acceptance criteria — AC-FINAL**

1. 100% of P0 functional requirements (02 §1) demonstrated in UAT.
2. Security suites: 0 failures; parent escape suite 100% pass.
3. Performance budgets met (NFR-07/08).
4. Accessibility: no critical/serious axe violations.
5. Restore-from-backup drill completed and documented (13-DEPLOYMENT §7).
6. All open questions closed or explicitly deferred with owner sign-off (14-PROJECT-STATUS).
7. Documentation updated to match final implementation (consistency review).

---

## 8. Dependency / Build Order Notes

```
Phase 0 ──► 1A (users/students/classes need auth+scope)
        ──► 1B (diary/attendance/leave need 1A data model)
        ──► 2A (homework/exams need sections+teachers)
        ──► 2B (dashboards/notifications aggregate everything)
        ──► Hardening
```

- Scope helpers (`lib/scope.ts`) are the **critical path** — built in 1A, used everywhere.
- Notifications stub interface defined in 1B, implemented in 2B (avoids rework).
- No phase begins until the previous phase's AC are met or waived in writing.

---

## 9. Risk Register

| Risk                                | Impact                         | Mitigation                                                                   |
| ----------------------------------- | ------------------------------ | ---------------------------------------------------------------------------- |
| Parent-scope bug ships              | **Critical** (BR-01 violation) | Escape suites in CI; scope helpers centralized (G-10); PR checklist (10 §11) |
| Better Auth/Express cookie mismatch | Login broken in prod           | Phase 0 spike proves flow with curl + browser before features                |
| Scope creep (fees, timetable…)      | Delay                          | Out-of-scope list (01 §4.3); changes go through Q-xx review                  |
| Unresolved Q-xx blockers            | Rework                         | Weekly decision review; defaults documented pending approval                 |
| Single dev bus factor               | Delay                          | Docs + tests as onboarding artifacts (AGENTS.md)                             |


### Phase 1B approved business defaults (2026-12-27)

- Q-03: `academicYear` remains a string label; year-management UI deferred to Phase 2.
- Q-07: Single school per deployment; multi-tenancy excluded from v1.
- Q-04: Published diary edits allowed with audit event and updated timestamp.
- Q-08: Attendance editable until 23:59 in `Asia/Dhaka`; Admin may reopen after freeze.
- Q-09: Weekend days configurable; holiday calendar deferred to Phase 2.
- Q-10: Only Admin may approve backdated leave.
- Q-13: School timezone is `Asia/Dhaka` in v1.
