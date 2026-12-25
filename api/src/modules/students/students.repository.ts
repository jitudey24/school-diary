import mongoose from "mongoose";
import { escapeRegex, paginate, type ListQuery } from "../../lib/pagination.js";

/**
 * Data access for `students` + `studentGuardianLinks` (docs/05 §4.5/§4.6).
 * Scope filters arrive from the service already resolved — this layer only
 * builds queries, never decides who may see what (docs/08 §1).
 */

const oid = (id: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(id);

const db = (): mongoose.mongo.Db => {
  const connection = mongoose.connection.db;
  if (!connection) throw new Error("MongoDB is not connected yet — check /health");
  return connection;
};

export type StudentDoc = {
  _id: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  admissionNo: string;
  firstName: string;
  lastName: string;
  dob?: Date;
  gender?: string;
  currentSectionId: mongoose.Types.ObjectId;
  academicYear?: string;
  photoUrl?: string;
  phone?: string;
  address?: string;
  status: string;
  archivedAt?: Date;
};

export type StudentFilter = ListQuery & {
  /** Resolved scope (null = unrestricted/admin). Empty array = nobody. */
  scopedStudentIds?: string[] | null;
  scopedSectionIds?: string[] | null;
  sectionId?: string;
  status?: string;
  admissionNo?: string;
  /** Coordinator sees a reduced field set (docs/06 §4 "minimal"). */
  minimal?: boolean;
};

const buildQuery = (filter: StudentFilter): Record<string, unknown> => {
  const query: Record<string, unknown> = {};

  if (filter.scopedStudentIds) query._id = { $in: filter.scopedStudentIds.map(oid) };
  if (filter.scopedSectionIds) {
    // Scope and section filter must INTERSECT — a section filter may never
    // replace the scope (else a scope-escaping ?sectionId= would leak a roster).
    const allowed = filter.sectionId
      ? filter.scopedSectionIds.filter((id) => id === filter.sectionId)
      : filter.scopedSectionIds;
    query.currentSectionId = { $in: allowed.map(oid) };
  } else if (filter.sectionId) {
    query.currentSectionId = oid(filter.sectionId);
  }
  if (filter.status) query.status = filter.status;
  if (filter.admissionNo) query.admissionNo = filter.admissionNo;
  if (filter.q) {
    const pattern = new RegExp(escapeRegex(filter.q), "i");
    query.$or = [{ firstName: pattern }, { lastName: pattern }, { admissionNo: pattern }];
  }
  return query;
};

const MINIMAL_PROJECTION = {
  firstName: 1,
  lastName: 1,
  admissionNo: 1,
  currentSectionId: 1,
  status: 1,
} as const;

export const studentsRepository = {
  async findPaged(filter: StudentFilter): Promise<{ rows: StudentDoc[]; total: number }> {
    const query = buildQuery(filter);
    const { skip, limit } = paginate(filter);
    const collection = db().collection<StudentDoc>("students");
    const find = collection.find(query).sort({ firstName: 1, lastName: 1 }).skip(skip).limit(limit);
    if (filter.minimal) find.project(MINIMAL_PROJECTION);
    const [rows, total] = await Promise.all([find.toArray(), collection.countDocuments(query)]);
    return { rows, total };
  },

  async findById(id: string): Promise<StudentDoc | null> {
    return db()
      .collection<StudentDoc>("students")
      .findOne({ _id: oid(id) });
  },

  async findByAdmissionNo(admissionNo: string): Promise<StudentDoc | null> {
    return db().collection<StudentDoc>("students").findOne({ admissionNo });
  },

  /** All students matching filters without pagination (CSV export). */
  async findAll(filter: StudentFilter): Promise<StudentDoc[]> {
    return db()
      .collection<StudentDoc>("students")
      .find(buildQuery(filter))
      .sort({ firstName: 1, lastName: 1 })
      .toArray();
  },

  async insert(doc: Omit<StudentDoc, "_id">): Promise<string> {
    const result = await db()
      .collection<StudentDoc>("students")
      .insertOne({ ...doc } as StudentDoc);
    return result.insertedId.toString();
  },

  async update(id: string, setFields: Record<string, unknown>): Promise<void> {
    await db()
      .collection("students")
      .updateOne({ _id: oid(id) }, { $set: setFields });
  },
};

// ── studentGuardianLinks (security-critical, docs/05 §4.6) ──────────────────

export type GuardianLinkDoc = {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  relation: string;
  isPrimary: boolean;
  status: string;
  linkedBy?: mongoose.Types.ObjectId;
  revokedAt?: Date;
  createdAt: Date;
};

export const guardianLinksRepository = {
  async listByStudent(studentId: string): Promise<GuardianLinkDoc[]> {
    return db()
      .collection<GuardianLinkDoc>("studentGuardianLinks")
      .find({ studentId: oid(studentId) })
      .sort({ isPrimary: -1, createdAt: 1 })
      .toArray();
  },

  /** Live active-link lookup used by BR-01 checks (also see lib/scope.ts). */
  async findActivePair(userId: string, studentId: string): Promise<GuardianLinkDoc | null> {
    return db()
      .collection<GuardianLinkDoc>("studentGuardianLinks")
      .findOne({ userId: oid(userId), studentId: oid(studentId), status: "active" });
  },

  /** Any link row for the pair (active or revoked) — re-link reactivates. */
  async findAnyPair(userId: string, studentId: string): Promise<GuardianLinkDoc | null> {
    return db()
      .collection<GuardianLinkDoc>("studentGuardianLinks")
      .findOne({ userId: oid(userId), studentId: oid(studentId) }, { sort: { status: 1 } });
  },

  async insert(doc: Omit<GuardianLinkDoc, "_id">): Promise<string> {
    const result = await db()
      .collection<GuardianLinkDoc>("studentGuardianLinks")
      .insertOne({ ...doc } as GuardianLinkDoc);
    return result.insertedId.toString();
  },

  async reactivate(linkId: string, fields: Partial<GuardianLinkDoc>): Promise<void> {
    await db()
      .collection("studentGuardianLinks")
      .updateOne({ _id: oid(linkId) }, { $set: { status: "active", revokedAt: null, ...fields } });
  },

  async revoke(linkId: string): Promise<void> {
    await db()
      .collection("studentGuardianLinks")
      .updateOne({ _id: oid(linkId) }, { $set: { status: "revoked", revokedAt: new Date() } });
  },

  async findById(linkId: string): Promise<GuardianLinkDoc | null> {
    return db()
      .collection<GuardianLinkDoc>("studentGuardianLinks")
      .findOne({ _id: oid(linkId) });
  },
};
