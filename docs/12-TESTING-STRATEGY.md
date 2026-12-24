# 12 — Testing Strategy

**Project:** School Diary
**Status:** Draft — pending approval
**Last updated:** 2026-12-24
**Framework:** Vitest · Supertest · Playwright (E2E) · axe-core (a11y)

---

## 1. Testing Pyramid

```
        ┌────────────────────┐
        │  E2E (Playwright)  │   ~20 critical journeys, 5 roles
        ├────────────────────┤
        │  Integration       │   supertest + real Mongo (test DB)
        │  (incl. SECURITY)  │   every endpoint × scope matrix
        ├────────────────────┤
        │  Unit (Vitest)     │   services, scope resolvers, zod, state machines
        └────────────────────┘
```

**Release gate:** all suites green; security suites are **blockers** (zero tolerance).

---

## 2. Coverage Targets

| Layer                            | Target                            |
| -------------------------------- | --------------------------------- |
| `lib/scope.ts` (scope resolvers) | ≥ 95% branches                    |
| Services (business rules)        | ≥ 85%                             |
| Routes/controllers               | ≥ 80%                             |
| Overall backend                  | ≥ 80% line coverage               |
| Security suites                  | **100% of defined cases passing** |

---

## 3. Test Infrastructure

- **Unit:** pure Vitest, no I/O — services tested with in-memory repository fakes.
- **Integration:** Supertest against exported `app.ts` with real MongoDB test database (`MONGODB_URI_TEST`), seeded fixtures per suite; `beforeEach` cleanup.
- **E2E:** Playwright against built app + seeded dev DB.
- **Fixtures (seed script):** 2 classes × 2 sections · 1 admin · 2 teachers (one class teacher, one subject teacher) · 1 coordinator · 10 students · **2 parents — parent P1 linked to child A only; child B unlinked** · diary/attendance/leave/exam data ·1 activity.
  > The P1/child-B pair powers the parent escape suite.

---

## 4. Unit Tests (priority list)

| Module               | Cases                                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scope.ts`           | parent: empty links → `[]`; intersection logic; `assertParentOwnsStudent` throws for unlinked; teacher: assigned vs unassigned section; student self-filter; admin bypass |
| Leave service        | state machine (pending→approved/rejected/cancelled only), rejection comment required, overlap detection, backdating rule (Q-10)                                           |
| Attendance service   | upsert semantics, freeze window (Q-08), reopen by admin only, holiday block (Q-09)                                                                                        |
| Diary service        | unique section+date, publish transitions, draft invisible to S/P queries, post-publish edit audit                                                                         |
| Results service      | marks ≤ maxMarks, absent handling, publish gating, grade bands (Q-12)                                                                                                     |
| Zod schemas          | each: valid pass, invalid → field errors, unknown keys stripped                                                                                                           |
| Notification fan-out | recipients: linked parents only, no draft/unpublished events (FR-NTF-05/06)                                                                                               |

---

## 5. Integration Tests — Endpoint × Role Matrix

For **each** endpoint in `06-API-DOCUMENTATION.md`:

1. **401 without session**
2. **403 for wrong role** (capability failure)
3. **422 for invalid body**
4. **200 happy path for correct role**
5. **Scope correctness:**
   - parent + linked → data (only linked)
   - parent + unlinked ID → **403**
   - teacher + assigned section → data; + unassigned → **403**
   - student + own → data; + foreign → **403**
   - coordinator + own activity → data; + foreign → **403**

Also: `409` duplicates/overlaps; pagination caps (`limit > 100` → clamped/422); CSV export admin-only.

---

## 6. ⭐ Security Suites (release blockers)

### 6.1 Parent Escape Suite (BR-01)

Seeded: parent P1 linked to child A; child B exists but unlinked.

| #    | Request                                             | Expected                                  |
| ---- | --------------------------------------------------- | ----------------------------------------- |
| P-01 | `GET /students/childB`                              | 403                                       |
| P-02 | `GET /attendance?studentId=childB`                  | 403 (explicit ID)                         |
| P-03 | `GET /attendance?studentId=childA`                  | 200, only child A rows                    |
| P-04 | `GET /diary` (child B's section, no link)           | 200 **without** child B's section entries |
| P-05 | `GET /leave-requests`                               | only linked children's requests           |
| P-06 | `POST /leave-requests` with `studentId=childB`      | 403                                       |
| P-07 | `GET /results/student/childB`                       | 403                                       |
| P-08 | `GET /homework`                                     | only linked sections                      |
| P-09 | `GET /planner`                                      | only linked sections                      |
| P-10 | `GET /notifications`                                | none referencing child B                  |
| P-11 | `GET /dashboards/parent`                            | children array = exactly [childA]         |
| P-12 | `POST /attendance/bulk` as parent                   | 403 (write ban, G-5)                      |
| P-13 | Forged body `{ role: "admin" }` / header injection  | ignored → 403                             |
| P-14 | After **unlinking** child A: P1 re-requests child A | 403 (live links)                          |
| P-15 | Bulk endpoint injecting `[childA, childB]`          | response contains child A only            |

### 6.2 Teacher Escape

T2 (not assigned to section X): attendance mark on X → 403 · diary create on X → 403 · leave review for X student → 403 · homework create on X → 403 · marks entry for foreign subject → 403.

### 6.3 Student Escape

Read foreign student's results/attendance/leave → 403 · read draft diary → filtered · personal planner of other student → 403.

### 6.4 Coordinator Escape

Edit/withdraw/participation on foreign activity → 403 · enroll beyond capacity → 409.

### 6.5 Authn/Authz basics

Every `/api/v1` route unauthenticated → 401 (auto-generated route table test) · banned user → 403 · revoked session cookie → 401.

### 6.6 Rate limiting

6th failed login in window → 429.

---

## 7. E2E Journeys (Playwright)

| ID   | Journey                                                                        | Roles                  |
| ---- | ------------------------------------------------------------------------------ | ---------------------- |
| E-01 | Login → admin creates class, section, teacher, student, links guardian         | admin                  |
| E-02 | Teacher marks attendance for today; student/parent see it                      | teacher→student/parent |
| E-03 | Teacher writes + publishes diary; parent reads it for linked child only        | teacher→parent         |
| E-04 | Parent requests leave → teacher approves → parent sees decision + notification | parent→teacher         |
| E-05 | Parent attempts unlinked child view (hand-typed URL) → error state, no data    | parent                 |
| E-06 | Teacher enters marks → admin publishes → student sees results                  | teacher→admin→student  |
| E-07 | Coordinator creates activity → enrolls to capacity → next enrollment fails     | coordinator            |
| E-08 | Admin deactivates user → user's session rejected                               | admin                  |
| E-09 | Mobile viewport (360px): attendance flow completes                             | teacher                |
| E-10 | Password change → old password rejected                                        | any                    |

---

## 8. Performance Tests

| Scenario                                  | Budget                       |
| ----------------------------------------- | ---------------------------- |
| List endpoints (10k records)              | p95 < 400 ms (NFR-07)        |
| Five dashboards (500 students)            | p95 < 800 ms (NFR-08)        |
| Bulk attendance save (40 rows)            | < 500 ms                     |
| Sustained: 50 concurrent marking sessions | no errors, p95 within budget |

Tool: `k6` or autocannon against seeded DB.

---

## 9. Accessibility Tests

- axe-core on every E2E page: **zero** critical/serious violations.
- Manual keyboard pass: login, attendance grid (arrow keys), dialogs (focus trap/Esc).
- Contrast spot-check on status badges.

---

## 10. Test Data & Environments

| Env     | Purpose                                                                           |
| ------- | --------------------------------------------------------------------------------- |
| Local   | dev DB, seed script                                                               |
| CI      | ephemeral Mongo (service container / mongodb-memory-server), run all suites on PR |
| Staging | production-like copy, E2E + perf runs                                             |

Seed script: idempotent, deterministic IDs for assertions, includes the P1/child-B security pair.

---

## 11. Definition of Done (per feature)

1. Unit + integration tests written and passing.
2. Scope/escape test added if endpoint touches student data (G-10).
3. Zod schema tested (valid/invalid).
4. Types shared to frontend; UI updated with loading/error/empty states.
5. Accessibility pass on new UI.
6. Docs updated (`06-API-DOCUMENTATION.md` + `05` if schema changed).
7. PR checklist (10 §11) completed.
