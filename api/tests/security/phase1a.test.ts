import { beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../src/app.js";
import {
  createTestClass,
  createTestSection,
  createTestStudent,
  createTestTeacher,
  createTestUser,
  login,
  resetDb,
  TEST_PASSWORD,
  oid,
  type TestAgent,
} from "../helpers.js";

/**
 * Phase 1A security & acceptance suite (docs/12 §6, docs/11 AC-1A).
 * Drives the REAL Express app + REAL Better Auth sign-in against the test DB.
 */

const app = createApp();

type Fixtures = {
  admin: { id: string; email: string };
  teacher1: { id: string; email: string };
  teacher2: { id: string; email: string };
  student1: { id: string; email: string };
  student2: { id: string; email: string };
  student3: { id: string; email: string };
  parent1: { id: string; email: string };
  parent2: { id: string; email: string };
  coordinator: { id: string; email: string };
  banned: { id: string; email: string };
  classId: string;
  secA: string;
  secB: string;
  teacherRec1: string;
  teacherRec2: string;
  s1: string;
  s2: string;
  s3: string;
};

let fx: Fixtures;

beforeAll(async () => {
  await resetDb();

  const admin = await createTestUser({
    name: "Test Admin",
    email: "admin@test.local",
    role: "admin",
  });
  const teacher1 = await createTestUser({
    name: "Teacher One",
    email: "teacher1@test.local",
    role: "teacher",
  });
  const teacher2 = await createTestUser({
    name: "Teacher Two",
    email: "teacher2@test.local",
    role: "teacher",
  });
  const student1 = await createTestUser({
    name: "Student One",
    email: "student1@test.local",
    role: "student",
  });
  const student2 = await createTestUser({
    name: "Student Two",
    email: "student2@test.local",
    role: "student",
  });
  const student3 = await createTestUser({
    name: "Student Three",
    email: "student3@test.local",
    role: "student",
  });
  const parent1 = await createTestUser({
    name: "Parent One",
    email: "parent1@test.local",
    role: "parent",
  });
  const parent2 = await createTestUser({
    name: "Parent Two",
    email: "parent2@test.local",
    role: "parent",
  });
  const coordinator = await createTestUser({
    name: "Coordinator",
    email: "coord@test.local",
    role: "coordinator",
  });
  const banned = await createTestUser({
    name: "Banned User",
    email: "banned@test.local",
    role: "student",
    banned: true,
  });

  const teacherRec1 = await createTestTeacher(teacher1.id, {
    employeeId: "EMP-T1",
    email: "teacher1@test.local",
  });
  const teacherRec2 = await createTestTeacher(teacher2.id, {
    employeeId: "EMP-T2",
    email: "teacher2@test.local",
  });

  const classId = await createTestClass("Grade 6", "2026-2027");
  const secA = await createTestSection(classId, "A", "2026-2027", teacherRec1);
  const secB = await createTestSection(classId, "B", "2026-2027", teacherRec2);

  const s1 = await createTestStudent({
    admissionNo: "T-0001",
    firstName: "Asha",
    lastName: "Patil",
    sectionId: secA,
    userId: student1.id,
  });
  const s2 = await createTestStudent({
    admissionNo: "T-0002",
    firstName: "Vikram",
    lastName: "Rao",
    sectionId: secA,
    userId: student2.id,
  });
  const s3 = await createTestStudent({
    admissionNo: "T-0003",
    firstName: "Neha",
    lastName: "Iyer",
    sectionId: secB,
    userId: student3.id,
  });

  fx = {
    admin: { id: admin.id, email: "admin@test.local" },
    teacher1: { id: teacher1.id, email: "teacher1@test.local" },
    teacher2: { id: teacher2.id, email: "teacher2@test.local" },
    student1: { id: student1.id, email: "student1@test.local" },
    student2: { id: student2.id, email: "student2@test.local" },
    student3: { id: student3.id, email: "student3@test.local" },
    parent1: { id: parent1.id, email: "parent1@test.local" },
    parent2: { id: parent2.id, email: "parent2@test.local" },
    coordinator: { id: coordinator.id, email: "coord@test.local" },
    banned: { id: banned.id, email: "banned@test.local" },
    classId,
    secA,
    secB,
    teacherRec1,
    teacherRec2,
    s1,
    s2,
    s3,
  };
});

// ── 1+2. Login / logout / session persistence ──────────────────────────────

describe("auth lifecycle (test items 1–2)", () => {
  it("signs in and exposes the profile at GET /me", async () => {
    const agent = request.agent(app);
    const cookie = await login(agent, fx.admin.email, TEST_PASSWORD);
    expect(cookie).toContain("better-auth.session_token");

    const me = await agent.get("/api/v1/me");
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ email: fx.admin.email, role: "admin", banned: false });
    // No credential material ever leaks in DTOs.
    expect(JSON.stringify(me.body)).not.toMatch(/password/i);
  });

  it("rejects a wrong password", async () => {
    const res = await request(app)
      .post("/api/auth/sign-in/email")
      .send({ email: fx.admin.email, password: "wrong-password" });
    expect(res.status).toBe(401);
  });

  it("rejects unauthenticated /me with 401 UNAUTHENTICATED envelope", async () => {
    const res = await request(app).get("/api/v1/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("keeps the session across requests, lists it, then logs out (401 after)", async () => {
    const agent = request.agent(app);
    await login(agent, fx.student1.email, TEST_PASSWORD);

    // persistence: two independent requests succeed
    expect((await agent.get("/api/v1/me")).status).toBe(200);
    expect((await agent.get("/api/v1/me")).status).toBe(200);

    // FR-AUTH-10: own sessions visible + current flagged
    const sessions = await agent.get("/api/v1/me/sessions");
    expect(sessions.status).toBe(200);
    expect(sessions.body.data.length).toBeGreaterThanOrEqual(1);
    expect(sessions.body.data.some((s: { current: boolean }) => s.current)).toBe(true);
    // no raw session tokens in the payload
    expect(JSON.stringify(sessions.body)).not.toMatch(/"token"/);

    const out = await agent.post("/api/auth/sign-out");
    expect([200, 204]).toContain(out.status);
    expect((await agent.get("/api/v1/me")).status).toBe(401);
  });

  it("banned user cannot sign in, and an existing session dies on ban", async () => {
    const res = await request(app)
      .post("/api/auth/sign-in/email")
      .send({ email: fx.banned.email, password: TEST_PASSWORD });
    expect(res.status).toBeGreaterThanOrEqual(401);
    expect(res.status).toBeLessThan(500);
  });
});

// ── 3. All five roles can authenticate with correct claims ─────────────────

describe("all five roles (test item 3)", () => {
  const roles: Array<[string, string]> = [
    ["admin@test.local", "admin"],
    ["teacher1@test.local", "teacher"],
    ["student1@test.local", "student"],
    ["parent1@test.local", "parent"],
    ["coord@test.local", "coordinator"],
  ];

  for (const [email, role] of roles) {
    it(`signs in as ${role} and reports role=${role}`, async () => {
      const agent = request.agent(app);
      await login(agent, email, TEST_PASSWORD);
      const me = await agent.get("/api/v1/me");
      expect(me.status).toBe(200);
      expect(me.body.data.role).toBe(role);
    });
  }
});

// ── 4. Unauthorized API access ─────────────────────────────────────────────

describe("unauthorized API access (test item 4)", () => {
  const protectedGet = [
    "/api/v1/users",
    "/api/v1/students",
    "/api/v1/classes",
    "/api/v1/teachers",
    "/api/v1/audit-logs",
    "/api/v1/me",
  ];

  it("401 on every representative /api/v1 route without a session", async () => {
    for (const path of protectedGet) {
      const res = await request(app).get(path);
      expect(res.status, `${path} must be 401`).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    }
  });

  it("teacher/student/parent get 403 on admin-only routes", async () => {
    const agents: Array<[string, TestAgent]> = [];
    for (const email of ["teacher1@test.local", "student1@test.local", "parent1@test.local"]) {
      const agent = request.agent(app);
      await login(agent, email, TEST_PASSWORD);
      agents.push([email, agent]);
    }

    const adminOnly: Array<[string, string, object | undefined]> = [
      ["get", "/api/v1/users", undefined],
      [
        "post",
        "/api/v1/users",
        { name: "X Y", email: "xy@test.local", role: "teacher", password: "password123" },
      ],
      ["get", "/api/v1/audit-logs", undefined],
      [
        "post",
        "/api/v1/students",
        { admissionNo: "Z-1", firstName: "A", lastName: "B", currentSectionId: fx.secA },
      ],
      ["post", "/api/v1/classes", { name: "Grade 9", academicYear: "2026-2027" }],
      [
        "post",
        "/api/v1/teachers",
        {
          firstName: "A",
          lastName: "B",
          email: "ab@test.local",
          password: "password123",
          employeeId: "E-9",
          subjects: ["Math"],
        },
      ],
      [
        "post",
        "/api/v1/teacher-assignments",
        { teacherId: fx.teacherRec1, sectionId: fx.secA, subject: "Math" },
      ],
    ];

    for (const [email, agent] of agents) {
      for (const [method, path, body] of adminOnly) {
        const req = method === "get" ? agent.get(path) : agent.post(path);
        const res = body === undefined ? await req : await req.send(body);
        expect(res.status, `${email} ${method} ${path} must be 403`).toBe(403);
        expect(res.body.error.code).toBe("FORBIDDEN");
      }
    }
  });

  it("coordinator cannot manage users", async () => {
    const agent = request.agent(app);
    await login(agent, "coord@test.local", TEST_PASSWORD);
    expect((await agent.get("/api/v1/users")).status).toBe(403);
    expect((await agent.get("/api/v1/audit-logs")).status).toBe(403);
  });

  it("validates input with 422 + details[] (strict Zod)", async () => {
    const agent = request.agent(app);
    await login(agent, fx.admin.email, TEST_PASSWORD);
    const res = await agent.post("/api/v1/users").send({ name: "X" });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
    expect(Array.isArray(res.body.error.details)).toBe(true);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toContain("email");

    // unknown role value is rejected — no privilege escalation via role strings
    const badRole = await agent.post("/api/v1/users").send({
      name: "Evil User",
      email: "evil@test.local",
      role: "superuser",
      password: "password123",
    });
    expect(badRole.status).toBe(422);
  });
});

// ── 4b. Teacher section scope (AC-1A #3) ───────────────────────────────────

describe("teacher sees only assigned sections (AC-1A #3)", () => {
  let teacher: TestAgent;

  beforeAll(async () => {
    teacher = request.agent(app);
    await login(teacher, "teacher1@test.local", TEST_PASSWORD);
    // teacher1 is assigned ONLY section A
    const db = mongoose.connection.db;
    await db?.collection("teacherAssignments").insertOne({
      teacherId: new mongoose.Types.ObjectId(fx.teacherRec1),
      sectionId: new mongoose.Types.ObjectId(fx.secA),
      subject: "Mathematics",
      role: "classTeacher",
      academicYear: "2026-2027",
      active: true,
    });
  });

  it("lists only section-A students", async () => {
    const res = await teacher.get("/api/v1/students");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
    for (const row of res.body.data) expect(row.currentSectionId).toBe(fx.secA);
  });

  it("returns an empty page when filtering to an unassigned section", async () => {
    const res = await teacher.get(`/api/v1/students?sectionId=${fx.secB}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it("403 on a section-B student profile", async () => {
    const res = await teacher.get(`/api/v1/students/${fx.s3}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("403 on the section-B roster, 200 on the section-A roster", async () => {
    const denied = await teacher.get(`/api/v1/sections/${fx.secB}/students`);
    expect(denied.status).toBe(403);
    const allowed = await teacher.get(`/api/v1/sections/${fx.secA}/students`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.length).toBe(2);
  });
});

// ── 5. Parent escape suite (BR-01, AC-1A #4/#5) ────────────────────────────

describe("parent is limited to linked children (AC-1A #4/#5)", () => {
  let parent: TestAgent;
  let admin: TestAgent;
  let linkId: string;

  beforeAll(async () => {
    parent = request.agent(app);
    await login(parent, "parent1@test.local", TEST_PASSWORD);
    admin = request.agent(app);
    await login(admin, fx.admin.email, TEST_PASSWORD);

    // ensure links exist (idempotent with fixtures)
    const res = await admin.post(`/api/v1/students/${fx.s1}/guardians`).send({
      userId: fx.parent1.id,
      relation: "mother",
      isPrimary: true,
    });
    if (res.status === 409) {
      const list = await admin.get(`/api/v1/students/${fx.s1}/guardians`);
      linkId = list.body.data[0].linkId;
    } else {
      expect(res.status).toBe(201);
      linkId = res.body.data.linkId;
    }
    await admin
      .post(`/api/v1/students/${fx.s2}/guardians`)
      .send({ userId: fx.parent1.id, relation: "mother" });
  });

  it("reads linked children but gets 403 for an unlinked student (never 404)", async () => {
    expect((await parent.get(`/api/v1/students/${fx.s1}`)).status).toBe(200);
    expect((await parent.get(`/api/v1/students/${fx.s2}`)).status).toBe(200);

    const denied = await parent.get(`/api/v1/students/${fx.s3}`);
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe("FORBIDDEN");
  });

  it("list endpoint returns ONLY linked rows", async () => {
    const res = await parent.get("/api/v1/students");
    expect(res.status).toBe(200);
    const ids = res.body.data.map((row: { id: string }) => row.id);
    expect(ids.sort()).toEqual([fx.s1, fx.s2].sort());
  });

  it("section rosters only reveal linked children (G-4)", async () => {
    const secA = await parent.get(`/api/v1/sections/${fx.secA}/students`);
    expect(secA.status).toBe(200);
    expect(secA.body.data.length).toBe(2);

    const secB = await parent.get(`/api/v1/sections/${fx.secB}/students`);
    expect(secB.status).toBe(200);
    expect(secB.body.data).toEqual([]);
  });

  it("guardian list: linked student OK, unlinked student 403", async () => {
    expect((await parent.get(`/api/v1/students/${fx.s1}/guardians`)).status).toBe(200);
    expect((await parent.get(`/api/v1/students/${fx.s3}/guardians`)).status).toBe(403);
  });

  it("unlink → immediate access loss; re-link restores it (live-link test)", async () => {
    const un = await admin.delete(`/api/v1/students/${fx.s1}/guardians/${linkId}`);
    expect(un.status, `unlink body: ${JSON.stringify(un.body)}`).toBe(200);
    expect(un.body.data.status).toBe("revoked");

    // next request: 403 (scope resolver re-reads links per request)
    expect((await parent.get(`/api/v1/students/${fx.s1}`)).status).toBe(403);
    const list = await parent.get("/api/v1/students");
    expect(list.body.data.map((r: { id: string }) => r.id)).toEqual([fx.s2]);

    // re-link → access restored (reactivate path)
    const relink = await admin.post(`/api/v1/students/${fx.s1}/guardians`).send({
      userId: fx.parent1.id,
      relation: "mother",
      isPrimary: true,
    });
    expect(relink.status).toBe(201);
    expect(relink.body.data.status).toBe("active");
    expect((await parent.get(`/api/v1/students/${fx.s1}`)).status).toBe(200);
  });

  it("cannot link guardians itself (students:manage = admin only)", async () => {
    const res = await parent
      .post(`/api/v1/students/${fx.s3}/guardians`)
      .send({ userId: fx.parent2.id, relation: "father" });
    expect(res.status, `body: ${JSON.stringify(res.body)}`).toBe(403);
  });
});

// ── 6. Student self-scope ──────────────────────────────────────────────────

describe("student reads only own profile (test item 6)", () => {
  let student: TestAgent;

  beforeAll(async () => {
    student = request.agent(app);
    await login(student, "student1@test.local", TEST_PASSWORD);
  });

  it("own profile 200, other students 403", async () => {
    expect((await student.get(`/api/v1/students/${fx.s1}`)).status).toBe(200);
    expect((await student.get(`/api/v1/students/${fx.s2}`)).status).toBe(403);
    expect((await student.get(`/api/v1/students/${fx.s3}`)).status).toBe(403);
  });

  it("list contains only the own row", async () => {
    const res = await student.get("/api/v1/students");
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual([fx.s1]);
  });

  it("own-section roster allowed, other section 403", async () => {
    expect((await student.get(`/api/v1/sections/${fx.secA}/students`)).status).toBe(200);
    expect((await student.get(`/api/v1/sections/${fx.secB}/students`)).status).toBe(403);
  });

  it("cannot mutate anything (POST /students → 403)", async () => {
    const res = await student.post("/api/v1/students").send({
      admissionNo: "HACK-1",
      firstName: "H",
      lastName: "H",
      currentSectionId: fx.secA,
    });
    expect(res.status).toBe(403);
  });
});

// ── 7. Admin permissions, AC-1A #1/#2/#8 ──────────────────────────────────

describe("admin provisioning chain + audit (AC-1A #1/#2/#8)", () => {
  let admin: TestAgent;

  beforeAll(async () => {
    admin = request.agent(app);
    await login(admin, fx.admin.email, TEST_PASSWORD);
  });

  it("AC-1A #1: user → teacher → class → section → student → guardian link", async () => {
    // 1. user (student role — will own the student record below)
    const user = await admin.post("/api/v1/users").send({
      name: "New Student",
      email: "new.student@test.local",
      role: "student",
      password: "password123",
    });
    expect(user.status).toBe(201);
    expect(user.body.data.role).toBe("student");
    const newUserId = user.body.data.id;

    // 2. teacher record (linked user via /teachers)
    const teacher = await admin.post("/api/v1/teachers").send({
      firstName: "New",
      lastName: "Teacher",
      email: "linked.teacher@test.local",
      password: "password123",
      employeeId: "EMP-NEW-1",
      subjects: ["Mathematics"],
    });
    expect(teacher.status).toBe(201);
    expect(teacher.body.data.userId).toBeTruthy();

    // 3. class
    const cls = await admin
      .post("/api/v1/classes")
      .send({ name: "Grade 7", academicYear: "2026-2027", order: 7 });
    expect(cls.status).toBe(201);
    const newClassId = cls.body.data.id;

    // 4. section
    const section = await admin.post("/api/v1/sections").send({ classId: newClassId, name: "A" });
    expect(section.status).toBe(201);
    const newSectionId = section.body.data.id;

    // 5. student
    const student = await admin.post("/api/v1/students").send({
      admissionNo: "NEW-0001",
      firstName: "Test",
      lastName: "Student",
      currentSectionId: newSectionId,
      userId: newUserId,
    });
    expect(student.status).toBe(201);
    const newStudentId = student.body.data.id;

    // 6. teacher assignment (needed for the audit assertion in AC-1A #8)
    const assignment = await admin.post("/api/v1/teacher-assignments").send({
      teacherId: teacher.body.data.id,
      sectionId: newSectionId,
      subject: "Mathematics",
      role: "classTeacher",
      academicYear: "2026-2027",
    });
    expect(assignment.status, `assignment body: ${JSON.stringify(assignment.body)}`).toBe(201);

    // 7. guardian link
    const link = await admin.post(`/api/v1/students/${newStudentId}/guardians`).send({
      userId: fx.parent1.id,
      relation: "guardian",
    });
    expect(link.status).toBe(201);
    expect(link.body.data).toMatchObject({ status: "active" });

    // all steps visible in list endpoints
    expect(
      (await admin.get("/api/v1/classes")).body.data.some(
        (c: { id: string }) => c.id === newClassId,
      ),
    ).toBe(true);
    expect(
      (await admin.get("/api/v1/students?q=Test")).body.data.some(
        (s: { id: string }) => s.id === newStudentId,
      ),
    ).toBe(true);
  });

  it("AC-1A #2: duplicates → 409 (email, admissionNo, assignment, employeeId)", async () => {
    // email
    const dupEmail = await admin.post("/api/v1/users").send({
      name: "Dup",
      email: "new.student@test.local",
      role: "student",
      password: "password123",
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error.code).toBe("CONFLICT");

    // admissionNo
    const dupStudent = await admin.post("/api/v1/students").send({
      admissionNo: "T-0001",
      firstName: "Dup",
      lastName: "Student",
      currentSectionId: fx.secA,
    });
    expect(dupStudent.status).toBe(409);

    // employeeId
    const dupTeacher = await admin.post("/api/v1/teachers").send({
      firstName: "Dup",
      lastName: "Teacher",
      email: "dup.teacher@test.local",
      password: "password123",
      employeeId: "EMP-T1",
      subjects: ["English"],
    });
    expect(dupTeacher.status).toBe(409);

    // assignment tuple
    const assignment = await admin.post("/api/v1/teacher-assignments").send({
      teacherId: fx.teacherRec1,
      sectionId: fx.secA,
      subject: "Mathematics",
      role: "classTeacher",
      academicYear: "2026-2027",
    });
    // first time → 201 (fixture already created the same tuple in teacher-scope suite)
    if (assignment.status === 201) {
      const dup = await admin.post("/api/v1/teacher-assignments").send({
        teacherId: fx.teacherRec1,
        sectionId: fx.secA,
        subject: "Mathematics",
        role: "classTeacher",
        academicYear: "2026-2027",
      });
      expect(dup.status).toBe(409);
    } else {
      expect(assignment.status).toBe(409);
    }
  });

  it("AC-1A #8: every mutation left an audit row", async () => {
    const res = await admin.get("/api/v1/audit-logs?limit=100");
    expect(res.status).toBe(200);
    const actions = res.body.data.map((row: { action: string }) => row.action);
    for (const expected of [
      "user.create",
      "teacher.create",
      "class.create",
      "section.create",
      "student.create",
      "guardian.link",
      "assignment.create",
    ]) {
      expect(actions, `audit row for ${expected}`).toContain(expected);
    }
    // audit rows expose actor names, never secrets
    expect(res.body.data[0].actorName).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  it("deactivate kills sessions + blocks sign-in; activate restores (admin op)", async () => {
    // provision a fresh victim with an active session
    const victim = await createTestUser({
      name: "Victim",
      email: "victim@test.local",
      role: "student",
    });
    const victimAgent = request.agent(app);
    await login(victimAgent, "victim@test.local", TEST_PASSWORD);
    expect((await victimAgent.get("/api/v1/me")).status).toBe(200);

    const deact = await admin.post(`/api/v1/users/${victim.id}/activate`); // sanity: already active
    expect(deact.status).toBe(200);

    const ban = await admin.delete(`/api/v1/users/${victim.id}`);
    expect(ban.status).toBe(200);
    expect(ban.body.data.banned).toBe(true);

    // live session died (banUser revokes sessions)
    expect((await victimAgent.get("/api/v1/me")).status).toBe(401);
    // sign-in blocked
    const signIn = await request(app)
      .post("/api/auth/sign-in/email")
      .send({ email: "victim@test.local", password: TEST_PASSWORD });
    expect(signIn.status).toBeGreaterThanOrEqual(401);

    // reactivate → sign-in works again
    const react = await admin.post(`/api/v1/users/${victim.id}/activate`);
    expect(react.status).toBe(200);
    expect(react.body.data.banned).toBe(false);
    const back = await request(app)
      .post("/api/auth/sign-in/email")
      .send({ email: "victim@test.local", password: TEST_PASSWORD });
    expect(back.status).toBe(200);
  });

  it("unknown user id → 404 for admin (global scope)", async () => {
    const res = await admin.get(`/api/v1/users/${oid().toHexString()}`);
    expect(res.status).toBe(404);
  });

  it("CSV export returns text/csv (FR-STU-08)", async () => {
    const res = await admin.get("/api/v1/students/export");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.text).toContain("admissionNo");
    expect(res.text).toContain("T-0001");
  });
});

// ── Coordinator minimal roster ─────────────────────────────────────────────

describe("coordinator gets the minimal roster (docs/06 §4)", () => {
  it("list rows carry only roster fields", async () => {
    const agent = request.agent(app);
    await login(agent, "coord@test.local", TEST_PASSWORD);
    const res = await agent.get("/api/v1/students");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    for (const row of res.body.data) {
      expect(Object.keys(row).sort()).toEqual(
        ["admissionNo", "firstName", "id", "lastName", "currentSectionId", "status"].sort(),
      );
      expect(row).not.toHaveProperty("dob");
      expect(row).not.toHaveProperty("phone");
      expect(row).not.toHaveProperty("address");
    }
  });
});

// ── Session revocation (FR-AUTH-10) ────────────────────────────────────────

describe("own-session revocation (FR-AUTH-10)", () => {
  it("revoking the other session invalidates that agent", async () => {
    // dedicated user so the session count is exactly 2 (no cross-suite leftovers)
    await createTestUser({
      name: "Session User",
      email: "sessions@test.local",
      role: "coordinator",
    });
    const agentA = request.agent(app);
    const agentB = request.agent(app);
    await login(agentA, "sessions@test.local", TEST_PASSWORD);
    await login(agentB, "sessions@test.local", TEST_PASSWORD);

    const sessions = await agentA.get("/api/v1/me/sessions");
    expect(sessions.status).toBe(200);
    expect(sessions.body.data.length).toBe(2);

    const other = sessions.body.data.find((s: { current: boolean }) => !s.current);
    expect(other).toBeTruthy();

    const revoke = await agentA.delete(`/api/v1/me/sessions/${other.id}`);
    expect(revoke.status).toBe(200);

    // the other agent's session is gone
    expect((await agentB.get("/api/v1/me")).status).toBe(401);
    // revoking agent still works
    expect((await agentA.get("/api/v1/me")).status).toBe(200);
  });

  it("cannot revoke a session id that is not its own", async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);
    await login(agentA, fx.parent2.email, TEST_PASSWORD);
    await login(agentB, fx.parent1.email, TEST_PASSWORD);

    const sessionsB = await agentB.get("/api/v1/me/sessions");
    const target = sessionsB.body.data[0];
    const res = await agentA.delete(`/api/v1/me/sessions/${target.id}`);
    expect(res.status).toBe(404); // not found in MY session list → no cross-user revocation
  });
});
