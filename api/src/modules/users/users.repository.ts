import mongoose from "mongoose";
import { escapeRegex, paginate, type ListQuery } from "../../lib/pagination.js";
import type { Role } from "../../types/actor.js";

/**
 * Read-only access to the Better Auth–owned `users` collection (docs/05 §3).
 * All WRITES go through Better Auth APIs in the service — never here.
 */

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  emailVerified: boolean;
  image?: string;
  createdAt: Date;
};

type UserDoc = {
  _id: mongoose.Types.ObjectId;
  name?: string;
  email?: string;
  role?: string;
  banned?: boolean;
  emailVerified?: boolean;
  image?: string;
  createdAt?: Date;
};

const usersCollection = (): mongoose.mongo.Collection<UserDoc> => {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB is not connected yet — check /health");
  return db.collection<UserDoc>("users");
};

const toUserRecord = (doc: UserDoc): UserRecord => ({
  id: String(doc._id),
  name: doc.name ?? "",
  email: doc.email ?? "",
  role: doc.role ?? "",
  banned: doc.banned === true,
  emailVerified: doc.emailVerified === true,
  image: doc.image ?? undefined,
  createdAt: doc.createdAt ?? new Date(0),
});

export type ListUsersFilter = ListQuery & { role?: Role };

export const usersRepository = {
  async findPaged(filter: ListUsersFilter): Promise<{ rows: UserRecord[]; total: number }> {
    const query: Record<string, unknown> = {};
    if (filter.role) query.role = filter.role;
    if (filter.q) {
      const pattern = new RegExp(escapeRegex(filter.q), "i");
      query.$or = [{ name: pattern }, { email: pattern }];
    }
    const { skip, limit } = paginate(filter);
    const collection = usersCollection();
    const [docs, total] = await Promise.all([
      collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(query),
    ]);
    return { rows: docs.map(toUserRecord), total };
  },

  async findById(id: string): Promise<UserRecord | null> {
    const doc = await usersCollection().findOne({ _id: new mongoose.Types.ObjectId(id) });
    return doc ? toUserRecord(doc) : null;
  },
};
