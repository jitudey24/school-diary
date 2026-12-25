import mongoose from "mongoose";
import request from "supertest";
import { hashPassword } from "better-auth/crypto";
import type { Role } from "../src/types/actor.js";

/**
 * Shared fixtures for integration/security suites (docs/12 §4).
 * Users are inserted in Better Auth's own shape (users + credential account)
 * so sign-in through the REAL /api/auth/sign-in/email endpoint works.
 */

/** Cookie-keeping supertest agent (returned by `request.agent(app)`). */
export type TestAgent = ReturnType<typeof request.agent>;

export const oid = (): mongoose.Types.ObjectId => new mongoose.Types.ObjectId();

const APP_COLLECTIONS = [
  "users",
  "sessions",
  "accounts",
  "verifications",
  "students",
  "teachers",
  "classes",
  "sections",
  "teacherAssignments",
  "studentGuardianLinks",
  "auditLogs",
];

/** Wipe every app collection (each suite owns its own data). */
export async function resetDb(): Promise<void> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("test database not connected");
  for (const name of APP_COLLECTIONS) {
    await db.collection(name).deleteMany({});
  }
}

export type TestUserInput = {
  name: string;
  email: string;
  role: Role;
  password?: string;
  banned?: boolean;
};

export const TEST_PASSWORD = "Sup3rSecret!42";

/** Insert a sign-in-able user (role on the user doc, hash on the account). */
export async function createTestUser(
  input: TestUserInput,
): Promise<{ id: string; password: string }> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("test database not connected");
  const password = input.password ?? TEST_PASSWORD;
  const now = new Date();
  const result = await db.collection("users").insertOne({
    name: input.name,
    email: input.email,
    emailVerified: true,
    image: null,
    role: input.role,
    banned: input.banned ?? false,
    banReason: null,
    banExpires: null,
    createdAt: now,
    updatedAt: now,
  });
  await db.collection("accounts").insertOne({
    userId: result.insertedId,
    providerId: "credential",
    accountId: result.insertedId.toString(),
    password: await hashPassword(password),
    createdAt: now,
    updatedAt: now,
  });
  return { id: result.insertedId.toString(), password };
}

export async function createTestTeacher(
  userId: string,
  overrides: Partial<{
    employeeId: string;
    firstName: string;
    lastName: string;
    email: string;
    status: string;
  }> = {},
): Promise<string> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("test database not connected");
  const result = await db.collection("teachers").insertOne({
    userId: new mongoose.Types.ObjectId(userId),
    employeeId: overrides.employeeId ?? `EMP-${oid().toHexString().slice(0, 8)}`,
    firstName: overrides.firstName ?? "Test",
    lastName: overrides.lastName ?? "Teacher",
    email: overrides.email ?? "teacher@test.local",
    subjects: ["Mathematics"],
    status: overrides.status ?? "active",
  });
  return result.insertedId.toString();
}

export async function createTestClass(
  name = "Grade 6",
  academicYear = "2026-2027",
): Promise<string> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("test database not connected");
  const result = await db
    .collection("classes")
    .insertOne({ name, academicYear, order: 1, status: "active" });
  return result.insertedId.toString();
}

export async function createTestSection(
  classId: string,
  name: string,
  academicYear = "2026-2027",
  classTeacherId?: string,
): Promise<string> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("test database not connected");
  const result = await db.collection("sections").insertOne({
    classId: new mongoose.Types.ObjectId(classId),
    name,
    academicYear,
    classTeacherId: classTeacherId ? new mongoose.Types.ObjectId(classTeacherId) : undefined,
    status: "active",
  });
  return result.insertedId.toString();
}

export async function createTestStudent(input: {
  admissionNo: string;
  firstName: string;
  lastName: string;
  sectionId: string;
  userId?: string;
}): Promise<string> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("test database not connected");
  const result = await db.collection("students").insertOne({
    admissionNo: input.admissionNo,
    firstName: input.firstName,
    lastName: input.lastName,
    currentSectionId: new mongoose.Types.ObjectId(input.sectionId),
    academicYear: "2026-2027",
    userId: input.userId ? new mongoose.Types.ObjectId(input.userId) : undefined,
    status: "active",
  });
  return result.insertedId.toString();
}

export async function createTestAssignment(input: {
  teacherId: string;
  sectionId: string;
  subject?: string;
  role?: string;
}): Promise<string> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("test database not connected");
  const result = await db.collection("teacherAssignments").insertOne({
    teacherId: new mongoose.Types.ObjectId(input.teacherId),
    sectionId: new mongoose.Types.ObjectId(input.sectionId),
    subject: input.subject ?? "Mathematics",
    role: input.role ?? "subjectTeacher",
    academicYear: "2026-2027",
    active: true,
  });
  return result.insertedId.toString();
}

export async function createTestLink(input: {
  userId: string;
  studentId: string;
  relation?: string;
  status?: string;
}): Promise<string> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("test database not connected");
  const result = await db.collection("studentGuardianLinks").insertOne({
    userId: new mongoose.Types.ObjectId(input.userId),
    studentId: new mongoose.Types.ObjectId(input.studentId),
    relation: input.relation ?? "mother",
    isPrimary: true,
    status: input.status ?? "active",
    linkedBy: null,
    createdAt: new Date(),
  });
  return result.insertedId.toString();
}

/** Sign in through the REAL Better Auth endpoint; returns the session cookie. */
export async function login(agent: TestAgent, email: string, password: string): Promise<string> {
  const res = await agent.post("/api/auth/sign-in/email").send({ email, password });
  if (res.status !== 200) {
    throw new Error(`login failed (${res.status}) for ${email}: ${JSON.stringify(res.body)}`);
  }
  const setCookie: string | string[] | undefined = res.headers["set-cookie"];
  const cookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!cookie) throw new Error("no set-cookie on sign-in");
  return cookie.split(";")[0] as string;
}
