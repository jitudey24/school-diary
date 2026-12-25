/**
 * Phase 1A dev/test seed — populates the REAL database (docs/11 AC-1A #1).
 *
 * - Idempotent: existing e-mails / admission numbers / class names are reused.
 * - No hardcoded credentials: one password per run comes from SEED_PASSWORD
 *   or is generated randomly and printed ONCE to stdout (dev machines only).
 * - Creates: 5 roles + 2 teachers + Grade 6 (A/B) + 3 students + 2 guardian
 *   links + teacher assignments — the fixture set the manual test plan needs.
 *
 * Run:  npm run seed -w api        (or: npx tsx scripts/seed-dev.ts in api/)
 */
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { hashPassword } from "better-auth/crypto";
import { mongoUri } from "../src/config/env.js";
import { ensureIndexes } from "../src/db/indexes.js";

type PasswordLedger = { created: string[]; password: string };

const password = process.env.SEED_PASSWORD ?? randomBytes(12).toString("base64url");
const ledger: PasswordLedger = { created: [], password };

async function ensureUser(
  db: mongoose.mongo.Db,
  input: { name: string; email: string; role: string; emailVerified?: boolean },
): Promise<string> {
  const existing = await db.collection("users").findOne({ email: input.email });
  if (existing) return String(existing._id);

  const now = new Date();
  const result = await db.collection("users").insertOne({
    name: input.name,
    email: input.email,
    emailVerified: input.emailVerified ?? true,
    image: null,
    role: input.role,
    banned: false,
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
  ledger.created.push(`${input.email} (${input.role})`);
  return result.insertedId.toString();
}

async function ensureTeacher(
  db: mongoose.mongo.Db,
  input: {
    userId: string;
    employeeId: string;
    firstName: string;
    lastName: string;
    email: string;
    subjects: string[];
  },
): Promise<string> {
  const existing = await db.collection("teachers").findOne({ employeeId: input.employeeId });
  if (existing) return String(existing._id);
  const result = await db.collection("teachers").insertOne({
    userId: new mongoose.Types.ObjectId(input.userId),
    employeeId: input.employeeId,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    subjects: input.subjects,
    status: "active",
    joiningDate: new Date("2024-06-01T00:00:00.000Z"),
  });
  return result.insertedId.toString();
}

async function ensureClass(
  db: mongoose.mongo.Db,
  name: string,
  academicYear: string,
): Promise<string> {
  const existing = await db.collection("classes").findOne({ name, academicYear });
  if (existing) return String(existing._id);
  const result = await db
    .collection("classes")
    .insertOne({ name, academicYear, order: 6, status: "active" });
  return result.insertedId.toString();
}

async function ensureSection(
  db: mongoose.mongo.Db,
  input: { classId: string; name: string; academicYear: string; classTeacherId?: string },
): Promise<string> {
  const existing = await db.collection("sections").findOne({
    classId: new mongoose.Types.ObjectId(input.classId),
    name: input.name,
    academicYear: input.academicYear,
  });
  if (existing) return String(existing._id);
  const result = await db.collection("sections").insertOne({
    classId: new mongoose.Types.ObjectId(input.classId),
    name: input.name,
    academicYear: input.academicYear,
    classTeacherId: input.classTeacherId
      ? new mongoose.Types.ObjectId(input.classTeacherId)
      : undefined,
    status: "active",
  });
  return result.insertedId.toString();
}

async function ensureStudent(
  db: mongoose.mongo.Db,
  input: {
    admissionNo: string;
    firstName: string;
    lastName: string;
    sectionId: string;
    academicYear: string;
    userId?: string;
    dob?: string;
  },
): Promise<string> {
  const existing = await db.collection("students").findOne({ admissionNo: input.admissionNo });
  if (existing) return String(existing._id);
  const result = await db.collection("students").insertOne({
    admissionNo: input.admissionNo,
    firstName: input.firstName,
    lastName: input.lastName,
    dob: input.dob ? new Date(`${input.dob}T00:00:00.000Z`) : undefined,
    gender: undefined,
    currentSectionId: new mongoose.Types.ObjectId(input.sectionId),
    academicYear: input.academicYear,
    userId: input.userId ? new mongoose.Types.ObjectId(input.userId) : undefined,
    status: "active",
  });
  return result.insertedId.toString();
}

async function ensureAssignment(
  db: mongoose.mongo.Db,
  input: {
    teacherId: string;
    sectionId: string;
    subject: string;
    role: string;
    academicYear: string;
  },
): Promise<string> {
  const existing = await db.collection("teacherAssignments").findOne({
    teacherId: new mongoose.Types.ObjectId(input.teacherId),
    sectionId: new mongoose.Types.ObjectId(input.sectionId),
    subject: input.subject,
    academicYear: input.academicYear,
  });
  if (existing) return String(existing._id);
  const result = await db.collection("teacherAssignments").insertOne({
    teacherId: new mongoose.Types.ObjectId(input.teacherId),
    sectionId: new mongoose.Types.ObjectId(input.sectionId),
    subject: input.subject,
    role: input.role,
    academicYear: input.academicYear,
    active: true,
  });
  return result.insertedId.toString();
}

async function ensureGuardianLink(
  db: mongoose.mongo.Db,
  input: { userId: string; studentId: string; relation: string; isPrimary: boolean },
): Promise<string> {
  const existing = await db.collection("studentGuardianLinks").findOne({
    userId: new mongoose.Types.ObjectId(input.userId),
    studentId: new mongoose.Types.ObjectId(input.studentId),
    status: "active",
  });
  if (existing) return String(existing._id);
  const result = await db.collection("studentGuardianLinks").insertOne({
    userId: new mongoose.Types.ObjectId(input.userId),
    studentId: new mongoose.Types.ObjectId(input.studentId),
    relation: input.relation,
    isPrimary: input.isPrimary,
    status: "active",
    linkedBy: null,
    createdAt: new Date(),
  });
  return result.insertedId.toString();
}

async function main(): Promise<void> {
  await mongoose.connect(mongoUri);
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB did not connect");
  await ensureIndexes();

  // ── Users (5 roles) ──────────────────────────────────────────────────────
  const adminId = await ensureUser(db, {
    name: "School Admin",
    email: "admin@school.edu",
    role: "admin",
  });
  const teacher1Id = await ensureUser(db, {
    name: "Anita Rao",
    email: "anita.rao@school.edu",
    role: "teacher",
  });
  const teacher2Id = await ensureUser(db, {
    name: "Raj Verma",
    email: "raj.verma@school.edu",
    role: "teacher",
  });
  await ensureUser(db, { name: "Meera Nair", email: "meera.nair@school.edu", role: "coordinator" });
  const parent1Id = await ensureUser(db, {
    name: "Kavita Mehta",
    email: "kavita.mehta@school.edu",
    role: "parent",
  });
  const parent2Id = await ensureUser(db, {
    name: "Suresh Iyer",
    email: "suresh.iyer@school.edu",
    role: "parent",
  });
  const student1Id = await ensureUser(db, {
    name: "Aarav Mehta",
    email: "aarav.mehta@school.edu",
    role: "student",
  });
  const student2Id = await ensureUser(db, {
    name: "Diya Sharma",
    email: "diya.sharma@school.edu",
    role: "student",
  });
  const student3Id = await ensureUser(db, {
    name: "Rohan Iyer",
    email: "rohan.iyer@school.edu",
    role: "student",
  });

  // ── Teacher records ──────────────────────────────────────────────────────
  const t1 = await ensureTeacher(db, {
    userId: teacher1Id,
    employeeId: "SD-T001",
    firstName: "Anita",
    lastName: "Rao",
    email: "anita.rao@school.edu",
    subjects: ["Mathematics", "Science"],
  });
  const t2 = await ensureTeacher(db, {
    userId: teacher2Id,
    employeeId: "SD-T002",
    firstName: "Raj",
    lastName: "Verma",
    email: "raj.verma@school.edu",
    subjects: ["English"],
  });

  // ── Class + sections (AC-1A #1) ──────────────────────────────────────────
  const academicYear = "2026-2027";
  const classId = await ensureClass(db, "Grade 6", academicYear);
  const secA = await ensureSection(db, { classId, name: "A", academicYear, classTeacherId: t1 });
  const secB = await ensureSection(db, { classId, name: "B", academicYear, classTeacherId: t2 });

  // ── Teacher assignments (teacher1 → ONLY section A, teacher2 → ONLY B) ───
  await ensureAssignment(db, {
    teacherId: t1,
    sectionId: secA,
    subject: "Mathematics",
    role: "classTeacher",
    academicYear,
  });
  await ensureAssignment(db, {
    teacherId: t1,
    sectionId: secA,
    subject: "Science",
    role: "subjectTeacher",
    academicYear,
  });
  await ensureAssignment(db, {
    teacherId: t2,
    sectionId: secB,
    subject: "English",
    role: "classTeacher",
    academicYear,
  });

  // ── Students (2 in A, 1 in B) ───────────────────────────────────────────
  const s1 = await ensureStudent(db, {
    admissionNo: "2026-0001",
    firstName: "Aarav",
    lastName: "Mehta",
    sectionId: secA,
    academicYear,
    userId: student1Id,
    dob: "2015-04-12",
  });
  const s2 = await ensureStudent(db, {
    admissionNo: "2026-0002",
    firstName: "Diya",
    lastName: "Sharma",
    sectionId: secA,
    academicYear,
    userId: student2Id,
    dob: "2015-08-30",
  });
  const s3 = await ensureStudent(db, {
    admissionNo: "2026-0003",
    firstName: "Rohan",
    lastName: "Iyer",
    sectionId: secB,
    academicYear,
    userId: student3Id,
    dob: "2015-02-05",
  });

  // ── Guardian links (BR-01 fixture: parent1 → s1+s2, parent2 → s3) ───────
  await ensureGuardianLink(db, {
    userId: parent1Id,
    studentId: s1,
    relation: "mother",
    isPrimary: true,
  });
  await ensureGuardianLink(db, {
    userId: parent1Id,
    studentId: s2,
    relation: "mother",
    isPrimary: false,
  });
  await ensureGuardianLink(db, {
    userId: parent2Id,
    studentId: s3,
    relation: "father",
    isPrimary: true,
  });

  console.log("\n✅ Seed complete (idempotent — re-run safely)");
  console.log(`   database: ${mongoUri}`);
  console.log(
    `   users:    ${adminId ? "admin, 2 teachers, coordinator, 2 parents, 3 students" : ""}`,
  );
  console.log(`   classes:  Grade 6 [${academicYear}] → sections A (t1) / B (t2)`);
  console.log(`   students: 2026-0001, 2026-0002 (A) · 2026-0003 (B)`);
  console.log(`   links:    kavita → 0001+0002 · suresh → 0003\n`);
  if (ledger.created.length > 0) {
    console.log("   ⚠ Generated dev password (shown once — set SEED_PASSWORD to fix it):");
    console.log(`     password: ${ledger.password}\n`);
    console.log("   New accounts:");
    for (const entry of ledger.created) console.log(`     - ${entry}`);
    console.log("");
  } else {
    console.log("   (all accounts already existed — passwords unchanged)\n");
  }
}

main()
  .then(() => mongoose.disconnect())
  .catch(async (err) => {
    console.error("❌ seed failed:", err);
    await mongoose.disconnect();
    process.exitCode = 1;
  });
