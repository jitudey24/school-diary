import mongoose from "mongoose";
import type { ActorContext } from "../types/actor.js";
import { logger } from "./logger.js";

/**
 * Append-only audit trail (docs/05 §4.20, FR-AUTH-11, docs/10 §8).
 * Every mutation in every module calls recordAudit — verified by
 * integration tests (AC-1A #8). Writes are awaited but failures are
 * logged, never allowed to fail the request.
 */

export const AUDIT_ACTIONS = [
  "user.create",
  "user.update",
  "user.roleChange",
  "user.deactivate",
  "user.activate",
  "user.sessionRevoke",
  "student.create",
  "student.update",
  "student.archive",
  "guardian.link",
  "guardian.unlink",
  "class.create",
  "class.update",
  "section.create",
  "section.update",
  "teacher.create",
  "teacher.update",
  "assignment.create",
  "assignment.delete",
  "parentRequest.approve",
  "parentRequest.reject",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditInput = {
  actor: ActorContext;
  action: AuditAction;
  /** Collection name (docs/05 §4.20) */
  entity: string;
  entityId?: string;
  /** Non-sensitive diff/context only — passwords/tokens are stripped. */
  meta?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
};

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, required: true },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId },
    meta: { type: mongoose.Schema.Types.Mixed },
    ip: { type: String },
    userAgent: { type: String },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { strict: false, versionKey: false },
);

auditLogSchema.index({ entity: 1, entityId: 1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1 });

export const AuditLogModel =
  mongoose.models.AuditLog ?? mongoose.model("AuditLog", auditLogSchema, "auditLogs");

/** ip/userAgent captured from the actor's original request headers. */
export function requestMeta(headers: {
  "x-forwarded-for"?: string | string[];
  "x-real-ip"?: string | string[];
  "user-agent"?: string;
}): { ip?: string; userAgent?: string } {
  const forwarded = headers["x-forwarded-for"];
  const rawIp = (Array.isArray(forwarded) ? forwarded[0] : forwarded) ?? headers["x-real-ip"];
  const ip = (Array.isArray(rawIp) ? rawIp[0] : rawIp)?.split(",")[0]?.trim() || undefined;
  return { ip, userAgent: headers["user-agent"] };
}

const SECRET_KEY_PATTERN = /password|token|secret|hash/i;

/** Defense-in-depth: never write credential material into the audit trail. */
function sanitizeMeta(
  meta: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SECRET_KEY_PATTERN.test(key)) continue;
    clean[key] = value;
  }
  return clean;
}

export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await AuditLogModel.create({
      actorId: new mongoose.Types.ObjectId(input.actor.userId),
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ? new mongoose.Types.ObjectId(input.entityId) : undefined,
      meta: sanitizeMeta(input.meta),
      ip: input.ip,
      userAgent: input.userAgent,
    });
  } catch (err) {
    logger.error({ err, action: input.action, entity: input.entity }, "audit write failed");
  }
}
