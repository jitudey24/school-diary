# 01 — Project Overview

**Project:** School Diary — School Student Digital Diary & Management Platform
**Version:** 1.0 (Documentation)
**Status:** Draft — awaiting stakeholder approval
**Last updated:** 2026-12-24

---

## 1. Purpose

School Diary replaces the traditional paper diary that students carry between home and school. It gives every stakeholder — Admin, Teacher, Student, Parent/Guardian, and Activity Coordinator — a single, role-scoped view of the school day: what was taught, what homework was assigned, who was present, who requested leave, and how the student is performing.

## 2. Problem Statement

| Problem                                                 | Impact                                     |
| ------------------------------------------------------- | ------------------------------------------ |
| Paper diary is lost, damaged, or forged                 | Lost communication between home and school |
| Attendance kept on paper, reconciled manually           | Errors, no historical analytics            |
| Parents only learn of issues at parent-teacher meetings | Delayed intervention                       |
| Homework assigned verbally, not tracked                 | Students/parents unaware of pending work   |
| Leave requests handled informally                       | No audit trail, approval disputes          |
| No single source of truth for student records           | Duplicate data across registers            |

## 3. Target Users (Personas)

| Persona                                    | Summary                                                  | Primary Needs                                                                     |
| ------------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Admin** (school administrator/principal) | Manages the whole system configuration and user accounts | Full oversight, user & class management, reports                                  |
| **Teacher**                                | Class teacher and subject teacher                        | Mark attendance, write daily diary, assign homework, enter results, approve leave |
| **Student**                                | Learner (typically minor)                                | View diary, homework, attendance, results, submit homework                        |
| **Parent/Guardian**                        | Linked to one or more students                           | Monitor _only their own children_: diary, attendance, results, leave approval     |
| **Activity Coordinator**                   | Manages extracurricular activities                       | Create/manage activities, enroll students, mark participation                     |

## 4. Scope

### 4.1 In Scope — Phase 1

- Authentication & Authorization (Better Auth)
- Student Management
- Class & Section Management
- Teacher Management
- Daily Diary
- Attendance Management
- Leave Management

### 4.2 In Scope — Phase 2

- Homework Management
- Study Planner
- Examination & Results
- Extracurricular Activities
- Role-based Dashboards
- Notifications (in-app)

### 4.3 Out of Scope (v1)

- Fee/payment management
- Transport/bus tracking
- Canteen management
- Timetable/scheduling engine (manual timetable display only — see open question Q-05)
- SMS/Push/email delivery providers (in-app notifications only in v1 — see Q-06)
- Multi-school/multi-tenant SaaS (single-school deployment per instance — see Q-07)
- Library, inventory, and staff payroll modules
- Mobile native apps (responsive web only)
- Teacher–parent messaging/chat

## 5. Technology Stack

| Layer          | Technology                              | Rationale                                                        |
| -------------- | --------------------------------------- | ---------------------------------------------------------------- |
| Frontend       | Next.js (App Router) + TypeScript       | SSR, file-based routing, type safety                             |
| Styling        | Tailwind CSS + shadcn/ui                | Fast, accessible, consistent component system                    |
| Backend        | Node.js + Express.js (separate service) | Explicit REST API, clear separation of concerns                  |
| Database       | MongoDB + Mongoose                      | Flexible document model fits diary/attendance/homework entities  |
| Authentication | Better Auth                             | Session-based auth with role data, ready for Express integration |
| Validation     | Zod                                     | Single schema source for request validation and TypeScript types |
| API Style      | REST under `/api/v1`                    | Simple, cacheable, well-understood contract                      |

Stack substitutions require stakeholder approval (BR-04).

## 6. High-Level Architecture

```
Browser (Next.js App)
        │  HTTPS
        ▼
Next.js Frontend ──(server-side fetch / proxy)──► Express REST API (/api/v1)
   (renders UI,                                        │
    calls API with                            ┌───────┴────────┐
    httpOnly session                         ▼                ▼
    cookie)                            MongoDB           Better Auth
                                        (Mongoose)        stores (users,
                                                          sessions, accounts,
                                                          verifications)
```

- **Next.js** is responsible only for presentation and client/server data fetching through a typed API client. It contains **no authorization logic** beyond cosmetic UI gating.
- **Express** owns all business rules, authorization, validation, and database access. The API filters data by role **before** responding — the frontend never receives data the caller is not permitted to see.
- **Better Auth** handles credentials, sessions, password reset, and session revocation. Express validates the session cookie on every protected request.

Detailed design: [`04-SYSTEM-ARCHITECTURE.md`](./04-SYSTEM-ARCHITECTURE.md).

## 7. Critical Security Requirement (Non-Negotiable)

> **Parents/Guardians must ONLY access their own linked children's information.**
>
> This restriction MUST be enforced at the **backend API and database query level**. The service layer resolves the caller's linked student IDs and injects them into every query as a filter (`studentId ∈ linkedStudentIds`). **Frontend role-based hiding of UI is never sufficient** and is treated as cosmetic only.

Additional invariants:

- A client-supplied `studentId` is never trusted for a parent; it is validated _against_ the link set.
- Unlinked parents receive `403 Forbidden` — never `404` leaking existence, never `200` with data.
- Guardian link removal immediately revokes access (links are read live from DB per request, not cached in JWT).

Full design: [`10-AUTHENTICATION-SECURITY.md`](./10-AUTHENTICATION-SECURITY.md). Test coverage: [`12-TESTING-STRATEGY.md`](./12-TESTING-STRATEGY.md) (§ Parent Escape Suite).

## 8. Documentation Set

| File                            | Contents                                                             |
| ------------------------------- | -------------------------------------------------------------------- |
| `01-PROJECT-OVERVIEW.md`        | This document — purpose, scope, stack                                |
| `02-REQUIREMENTS.md`            | Functional/non-functional requirements, gap analysis, open questions |
| `03-USER-ROLES-PERMISSIONS.md`  | Roles, capability matrix, authorization rules                        |
| `04-SYSTEM-ARCHITECTURE.md`     | Architecture, request flow, module design                            |
| `05-DATABASE-DESIGN.md`         | Collections, schemas, indexes, relationships                         |
| `06-API-DOCUMENTATION.md`       | Full REST endpoint catalogue with examples                           |
| `07-FRONTEND-STRUCTURE.md`      | Routes, components, state, data fetching                             |
| `08-BACKEND-STRUCTURE.md`       | Folder structure, middleware, module layout                          |
| `09-UI-UX-GUIDELINES.md`        | Design system, accessibility, responsive rules                       |
| `10-AUTHENTICATION-SECURITY.md` | Auth flow, session model, security controls                          |
| `11-IMPLEMENTATION-ROADMAP.md`  | Phased development plan with acceptance criteria                     |
| `12-TESTING-STRATEGY.md`        | Unit/integration/E2E testing plan                                    |
| `13-DEPLOYMENT-GUIDE.md`        | Environments, CI/CD, hosting, ops                                    |
| `14-PROJECT-STATUS.md`          | Current status, decisions log, unresolved questions                  |
| `../README.md`                  | Repository entry point                                               |
| `../AGENTS.md`                  | Rules of engagement for AI agents working in this repo               |

## 9. Success Criteria (Product-Level)

1. A parent can log in and see **only** their linked children — proven by API-level tests (a parent requesting another student's data receives `403`, never `200`).
2. A class teacher can mark attendance and publish the daily diary for their class in under 3 minutes.
3. Every data mutation is attributable to a user and timestamp (auditability).
4. Zero unauthorized data exposure in the automated security test suite.
5. The system supports a full academic day (attendance → diary → homework → leave) end-to-end without paper.

## 10. Related Documents

- Requirements & gap analysis: [`02-REQUIREMENTS.md`](./02-REQUIREMENTS.md)
- Development roadmap: [`11-IMPLEMENTATION-ROADMAP.md`](./11-IMPLEMENTATION-ROADMAP.md)
- Open decisions: [`14-PROJECT-STATUS.md`](./14-PROJECT-STATUS.md)
