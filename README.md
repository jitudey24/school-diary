# School Diary

**School Student Digital Diary & Management Platform** — a role-based web platform replacing the paper diary: daily diary, attendance, leave, homework, exams, activities, and parent visibility into their own children's school day.

> **Current state: Phase 0 foundation complete** — monorepo scaffold, tooling, and health-check infrastructure are in place (no business features yet). Business development starts after approval of [`docs/14-PROJECT-STATUS.md`](docs/14-PROJECT-STATUS.md).

---

## Tech Stack

| Layer          | Technology                             |
| -------------- | -------------------------------------- |
| Frontend       | Next.js (App Router) + TypeScript      |
| Styling        | Tailwind CSS + shadcn/ui               |
| Backend        | Node.js + Express.js (REST, `/api/v1`) |
| Database       | MongoDB + Mongoose                     |
| Authentication | Better Auth (session cookies)          |
| Validation     | Zod                                    |

## User Roles

Admin · Teacher · Student · Parent/Guardian · Activity Coordinator

> 🔒 **Critical rule (BR-01):** Parents/Guardians can **only** access their own linked children's data. This is enforced at the backend API **and** database query level — never by frontend UI alone. See [`docs/10-AUTHENTICATION-SECURITY.md`](docs/10-AUTHENTICATION-SECURITY.md).

## Modules

- **Phase 1:** Auth & authorization · Students · Classes & sections · Teachers · Daily diary · Attendance · Leave
- **Phase 2:** Homework · Study planner · Exams & results · Extracurricular activities · Role dashboards · In-app notifications

## Documentation

| Document                                                             | Description                                          |
| -------------------------------------------------------------------- | ---------------------------------------------------- |
| [01 — Project Overview](docs/01-PROJECT-OVERVIEW.md)                 | Purpose, scope, personas, success criteria           |
| [02 — Requirements](docs/02-REQUIREMENTS.md)                         | Functional/non-functional requirements, gap analysis |
| [03 — User Roles & Permissions](docs/03-USER-ROLES-PERMISSIONS.md)   | Roles, capability matrix, data-scoping rules         |
| [04 — System Architecture](docs/04-SYSTEM-ARCHITECTURE.md)           | Architecture, request lifecycle, ADRs                |
| [05 — Database Design](docs/05-DATABASE-DESIGN.md)                   | Collections, schemas, indexes, ERD                   |
| [06 — API Documentation](docs/06-API-DOCUMENTATION.md)               | REST endpoints with examples                         |
| [07 — Frontend Structure](docs/07-FRONTEND-STRUCTURE.md)             | Routes, components, data flow                        |
| [08 — Backend Structure](docs/08-BACKEND-STRUCTURE.md)               | Modules, middleware, folder layout                   |
| [09 — UI/UX Guidelines](docs/09-UI-UX-GUIDELINES.md)                 | Design system, a11y, responsive rules                |
| [10 — Authentication & Security](docs/10-AUTHENTICATION-SECURITY.md) | Auth flow, guardian isolation (BR-01)                |
| [11 — Implementation Roadmap](docs/11-IMPLEMENTATION-ROADMAP.md)     | Phases with acceptance criteria                      |
| [12 — Testing Strategy](docs/12-TESTING-STRATEGY.md)                 | Unit/integration/E2E + security suites               |
| [13 — Deployment Guide](docs/13-DEPLOYMENT-GUIDE.md)                 | Environments, CI/CD, ops runbooks                    |
| [14 — Project Status](docs/14-PROJECT-STATUS.md)                     | Status, decisions, **open questions Q-01…Q-20**      |

## Repository Layout

```
school-diary/
├── web/            # Next.js frontend (App Router, Tailwind, shadcn/ui)
├── api/            # Express REST API (TypeScript, Mongoose, Zod)
├── docs/           # approved documentation set (source of truth)
├── package.json    # npm workspaces + shared dev scripts
└── README.md · AGENTS.md
```

> Layout decided per **Q-18**: root-level `web/` + `api/` workspaces. See [`docs/14-PROJECT-STATUS.md`](docs/14-PROJECT-STATUS.md).

## Getting Started

### Prerequisites

- **Node.js ≥ 20** (developed on Node 24)
- **MongoDB** reachable locally (default `mongodb://localhost:27017/school_diary`) or via connection string

### Install

```bash
npm install
cp api/.env.example api/.env    # then edit values — never commit .env
```

### Run (development)

```bash
npm run dev          # both apps: api on :4000, web on :3000 (or next free port)
npm run dev:api      # API only
npm run dev:web      # Web only
```

### Checks

```bash
npm run lint            # ESLint across both workspaces
npm run typecheck       # tsc --noEmit across both workspaces
npm run format:check    # Prettier
npm run build           # production build of both apps
```

### Verify

```bash
curl http://localhost:4000/health
# → {"status":"ok","db":"up","uptime":…,"timestamp":…}
```

`db:"down"` means MongoDB is unreachable — the API still boots and retries in the background.

> If port 3000 is already in use, Next.js auto-selects the next free port (check the terminal output).

## Contributing / Working with AI Agents

Read [`AGENTS.md`](AGENTS.md) first — it defines the rules of engagement, security invariants, and documentation consistency requirements for this repository.

## Status & Open Questions

19 business decisions remain unresolved (Q-01…Q-20; Q-18 is decided) and are listed in [`docs/14-PROJECT-STATUS.md`](docs/14-PROJECT-STATUS.md). **No business rule may be invented during development** — unresolved items must be escalated instead.
