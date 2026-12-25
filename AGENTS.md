# AGENTS.md — Rules of Engagement

**Project:** School Diary
**Purpose:** Instructions for AI agents (and human contributors) working in this repository.
**Last updated:** 2026-12-24

---

## 1. Project Context

School Diary — a school student digital diary & management platform.
Stack: Next.js + TypeScript · Tailwind + shadcn/ui · Express.js · MongoDB/Mongoose · Better Auth · Zod · REST.

**Read before doing anything:** `README.md`, `docs/01-PROJECT-OVERVIEW.md`, `docs/14-PROJECT-STATUS.md`.

---

## 2. Hard Rules (violating these = task failure)

1. **Documentation phase:** The repo currently contains **documentation only**. Do not create application source code (`.ts`/`.tsx`/`.js` app files), do not run `npm install`, do not create or modify `package.json`, until development is explicitly approved by the user.
2. **BR-01 (critical security):** Parents/Guardians must ONLY access their own linked children's information — enforced at the **backend API and database query level**. Frontend role checks are cosmetic. Any code touching parent-facing data MUST apply the scope resolvers (`resolveLinkedStudentIds`) with `$in` filters per `docs/10-AUTHENTICATION-SECURITY.md` §5 (rules G-1…G-10).
3. **Never invent business rules.** If a requirement is ambiguous or missing, it must be an open question in `docs/14-PROJECT-STATUS.md` (Q-xx). Ask the user or log it — do not decide policy yourself.
4. **Keep docs consistent.** Any implementation change must update the corresponding docs: schema → `05`, endpoint → `06`, route → `07`, permission → `03`, requirement → `02`, status → `14`.
5. **Stack is fixed** (D-01). No substitutions without user approval.
6. **Security is a release blocker.** The security suites (`docs/12` §6) must pass; never weaken or skip a scope check to make a feature "work".
7. **No secrets in code.** Environment variables only; never commit `.env`.

---

## 3. Authoritative Reference Map

| Question                        | Answer lives in                                         |
| ------------------------------- | ------------------------------------------------------- |
| Can this role do X?             | `docs/03-USER-ROLES-PERMISSIONS.md` (capability matrix) |
| Which records can they see?     | `docs/03` §3 + `docs/05` §7 (query shapes)              |
| Endpoint contract               | `docs/06-API-DOCUMENTATION.md`                          |
| Collection/schema               | `docs/05-DATABASE-DESIGN.md`                            |
| Parent isolation design         | `docs/10-AUTHENTICATION-SECURITY.md` §5                 |
| Backend folder/module pattern   | `docs/08-BACKEND-STRUCTURE.md`                          |
| Frontend route/component        | `docs/07-FRONTEND-STRUCTURE.md`                         |
| What to build next / done means | `docs/11-IMPLEMENTATION-ROADMAP.md` (AC gates)          |
| Tests required                  | `docs/12-TESTING-STRATEGY.md`                           |
| Open questions                  | `docs/14-PROJECT-STATUS.md` (Q-01…Q-20)                 |

If documentation conflicts: **`10` (security) > `03` (permissions) > `06` (API) > others**; then stop and ask the user.

---

## 4. Security Checklist (every student-data endpoint)

- [ ] `authGuard` + `requireCapability` on route
- [ ] Zod validation (strict) on params/query/body
- [ ] Service receives `ActorContext`; **scope filter applied in the query** (not post-fetch)
- [ ] Parent path: `studentId/sectionId ∈ linkedIds` intersection; empty → `403`
- [ ] Unlinked resource → `403` (never `404`, never partial data)
- [ ] Response uses DTO shaping (no raw Mongoose doc)
- [ ] Escape test added per `docs/12` §6
- [ ] Audit event if mutation is sensitive

---

## 5. Coding Conventions (when development is approved)

- TypeScript strict; no `any` at module boundaries.
- **ESM only (project-wide mandate):** `"type": "module"` in every `package.json`; backend TypeScript uses `module`/`moduleResolution: NodeNext` and **relative imports must carry explicit `.js` extensions** (e.g. `from "./config/env.js"`). Never `require()`, `module.exports`, `exports.*`, `__dirname`, or `__filename` (use `import.meta` / `import.meta.dirname`). Frontend stays on Next-managed `moduleResolution: bundler`; keep both workspaces syntactically ESM.
- Backend module pattern: `routes → controller → service → repository → schemas` (08 §3). Services own business rules + scoping; controllers stay HTTP-thin.
- Shared Zod schemas in `packages/shared`; backend re-validates server-side regardless (Q-18 layout pending).
- Errors: throw typed `ApiError`s; only the central error handler formats responses.
- Frontend: Server Components for initial data; one API client (`lib/api.ts`); `PermissionGate` is **cosmetic only** — label it as such.
- Naming: collections `lowerCamelCase` plural; capabilities `resource:action`; requirement IDs `FR-XXX-NN`; questions `Q-NN`; acceptance criteria `AC-*`.
- Tests: unit (services/scope) + integration (supertest) + escape suites; see `docs/12`.

---

## 6. Development Workflow (after approval)

1. Confirm which roadmap milestone (Phase 0 → 1A → 1B → 2A → 2B → Hardening).
2. Implement only that milestone's tasks.
3. Meet its acceptance criteria (`docs/11`); update `docs/14` status.
4. Update affected docs in the same change.
5. Run all tests including security suites before reporting done.

---

## 7. Escalation

Stop and ask the user when:

- A business rule is needed that is not in the docs (see Hard Rule 3).
- A Q-xx decision blocks the current task.
- A proposed change affects BR-01, the tech stack, or the API contract broadly.
- Documentation contradictions cannot be resolved by the precedence in §3.
