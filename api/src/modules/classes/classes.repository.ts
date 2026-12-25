import mongoose from "mongoose";

/** Data access for `classes`, `sections`, `teacherAssignments` (docs/05 §4.2–4.4). */

const oid = (id: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(id);

const db = (): mongoose.mongo.Db => {
  const connection = mongoose.connection.db;
  if (!connection) throw new Error("MongoDB is not connected yet — check /health");
  return connection;
};

export type ClassDoc = {
  _id: mongoose.Types.ObjectId;
  name: string;
  academicYear: string;
  order?: number;
  status: string;
};

export type SectionDoc = {
  _id: mongoose.Types.ObjectId;
  classId: mongoose.Types.ObjectId;
  name: string;
  academicYear?: string;
  classTeacherId?: mongoose.Types.ObjectId;
  status: string;
};

export type AssignmentDoc = {
  _id: mongoose.Types.ObjectId;
  teacherId: mongoose.Types.ObjectId;
  sectionId: mongoose.Types.ObjectId;
  subject: string;
  role: string;
  academicYear?: string;
  active: boolean;
};

export const classesRepository = {
  async findAll(): Promise<ClassDoc[]> {
    return db().collection<ClassDoc>("classes").find({}).sort({ order: 1, name: 1 }).toArray();
  },

  async findById(id: string): Promise<ClassDoc | null> {
    return db()
      .collection<ClassDoc>("classes")
      .findOne({ _id: oid(id) });
  },

  async findByNameYear(
    name: string,
    academicYear: string,
    excludeId?: string,
  ): Promise<ClassDoc | null> {
    const query: Record<string, unknown> = { name, academicYear };
    if (excludeId) query._id = { $ne: oid(excludeId) };
    return db().collection<ClassDoc>("classes").findOne(query);
  },

  async insert(doc: Omit<ClassDoc, "_id">): Promise<string> {
    const result = await db()
      .collection<ClassDoc>("classes")
      .insertOne({ ...doc } as ClassDoc);
    return result.insertedId.toString();
  },

  async update(id: string, setFields: Record<string, unknown>): Promise<void> {
    await db()
      .collection("classes")
      .updateOne({ _id: oid(id) }, { $set: setFields });
  },
};

export const sectionsRepository = {
  async findByClassIds(classIds: string[]): Promise<SectionDoc[]> {
    if (classIds.length === 0) return [];
    return db()
      .collection<SectionDoc>("sections")
      .find({ classId: { $in: classIds.map(oid) } })
      .sort({ name: 1 })
      .toArray();
  },

  async findById(id: string): Promise<SectionDoc | null> {
    return db()
      .collection<SectionDoc>("sections")
      .findOne({ _id: oid(id) });
  },

  async findByNameYear(
    classId: string,
    name: string,
    academicYear: string,
    excludeId?: string,
  ): Promise<SectionDoc | null> {
    const query: Record<string, unknown> = { classId: oid(classId), name, academicYear };
    if (excludeId) query._id = { $ne: oid(excludeId) };
    return db().collection<SectionDoc>("sections").findOne(query);
  },

  async insert(doc: Omit<SectionDoc, "_id">): Promise<string> {
    const result = await db()
      .collection<SectionDoc>("sections")
      .insertOne({ ...doc } as SectionDoc);
    return result.insertedId.toString();
  },

  async update(id: string, setFields: Record<string, unknown>): Promise<void> {
    await db()
      .collection("sections")
      .updateOne({ _id: oid(id) }, { $set: setFields });
  },
};

export const assignmentsRepository = {
  /** Active assignments for scoping (docs/05 §7.2 source of truth). */
  async findActiveByTeacher(teacherId: string): Promise<AssignmentDoc[]> {
    return db()
      .collection<AssignmentDoc>("teacherAssignments")
      .find({ teacherId: oid(teacherId), active: true })
      .toArray();
  },

  async findActiveBySections(sectionIds: string[]): Promise<AssignmentDoc[]> {
    if (sectionIds.length === 0) return [];
    return db()
      .collection<AssignmentDoc>("teacherAssignments")
      .find({ sectionId: { $in: sectionIds.map(oid) }, active: true })
      .toArray();
  },

  async findById(id: string): Promise<AssignmentDoc | null> {
    return db()
      .collection<AssignmentDoc>("teacherAssignments")
      .findOne({ _id: oid(id) });
  },

  /** One row per (teacher, section, subject, year) — unique index backed. */
  async findByTuple(
    teacherId: string,
    sectionId: string,
    subject: string,
    academicYear?: string,
  ): Promise<AssignmentDoc | null> {
    const query: Record<string, unknown> = {
      teacherId: oid(teacherId),
      sectionId: oid(sectionId),
      subject,
    };
    if (academicYear) query.academicYear = academicYear;
    return db().collection<AssignmentDoc>("teacherAssignments").findOne(query);
  },

  async insert(doc: Omit<AssignmentDoc, "_id">): Promise<string> {
    const result = await db()
      .collection<AssignmentDoc>("teacherAssignments")
      .insertOne({ ...doc } as AssignmentDoc);
    return result.insertedId.toString();
  },

  async update(id: string, setFields: Record<string, unknown>): Promise<void> {
    await db()
      .collection("teacherAssignments")
      .updateOne({ _id: oid(id) }, { $set: setFields });
  },

  /** Offboard helper: deactivate every assignment of a teacher. */
  async deactivateByTeacher(teacherId: string): Promise<number> {
    const result = await db()
      .collection("teacherAssignments")
      .updateMany({ teacherId: oid(teacherId), active: true }, { $set: { active: false } });
    return result.modifiedCount;
  },
};
