# 07 — Frontend Structure

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-25
**Framework:** Next.js (App Router) + TypeScript · Tailwind CSS + shadcn/ui

---

## 1. Principles

**Visual system:** Midnight Navy (`#142B3B`), Fresh Teal (`#20B8A5`), and Warm Cream (`#F5F2E9`). Shared CSS tokens also theme shadcn surfaces and the sidebar; dark mode uses the same palette family.

1. **Presentation only.** The frontend never decides authorization — Express does. Frontend role/capability checks only control what is _rendered_ (cosmetic).
2. **One typed API client.** All network calls go through `lib/api.ts` — no raw `fetch` elsewhere.
3. **Server Components first** for initial data; Client Components for interactivity (forms, grids).
4. **Role-scoped layouts** via route groups; `src/proxy.ts` (Next 16's middleware — renamed from `middleware.ts`) redirects requests to protected routes when the session cookie is absent (redirect ≠ security). It never redirects `/login` based only on cookie presence: stale/forged cookies must not cause a `/login → / → /login` loop. Cookie presence is only a fast-path; session and role correctness are proven server-side by layouts calling `GET /api/v1/me`.
5. **Consistent patterns:** every list page = filter bar + table + pagination; every form = zodResolver + server error mapping.
6. **Request-time session reads need `export const instant = false`.** With Next 16 `cacheComponents`, segments that read cookies/headers at request time (root `page.tsx` + every role layout) must opt out of static prerendering; the blessed migration flag is documented in `node_modules/next/dist/docs/authentication-with-cache-components.md`.

---

## 2. Route Map

```
app/
├── (public)/
│   ├── login/page.tsx
│   ├── register/page.tsx             Student signup + Parent/Guardian request form (FR-AUTH-01)
│   ├── forgot-password/page.tsx      (not built — blocked on Q-02 email provider)
│   └── reset-password/page.tsx       (not built — blocked on Q-02 email provider)
│
├── (admin)/admin/                     ← layout: requireRole("admin")
│   ├── layout.tsx                     (AdminSidebar + Topbar)
│   ├── page.tsx                       → Admin Dashboard (FR-DSH-02)
│   ├── parent-requests/page.tsx       Admin approval queue\n│   ├── students/
│   │   ├── page.tsx                   list + filters (FR-STU-03)
│   │   ├── new/page.tsx               create (FR-STU-01)
│   │   └── [studentId]/
│   │       ├── page.tsx               profile: tabs (Profile | Attendance | Diary | Leave | Results)
│   │       ├── edit/page.tsx
│   │       └── guardians/page.tsx     link/unlink guardians (FR-STU-05/06)
│   ├── classes/
│   │   ├── page.tsx                   class/section tree (FR-CLS-01…07)
│   │   └── [sectionId]/page.tsx       roster + assignments
│   ├── teachers/
│   │   ├── page.tsx
│   │   └── [teacherId]/page.tsx
│   ├── users/page.tsx                 user accounts & roles (FR-AUTH-01)
│   ├── attendance/page.tsx            school-wide attendance viewer (FR-ATT-07)
│   ├── leave/page.tsx                 all leave requests (FR-LEV review)
│   ├── exams/                         (Phase 2)
│   │   ├── page.tsx
│   │   ├── new/page.tsx
│   │   └── [examId]/
│   │       ├── page.tsx               config + subject rows
│   │       └── results/page.tsx       publish workflow (FR-EXM-05)
│   ├── reports/page.tsx
│   ├── audit-logs/page.tsx
│   └── settings/page.tsx
│
├── (teacher)/teacher/                 ← layout: requireRole("teacher")
│   ├── layout.tsx
│   ├── page.tsx                       → Teacher Dashboard (FR-DSH-03)
│   ├── diary/
│   │   ├── page.tsx                   history for my sections
│   │   └── new/page.tsx               create entry (FR-DIA-01/02)
│   │   └── [entryId]/page.tsx         edit + publish (FR-DIA-03)
│   ├── attendance/
│   │   ├── page.tsx                   pick section+date
│   │   └── mark/page.tsx              ⭐ marking grid (FR-ATT-03/04, NFR-10)
│   ├── leave/page.tsx                 approve/reject queue (FR-LEV-03)
│   ├── homework/                      (Phase 2)
│   │   ├── page.tsx · new/page.tsx · [id]/page.tsx · [id]/status/page.tsx
│   ├── planner/                       (Phase 2)
│   └── exams/[examId]/marks/page.tsx  (Phase 2) bulk marks grid
│
├── (student)/student/                 ← layout: requireRole("student")
│   ├── layout.tsx
│   ├── page.tsx                       → Student Dashboard: welcome, own profile, My Diary, Attendance, Leave Requests (FR-DSH-04)
│   ├── diary/page.tsx
│   ├── attendance/page.tsx            own history + % (FR-ATT-05)
│   ├── homework/page.tsx              (Phase 2)
│   ├── planner/page.tsx               (Phase 2)
│   ├── results/page.tsx               published only (FR-EXM-06)
│   ├── activities/page.tsx            (Phase 2)
│   └── leave/
│       ├── page.tsx                   own requests
│       └── new/page.tsx               request leave (FR-LEV-01)
│
├── (parent)/parent/                   ← layout: requireRole("parent")
│   ├── layout.tsx
│   ├── page.tsx                       → Parent Dashboard per-child cards (FR-DSH-05)
│   ├── children/page.tsx              child switcher/selector
│   ├── children/[studentId]/
│   │   ├── page.tsx                   overview
│   │   ├── attendance/page.tsx        ⭐ linked-only (FR-ATT-06)
│   │   ├── diary/page.tsx             ⭐ linked-only (FR-DIA-05)
│   │   ├── leave/
│   │   │   ├── page.tsx               history (FR-LEV-07)
│   │   │   └── new/page.tsx           request for THIS child (FR-LEV-01)
│   │   ├── homework/page.tsx          (Phase 2)
│   │   ├── planner/page.tsx           (Phase 2)
│   │   ├── results/page.tsx           (Phase 2, published only)
│   │   └── activities/page.tsx        (Phase 2)
│   └── notifications/page.tsx
│
├── (coordinator)/coordinator/         ← layout: requireRole("coordinator")
│   ├── layout.tsx
│   ├── page.tsx                       → Coordinator Dashboard (FR-DSH-06)
│   ├── activities/
│   │   ├── page.tsx · new/page.tsx
│   │   └── [activityId]/
│   │       ├── page.tsx               detail + schedule
│   │       ├── enroll/page.tsx        roster management (FR-ACT-02)
│   │       ├── participation/page.tsx session marking (FR-ACT-03)
│   │       └── achievements/page.tsx  (Phase 2)
│   └── students/page.tsx              minimal roster for enrollment
│
├── (shared)/
│   ├── notifications/page.tsx         inbox (FR-NTF-01/03)
│   ├── settings/profile/page.tsx      own profile + change password
│   └── not-found/page.tsx · error.tsx · loading.tsx
│
├── api/export/students/route.ts      CSV passthrough → `GET /api/v1/students/export` (streamed through the one typed client)
├── error.tsx                         route error boundary: API outage/5xx → retry UI (never a redirect loop)
├── layout.tsx                         root: providers + Toaster
└── page.tsx                           → public landing page; role dashboards require sign-in
```

> Parent child-scoping in URLs (`/parent/children/[studentId]`) is **cosmetic navigation only** — the API independently rejects unlinked IDs with `403`. A parent hand-typing an unlinked student ID sees an error state, never data.

---

## 3. Component Architecture

```
components/
├── ui/                          shadcn/ui generated (button, input, table, dialog…)
├── layout/
│   ├── AppShell.tsx             sidebar + topbar frame
│   ├── RoleSidebar.tsx          nav built from capability list
│   ├── Topbar.tsx               breadcrumb, notification bell, user menu
│   └── MobileNav.tsx            responsive drawer (< 768px)
├── dashboard/
│   ├── StatCard.tsx
│   ├── ChildCard.tsx            ⭐ parent per-child card (FR-DSH-05)
│   ├── TodayDiaryPreview.tsx
│   └── PendingActionsList.tsx
├── diary/
│   ├── DiaryEditor.tsx          dynamic subject-item rows (FR-DIA-02)
│   ├── DiaryCard.tsx            read view for S/P
│   └── PublishButton.tsx
├── attendance/
│   ├── AttendanceGrid.tsx       ⭐ roster grid, one-tap status, "all present" (FR-ATT-03/04)
│   ├── StatusPill.tsx
│   └── AttendanceSummary.tsx    monthly heat/percentage (FR-ATT-05)
├── leave/
│   ├── LeaveForm.tsx            date range + type + reason (FR-LEV-01)
│   ├── LeaveStatusBadge.tsx
│   └── LeaveReviewActions.tsx   approve/reject + comment dialog (FR-LEV-03)
├── students/
│   ├── StudentTable.tsx · StudentForm.tsx · GuardianLinkManager.tsx
├── classes/
│   ├── ClassTree.tsx · SectionForm.tsx · TeacherAssignmentTable.tsx
├── common/
│   ├── DataTable.tsx            sort/filter/pagination wrapper
│   ├── FilterBar.tsx
│   ├── ConfirmDialog.tsx
│   ├── EmptyState.tsx · ErrorState.tsx · PageSpinner.tsx
│   ├── PermissionGate.tsx       ⭐ renders children only if capability (COSMETIC)
│   └── StatusBadge.tsx
└── notifications/
    ├── NotificationBell.tsx · NotificationList.tsx
```

### 3.1 `PermissionGate` (explicitly cosmetic)

```tsx
// Renders children only when capability present.
// NEVER a substitute for API authorization (BR-01).
<PermissionGate capability="attendance:mark">
  <MarkAttendanceButton />
</PermissionGate>
```

---

## 4. Data Layer

### 4.1 API client (`lib/api.ts`)

- `apiGet<T>(path, params)` / `apiPost<T>` / `apiPatch` / `apiDelete`.
- Always `credentials: "include"` (session cookie).
- Parses `{ data }` / `{ error }` envelopes; throws `ApiError { code, message, details }`.
- 401 → redirect `/login`; 403 → `ForbiddenState` (never silently swallowed).

### 4.2 Server data fetching

- Server Components call the same client with forwarded `cookies()`.
- Fresh per request (no stale caching of scoped data). Client mutations → `router.refresh()` or targeted `useSWR`/`useQuery` invalidation.

### 4.3 Mutations (Client Components)

- Forms: `react-hook-form` + `zodResolver` using schemas shared from `lib/schemas/*` (mirroring backend Zod — backend remains authoritative).
- Field errors mapped from `error.details[]` by `path`.
- Success → toast + navigation; `409` → friendly conflict message.

### 4.4 Types (`lib/types.ts`)

Generated/mirrored from API responses — one interface per DTO (`StudentDTO`, `DiaryEntryDTO`, `LeaveRequestDTO`, `ParentDashboardDTO`…). **No raw Mongoose shapes leak to the client** (response shaping happens in Express).

---

## 5. State Management

| State                | Solution                                                                           |
| -------------------- | ---------------------------------------------------------------------------------- |
| Session/user         | Better Auth client + `/api/auth/get-session`; `AuthProvider` context               |
| Capabilities         | Derived from `user.role` via shared `capabilityMap` (mirror of backend) — cosmetic |
| Server data          | Server Components + SWR for client refresh                                         |
| Forms                | react-hook-form                                                                    |
| UI (toasts, dialogs) | shadcn sonner/radix                                                                |
| Global store         | **None** — no Redux/Zustand needed for v1                                          |

---

## 6. Key UX Flows

### 6.1 Attendance marking (NFR-10: < 60 s for 40 students)

1. Teacher → `/teacher/attendance` → pick section (default: first assigned) + date (default: today).
2. Grid loads roster pre-filled with existing statuses.
3. Tap status cells; `Mark all present` button; optional note per student.
4. Save → `POST /attendance/bulk` (single request) → toast + last-saved indicator.

### 6.2 Parent opens dashboard

1. `/login` → role `parent` → `/parent`.
2. Server fetches `/dashboards/parent` → one `ChildCard` per **linked** child.
3. Card actions route to `/parent/children/[studentId]/…` — every subsequent API call passes the ID, which Express validates against live links.

### 6.3 Diary publish

1. Teacher creates draft (`POST /diary`) with dynamic subject rows.
2. Publish (`POST /diary/:id/publish`) → server sets `publishedAt` + notification fan-out (Phase 2).
3. Students/parents of the section see it immediately; drafts never returned to them (filtered by `status` server-side).

---

## 7. Responsive & Accessibility

- Breakpoints: `sm 640 / md 768 / lg 1024 / xl 1280`. Tables → card lists below `md`.
- Sidebar collapses to drawer `< 768px`.
- WCAG 2.1 AA (NFR-12): focus rings, labeled inputs, `aria-live` for async status, keyboard-operable grids (arrow-key cell navigation in `AttendanceGrid`).
- Dates rendered via `date-fns` in `SCHOOL_TIMEZONE` (Q-13).

---

## 8. File/Directory Layout (as built in Phase 0)

```
school-diary/
├── web/                    Next.js frontend (structure above)
├── api/                    Express backend (see 08-BACKEND-STRUCTURE.md)
├── docs/                   this documentation set
├── package.json            npm workspaces: ["api", "web"] + shared scripts
├── .prettierrc · .gitignore
└── README.md · AGENTS.md
```

> Layout decided per **Q-18** (D-07): root-level `web/` + `api/` npm workspaces. A shared schema package (`packages/shared`) was not created in Phase 0 — packaging of shared Zod schemas is deferred to Phase 1A.
