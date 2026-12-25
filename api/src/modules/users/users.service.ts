import mongoose from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { getAuth, isDuplicateKeyError, mapBetterAuthError } from "../auth/better-auth.js";
import { conflict, notFound } from "../../lib/errors.js";
import { recordAudit, requestMeta } from "../../lib/audit.js";
import { findUserByEmail, getUserBasic } from "../../lib/directory.js";
import type { ActorContext } from "../../types/actor.js";
import { usersRepository, type UserRecord } from "./users.repository.js";
import type {
  CreateUserInput,
  ListAuditQuery,
  ListUsersQuery,
  UpdateUserInput,
} from "./users.schemas.js";
import { listMeta } from "../../lib/pagination.js";

/** User DTO — never exposes password hashes or session material (docs/06 §3). */
export type UserDTO = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  emailVerified: boolean;
  createdAt: string;
};

const toUserDTO = (record: UserRecord): UserDTO => ({
  id: record.id,
  name: record.name,
  email: record.email,
  role: record.role,
  banned: record.banned,
  emailVerified: record.emailVerified,
  createdAt: record.createdAt.toISOString(),
});

/** Audit ip/userAgent extraction from the actor's original request. */
const auditContext = (actor: ActorContext): { ip?: string; userAgent?: string } =>
  requestMeta(actor.headers);

/** listSessions through Better Auth, mapped to the minimal shape we expose. */
type OwnSession = {
  id: string;
  token: string;
  createdAt: Date;
  updatedAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
};

async function fetchOwnSessions(actor: ActorContext): Promise<OwnSession[]> {
  try {
    const result = await (
      await getAuth()
    ).api.listSessions({ headers: fromNodeHeaders(actor.headers) });
    return Array.isArray(result) ? result : [];
  } catch (err) {
    return mapBetterAuthError(err);
  }
}

export const usersService = {
  async list(actor: ActorContext, query: ListUsersQuery) {
    const { rows, total } = await usersRepository.findPaged(query);
    return { data: rows.map(toUserDTO), meta: listMeta(query, total) };
  },

  async getById(actor: ActorContext, id: string): Promise<UserDTO> {
    const record = await usersRepository.findById(id);
    if (!record) throw notFound("User not found");
    return toUserDTO(record);
  },

  /**
   * POST /users — provisions an account through the Better Auth admin API
   * (hashes the password; runs with the caller's admin session).
   */
  async create(actor: ActorContext, input: CreateUserInput): Promise<UserDTO> {
    const existing = await findUserByEmail(input.email);
    if (existing) throw conflict("Email already exists");

    let created: { id?: string; user?: { id: string } };
    try {
      created = await (
        await getAuth()
      ).api.createUser({
        headers: fromNodeHeaders(actor.headers),
        body: {
          name: input.name,
          email: input.email.toLowerCase(),
          password: input.password,
          role: input.role,
        },
      });
    } catch (err) {
      if (isDuplicateKeyError(err)) throw conflict("Email already exists");
      mapBetterAuthError(err);
    }

    const userId = created.id ?? created.user?.id ?? "";
    await recordAudit({
      actor,
      action: "user.create",
      entity: "users",
      entityId: userId,
      meta: { email: input.email.toLowerCase(), role: input.role },
      ...auditContext(actor),
    });

    const record = userId ? await usersRepository.findById(userId) : null;
    if (!record) throw notFound("User not found after creation");
    return toUserDTO(record);
  },

  /** PATCH /users/:id — name/email via direct update; role via admin setRole. */
  async update(actor: ActorContext, id: string, input: UpdateUserInput): Promise<UserDTO> {
    const current = await usersRepository.findById(id);
    if (!current) throw notFound("User not found");

    if (input.email && input.email.toLowerCase() !== current.email) {
      const existing = await findUserByEmail(input.email);
      if (existing && existing.id !== id) throw conflict("Email already exists");
    }

    const setFields: Record<string, unknown> = {};
    if (input.name !== undefined) setFields.name = input.name;
    if (input.email !== undefined) setFields.email = input.email.toLowerCase();

    if (Object.keys(setFields).length > 0) {
      try {
        await mongoose.connection.db
          ?.collection("users")
          .updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: setFields });
      } catch (err) {
        if (isDuplicateKeyError(err)) throw conflict("Email already exists");
        throw err;
      }
      await recordAudit({
        actor,
        action: "user.update",
        entity: "users",
        entityId: id,
        meta: { fields: Object.keys(setFields) },
        ...auditContext(actor),
      });
    }

    if (input.role !== undefined && input.role !== current.role) {
      await (
        await getAuth()
      ).api.setRole({
        headers: fromNodeHeaders(actor.headers),
        body: { userId: id, role: input.role },
      });
      await recordAudit({
        actor,
        action: "user.roleChange",
        entity: "users",
        entityId: id,
        meta: { from: current.role, to: input.role },
        ...auditContext(actor),
      });
    }

    const record = await usersRepository.findById(id);
    if (!record) throw notFound("User not found");
    return toUserDTO(record);
  },

  /** DELETE /users/:id — soft-deactivate (banned flag; sessions revoked by plugin). */
  async deactivate(actor: ActorContext, id: string): Promise<UserDTO> {
    const current = await usersRepository.findById(id);
    if (!current) throw notFound("User not found");
    if (current.banned) return toUserDTO(current);

    await (
      await getAuth()
    ).api.banUser({ headers: fromNodeHeaders(actor.headers), body: { userId: id } });
    await recordAudit({
      actor,
      action: "user.deactivate",
      entity: "users",
      entityId: id,
      ...auditContext(actor),
    });

    const record = await usersRepository.findById(id);
    if (!record) throw notFound("User not found");
    return toUserDTO(record);
  },

  /** POST /users/:id/activate — reverse of deactivate. */
  async activate(actor: ActorContext, id: string): Promise<UserDTO> {
    const current = await usersRepository.findById(id);
    if (!current) throw notFound("User not found");
    if (!current.banned) return toUserDTO(current);

    await (
      await getAuth()
    ).api.unbanUser({ headers: fromNodeHeaders(actor.headers), body: { userId: id } });
    await recordAudit({
      actor,
      action: "user.activate",
      entity: "users",
      entityId: id,
      ...auditContext(actor),
    });

    const record = await usersRepository.findById(id);
    if (!record) throw notFound("User not found");
    return toUserDTO(record);
  },

  // ── /me (self-service, docs/06 §5.1) ──────────────────────────────────────

  async getMe(
    actor: ActorContext,
  ): Promise<UserDTO & { studentId?: string; teacherId?: string; sectionId?: string }> {
    const record = await usersRepository.findById(actor.userId);
    if (!record) throw notFound("User not found");
    return {
      ...toUserDTO(record),
      studentId: actor.studentId,
      teacherId: actor.teacherId,
      sectionId: actor.sectionId,
    };
  },

  async updateMe(actor: ActorContext, input: { name?: string; email?: string }): Promise<UserDTO> {
    const setFields: Record<string, unknown> = {};
    if (input.name !== undefined) setFields.name = input.name;
    if (input.email !== undefined) {
      const lower = input.email.toLowerCase();
      const existing = await findUserByEmail(lower);
      if (existing && existing.id !== actor.userId) throw conflict("Email already exists");
      setFields.email = lower;
    }
    if (Object.keys(setFields).length === 0) {
      const record = await usersRepository.findById(actor.userId);
      if (!record) throw notFound("User not found");
      return toUserDTO(record);
    }

    try {
      await mongoose.connection.db
        ?.collection("users")
        .updateOne({ _id: new mongoose.Types.ObjectId(actor.userId) }, { $set: setFields });
    } catch (err) {
      if (isDuplicateKeyError(err)) throw conflict("Email already exists");
      throw err;
    }

    await recordAudit({
      actor,
      action: "user.update",
      entity: "users",
      entityId: actor.userId,
      meta: { self: true, fields: Object.keys(setFields) },
      ...auditContext(actor),
    });

    const record = await usersRepository.findById(actor.userId);
    if (!record) throw notFound("User not found");
    return toUserDTO(record);
  },

  /** Better Auth validates the current password server-side (never stored/audited). */
  async changePassword(
    actor: ActorContext,
    input: { currentPassword: string; newPassword: string },
  ): Promise<void> {
    try {
      await (
        await getAuth()
      ).api.changePassword({
        headers: fromNodeHeaders(actor.headers),
        body: {
          currentPassword: input.currentPassword,
          newPassword: input.newPassword,
          revokeOtherSessions: true,
        },
      });
    } catch (err) {
      mapBetterAuthError(err);
    }
    await recordAudit({
      actor,
      action: "user.update",
      entity: "users",
      entityId: actor.userId,
      meta: { self: true, fields: ["password"] },
      ...auditContext(actor),
    });
  },

  async listSessions(actor: ActorContext) {
    const cookieHeader = actor.headers.cookie ?? "";
    const rawCookie = /(?:^|;\s*)better-auth\.session_token=([^;]+)/.exec(cookieHeader)?.[1];
    // Better Auth signs the cookie: value = "<token>.<signature>" — the DB
    // stores only the token (base64url, no dots), so strip the signature
    // before comparing.
    const currentToken =
      rawCookie !== undefined ? decodeURIComponent(rawCookie).split(".")[0] : undefined;
    const sessions = await fetchOwnSessions(actor);

    return {
      data: sessions.map((session) => ({
        id: session.id,
        current: currentToken !== undefined && session.token === currentToken,
        createdAt: new Date(session.createdAt).toISOString(),
        updatedAt: new Date(session.updatedAt).toISOString(),
        ipAddress: session.ipAddress ?? null,
        userAgent: session.userAgent ?? null,
      })),
    };
  },

  /** Revoke one of the caller's own sessions (by session id). */
  async revokeSession(actor: ActorContext, sessionId: string): Promise<void> {
    const sessions = await fetchOwnSessions(actor);
    const token = sessions.find((session) => session.id === sessionId)?.token;
    if (!token) throw notFound("Session not found");

    try {
      await (
        await getAuth()
      ).api.revokeSession({ headers: fromNodeHeaders(actor.headers), body: { token } });
    } catch (err) {
      mapBetterAuthError(err);
    }
    await recordAudit({
      actor,
      action: "user.sessionRevoke",
      entity: "sessions",
      entityId: sessionId,
      ...auditContext(actor),
    });
  },

  // ── Audit log (admin, docs/06 §3) ─────────────────────────────────────────

  async listAudit(actor: ActorContext, query: ListAuditQuery) {
    const filter: Record<string, unknown> = {};
    if (query.action) filter.action = query.action;
    if (query.entity) filter.entity = query.entity;
    if (query.fromDate || query.toDate) {
      const range: Record<string, Date> = {};
      if (query.fromDate) range.$gte = new Date(`${query.fromDate}T00:00:00.000Z`);
      if (query.toDate) range.$lte = new Date(`${query.toDate}T23:59:59.999Z`);
      filter.createdAt = range;
    }

    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB is not connected yet — check /health");
    const { skip, limit } = { skip: (query.page - 1) * query.limit, limit: query.limit };

    const [docs, total] = await Promise.all([
      db
        .collection("auditLogs")
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      db.collection("auditLogs").countDocuments(filter),
    ]);

    const actorIds = [...new Set(docs.map((doc) => String(doc.actorId)))];
    const actors = await Promise.all(actorIds.map((id) => getUserBasic(id)));
    const actorNames = new Map(
      actors
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
        .map((entry) => [entry.id, entry.name]),
    );

    return {
      data: docs.map((doc) => ({
        id: String(doc._id),
        actorId: String(doc.actorId),
        actorName: actorNames.get(String(doc.actorId)) ?? "Unknown user",
        action: String(doc.action),
        entity: String(doc.entity),
        entityId: doc.entityId ? String(doc.entityId) : null,
        meta: (doc.meta as Record<string, unknown> | undefined) ?? null,
        ip: (doc.ip as string | undefined) ?? null,
        createdAt: new Date(doc.createdAt as Date).toISOString(),
      })),
      meta: listMeta(query, total),
    };
  },
};
