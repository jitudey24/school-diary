import mongoose from "mongoose";

/**
 * Read-only cross-collection lookups shared by modules.
 * Module rule (docs/08 §1): never import another module's repository —
 * shared reads live here alongside scope.ts; mutations stay in the owning module.
 */

const oid = (id: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(id);

const db = (): mongoose.mongo.Db => {
  const connection = mongoose.connection.db;
  if (!connection) throw new Error("MongoDB is not connected yet — check /health");
  return connection;
};

export type UserBasic = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
};

const toUserBasic = (doc: {
  _id: unknown;
  name?: string;
  email?: string;
  role?: string;
  banned?: boolean;
}): UserBasic => ({
  id: String(doc._id),
  name: doc.name ?? "",
  email: doc.email ?? "",
  role: doc.role ?? "",
  banned: doc.banned === true,
});

/** Single user from the Better Auth–owned `users` collection (read-only). */
export async function getUserBasic(userId: string): Promise<UserBasic | null> {
  const doc = await db()
    .collection("users")
    .findOne({ _id: oid(userId) });
  return doc ? toUserBasic(doc) : null;
}

/** Bulk user lookup (e.g. guardian names on a links list). */
export async function getUsersBasic(userIds: string[]): Promise<Map<string, UserBasic>> {
  const result = new Map<string, UserBasic>();
  if (userIds.length === 0) return result;
  const docs = await db()
    .collection("users")
    .find({ _id: { $in: userIds.map(oid) } })
    .toArray();
  for (const doc of docs) result.set(String(doc._id), toUserBasic(doc));
  return result;
}

/** Case-insensitive exact email lookup (uniqueness pre-checks → 409). */
export async function findUserByEmail(email: string): Promise<UserBasic | null> {
  const doc = await db().collection("users").findOne({ email: email.toLowerCase() });
  return doc ? toUserBasic(doc) : null;
}

export type SectionLabel = {
  id: string;
  name: string;
  classId: string;
  className: string;
  academicYear?: string;
  status: string;
};

/** Section ids → label (section name + parent class name) for DTO shaping. */
export async function getSectionLabels(sectionIds: string[]): Promise<Map<string, SectionLabel>> {
  const result = new Map<string, SectionLabel>();
  const unique = [...new Set(sectionIds)].filter(Boolean);
  if (unique.length === 0) return result;

  const sections = await db()
    .collection("sections")
    .find({ _id: { $in: unique.map(oid) } })
    .toArray();
  const classIds = [...new Set(sections.map((s) => String(s.classId)))];
  const classes = await db()
    .collection("classes")
    .find({ _id: { $in: classIds.map(oid) } })
    .toArray();
  const classNames = new Map(classes.map((c) => [String(c._id), String(c.name ?? "")]));

  for (const section of sections) {
    const classId = String(section.classId);
    result.set(String(section._id), {
      id: String(section._id),
      name: String(section.name ?? ""),
      classId,
      className: classNames.get(classId) ?? "",
      academicYear: section.academicYear ? String(section.academicYear) : undefined,
      status: String(section.status ?? "active"),
    });
  }
  return result;
}

export type TeacherBasic = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
};

/** Teacher ids → basic record (class tree class-teacher labels, assignment DTOs). */
export async function getTeachersBasic(teacherIds: string[]): Promise<Map<string, TeacherBasic>> {
  const result = new Map<string, TeacherBasic>();
  const unique = [...new Set(teacherIds)].filter(Boolean);
  if (unique.length === 0) return result;

  const docs = await db()
    .collection("teachers")
    .find({ _id: { $in: unique.map(oid) } })
    .toArray();
  for (const doc of docs) {
    result.set(String(doc._id), {
      id: String(doc._id),
      firstName: String(doc.firstName ?? ""),
      lastName: String(doc.lastName ?? ""),
      email: String(doc.email ?? ""),
      status: String(doc.status ?? "active"),
    });
  }
  return result;
}

/** Referential check before insert/update (docs/05 §5 — no foreign keys). */
export async function isSectionActive(sectionId: string): Promise<boolean> {
  const doc = await db()
    .collection("sections")
    .findOne({ _id: oid(sectionId) }, { projection: { status: 1 } });
  return doc?.status === "active";
}

export async function isTeacherActive(teacherId: string): Promise<boolean> {
  const doc = await db()
    .collection("teachers")
    .findOne({ _id: oid(teacherId) }, { projection: { status: 1 } });
  return doc?.status === "active";
}

/** Active-student counts per section (class tree aggregates). */
export async function countActiveStudentsBySection(
  sectionIds: string[],
): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  const unique = [...new Set(sectionIds)].filter(Boolean);
  if (unique.length === 0) return result;

  const rows = await db()
    .collection("students")
    .aggregate<{ _id: unknown; count: number }>([
      { $match: { currentSectionId: { $in: unique.map(oid) }, status: "active" } },
      { $group: { _id: "$currentSectionId", count: { $sum: 1 } } },
    ])
    .toArray();
  for (const row of rows) result.set(String(row._id), row.count);
  return result;
}

/** Student ids → their section (G-4 parent section derivation). */
export async function getStudentSectionMap(studentIds: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const unique = [...new Set(studentIds)].filter(Boolean);
  if (unique.length === 0) return result;

  const docs = await db()
    .collection("students")
    .find({ _id: { $in: unique.map(oid) } }, { projection: { currentSectionId: 1 } })
    .toArray();
  for (const doc of docs) {
    if (doc.currentSectionId) result.set(String(doc._id), String(doc.currentSectionId));
  }
  return result;
}
