# 09 — UI/UX Guidelines

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-24
**Stack:** Tailwind CSS + shadcn/ui (Radix primitives)

---

## 1. Design Principles

1. **Task-first** — the two highest-frequency tasks (attendance marking, diary writing) must be reachable in ≤ 2 clicks from any dashboard.
2. **Calm & institutional** — clean, trustworthy, low-noise; not playful. Parents and admins are the longest-session users.
3. **Scannable data** — tables and cards over prose; status always color + text (never color alone).
4. **Safe by default** — destructive actions confirm; publish/approve actions show consequence text.
5. **Mobile-class** — every Phase 1 flow works at 360 px (NFR-11).

---

## 2. Design Tokens (Tailwind)

| Token                            | Value                 | Usage                              |
| -------------------------------- | --------------------- | ---------------------------------- |
| `--primary`                      | Indigo 600 `#4f46e5`  | Primary actions, links, active nav |
| `--primary-foreground`           | White                 | Text on primary                    |
| `--background` / `--foreground`  | `#ffffff` / `#111827` | Page canvas                        |
| `--muted` / `--muted-foreground` | `#f3f4f6` / `#6b7280` | Secondary surfaces, hints          |
| `--destructive`                  | Red 600 `#dc2626`     | Delete/reject, errors              |
| `--success`                      | Green 600 `#16a34a`   | Present, approved                  |
| `--warning`                      | Amber 600 `#d97706`   | Late, pending, overdue             |
| `--border`                       | `#e5e7eb`             | Dividers, input borders            |
| `--radius`                       | `0.5rem`              | Card/input rounding                |

### Semantic status colors (used everywhere via `StatusBadge`)

| Domain         | Colors                                                                              |
| -------------- | ----------------------------------------------------------------------------------- |
| Attendance     | present `success` · absent `destructive` · late `warning` · onLeave `secondary`     |
| Leave          | pending `warning` · approved `success` · rejected `destructive` · cancelled `muted` |
| Diary/Homework | draft `muted` · published/`done` `success` · overdue `destructive`                  |
| Results        | published `success` · draft `muted`                                                 |
| Activities     | active `success` · draft `muted` · cancelled `destructive`                          |

### Typography

- Font: **Inter** (or system stack fallback).
- Scale: `text-xs` meta · `text-sm` table/body · `text-base` forms · `text-xl` page titles · `text-2xl` stat numbers.
- Headings sentence case; buttons sentence case ("Mark present", not "MARK PRESENT").

---

## 3. Layout System

```
Desktop (≥1024)                      Mobile (<768)
┌────────┬──────────────────┐        ┌─────────────────┐
│        │ Topbar           │        │ Topbar ☰        │
│ Sidebar│ (breadcrumb, 🔔, │        ├─────────────────┤
│ (nav)  │  user menu)      │        │ Content         │
│        ├──────────────────┤        │ (drawer nav)    │
│        │ Content          │        └─────────────────┘
└────────┴──────────────────┘
```

- Sidebar: 240 px fixed; collapses to icon rail at `lg`; drawer below `md`.
- Content max-width: `max-w-7xl`, padding `px-4 md:px-6`.
- Page header pattern: title + subtitle left, 1–2 primary actions right.
- Cards: `rounded-lg border bg-card p-4` (shadcn Card).

---

## 4. Core Components & Usage

| Component        | Guideline                                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Buttons**      | Primary = filled indigo; secondary = outline; destructive = red outline/filled for confirm. Loading state disables + spinner. One primary action per view region.    |
| **Forms**        | Label above input; required marked `*`; helper text `text-sm text-muted-foreground`; errors `text-sm text-destructive` directly under field (aria-linked).           |
| **Tables**       | Sticky header; zebra optional; row actions in `⋯` menu; empty state row; pagination footer (page size 20/50/100). Mobile → stacked cards.                            |
| **Dialogs**      | Confirm dialogs state consequence: "Publishing locks this diary entry for parents." Destructive confirm requires explicit button text ("Archive student", not "OK"). |
| **Toasts**       | Success (3 s) for saves; errors persist until dismissed; use `sonner`.                                                                                               |
| **Badges**       | `StatusBadge` only — no ad-hoc colored text.                                                                                                                         |
| **Dates**        | Display `24 Dec 2026`; inputs `YYYY-MM-DD` (`<input type="date">` native). School timezone (Q-13).                                                                   |
| **Skeletons**    | Loading = skeleton rows matching layout, no full-page spinner except route transitions.                                                                              |
| **Empty states** | Icon + sentence + next-step button ("No diary entries yet → Create today's entry").                                                                                  |
| **Errors**       | `ErrorState` with retry; 403 → "You don't have access to this" (no data).                                                                                            |

---

## 5. Page Patterns

### 5.1 List pages (students, leave, homework…)

`PageHeader → FilterBar (search + selects + date range + reset) → DataTable → Pagination`

### 5.2 Form pages

`PageHeader → Card(Form) [sections] → sticky footer: Cancel / Save` — server field errors mapped inline; success → toast + redirect to detail.

### 5.3 Detail pages

`PageHeader (name + status badge + actions) → Tabs (overview sub-pages)`.

### 5.4 Dashboards

Role-specific, built from `StatCard` grids + 2-column widgets (activity list + pending actions). **Parent dashboard:** responsive grid of `ChildCard`s, each with child name, section, today status chips, and quick links. Cards ordered oldest-linked-first.

---

## 6. Critical Flow Specifications

### 6.1 Attendance grid (⭐ NFR-10)

- Columns: `# | Student name | P | A | L | LV | note (icon)`.
- Status = segmented buttons; selected state = semantic color + `aria-pressed`.
- Header actions: **Mark all present**, **Reset**, **Save** (sticky on mobile).
- Save single request; show "Saved at 08:15" timestamp; offline/blocked state explains failure.
- Keyboard: arrow keys move focus between cells; `P/A/L/V` keys set status (a11y).
- Guard: if date frozen → banner "Attendance locked — request Admin reopen".

### 6.2 Leave review (teacher)

- Queue sorted oldest-pending first; card shows child, dates, duration, reason, requester.
- **Approve** (one click + confirm) / **Reject** (dialog with **required** comment).
- After action → optimistic removal + toast; `409` if already reviewed → refresh.

### 6.3 Diary editor

- Dynamic rows: `subject (select from class subjects) | topic | notes | homework ref (+)`.
- "Add subject", "General remarks", attachments (Phase 2 storage TBD).
- Sticky **Save draft** / **Publish** (confirm: "Students and parents will see this entry").
- Unsaved-changes navigation guard.

### 6.4 Parent child switcher

- On mobile: horizontal chip selector above content; desktop: card grid on dashboard, sidebar-less selector on child pages.
- URL always reflects child (`/parent/children/:id/attendance`) for shareable/bookmarkable views.
- Unknown/unlinked ID → `ForbiddenState` ("This child isn't linked to your account") — **never a blank page or another child's data**.

---

## 7. Accessibility (WCAG 2.1 AA — NFR-12)

- All inputs `<label>`-linked; errors `aria-describedby` + `aria-invalid`.
- Focus visible (`focus-visible:ring-2`); skip-to-content link.
- Contrast ≥ 4.5:1 body, ≥ 3:1 large text/icons.
- Dialogs: focus trap + `Esc` (Radix default — keep it).
- Status conveyed by text + color; icon-only buttons have `aria-label`.
- Tables use `<th scope>`; live regions for async save messages.
- Fully keyboard-operable core flows (no mouse-only actions).

---

## 8. Responsive Breakpoints

| Breakpoint | Behavior                                                             |
| ---------- | -------------------------------------------------------------------- |
| `< 640`    | Single column; tables → cards; sticky save bars; chip child selector |
| `640–767`  | Two-column stat cards                                                |
| `768–1023` | Sidebar as drawer; tables full                                       |
| `≥ 1024`   | Fixed sidebar + icon rail option                                     |
| `≥ 1280`   | Wide dashboard grids (4-col stats)                                   |

---

## 9. Content & Voice

- English (v1); sentence case; plain language for parents (avoid jargon like "sectionId").
- Errors: say what happened + what to do ("Couldn't save: attendance for this date is locked. Ask an administrator to reopen it.").
- Dates in notifications: absolute ("24 Dec") not "today" (pushed items age).
- Empty ≠ error tone.

---

## 10. Iconography & Assets

- Icons: `lucide-react` (shadcn default). No emoji as UI icons.
- No stock photos; student photos optional upload (FR-STU-09) with initials-avatar fallback.
- Loading illustration minimal.

---

## 11. Do / Don't

| Do                                                         | Don't                                                 |
| ---------------------------------------------------------- | ----------------------------------------------------- |
| Show permission-relevant actions only via `PermissionGate` | Assume hidden button = security (BR-01: API enforces) |
| Confirm destructive/publish actions with consequence text  | Silent deletes                                        |
| One primary action per region                              | Multiple competing primary buttons                    |
| Status via `StatusBadge`                                   | Ad-hoc colored pills                                  |
| Inline field errors from API `details`                     | Generic "something went wrong" only                   |
| Paginate server-side                                       | Fetch-all lists                                       |
| Skeletons matching layout                                  | Full-page spinners for small updates                  |
