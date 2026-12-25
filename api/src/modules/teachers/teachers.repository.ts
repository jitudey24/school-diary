import mongoose from "mongoose";
import { escapeRegex, paginate, type ListQuery } from "../../lib/pagination.js";

/** Data access for `teachers` (docs/05 §4.1). Writes mirrored to `users` stay in the service. */

const oid = (id: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(id);

const db = (): mongoose.mongo.Db => {
  const connection = mongoose.connection.db;
  if (!connection) throw new Error("MongoDB is not connected yet — check /health");
  return connection;
};

export type TeacherDoc = {
  _id: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  subjects: string[];
  status: string;
  joiningDate?: Date;
};

export type ListTeachersFilter = ListQuery & { status?: string };

export const teachersRepository = {
  async findPaged(filter: ListTeachersFilter): Promise<{ rows: TeacherDoc[]; total: number }> {
    const query: Record<string, unknown> = {};
    if (filter.status) query.status = filter.status;
    if (filter.q) {
      const pattern = new RegExp(escapeRegex(filter.q), "i");
      query.$or = [
        { firstName: pattern },
        { lastName: pattern },
        { employeeId: pattern },
        { email: pattern },
      ];
    }
    const { skip, limit } = paginate(filter);
    const collection = db().collection<TeacherDoc>("teachers");
    const [rows, total] = await Promise.all([
      collection.find(query).sort({ firstName: 1, lastName: 1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(query),
    ]);
    return { rows, total };
  },

  async findById(id: string): Promise<TeacherDoc | null> {
    return db()
      .collection<TeacherDoc>("teachers")
      .findOne({ _id: oid(id) });
  },

  async findByEmployeeId(employeeId: string, excludeId?: string): Promise<TeacherDoc | null> {
    const query: Record<string, unknown> = { employeeId };
    if (excludeId) query._id = { $ne: oid(excludeId) };
    return db().collection<TeacherDoc>("teachers").findOne(query);
  },

  async findByUserId(userId: string): Promise<TeacherDoc | null> {
    return db()
      .collection<TeacherDoc>("teachers")
      .findOne({ userId: oid(userId) });
  },

  async insert(doc: Omit<TeacherDoc, "_id">): Promise<string> {
    const result = await db()
      .collection<TeacherDoc>("teachers")
      .insertOne({ ...doc } as TeacherDoc);
    return result.insertedId.toString();
  },

  async update(id: string, setFields: Record<string, unknown>): Promise<void> {
    await db()
      .collection("teachers")
      .updateOne({ _id: oid(id) }, { $set: setFields });
  },
};
