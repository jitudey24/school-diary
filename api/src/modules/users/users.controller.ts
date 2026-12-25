import type { RequestHandler } from "express";
import { apiHandler } from "../../lib/apiHandler.js";
import { usersService } from "./users.service.js";
import type {
  CreateUserInput,
  ListAuditQuery,
  ListUsersQuery,
  UpdateUserInput,
} from "./users.schemas.js";

const actor = (req: Parameters<RequestHandler>[0]) => {
  const user = req.user;
  if (!user) throw new Error("authGuard did not run before users controller");
  return user;
};

export const listUsers: RequestHandler = apiHandler(async (req, res) => {
  const result = await usersService.list(actor(req), req.query as unknown as ListUsersQuery);
  res.json({ data: result.data, meta: result.meta });
});

export const getUser: RequestHandler = apiHandler(async (req, res) => {
  const data = await usersService.getById(actor(req), req.params.id as string);
  res.json({ data });
});

export const createUser: RequestHandler = apiHandler(async (req, res) => {
  const data = await usersService.create(actor(req), req.body as CreateUserInput);
  res.status(201).json({ data });
});

export const updateUser: RequestHandler = apiHandler(async (req, res) => {
  const data = await usersService.update(
    actor(req),
    req.params.id as string,
    req.body as UpdateUserInput,
  );
  res.json({ data });
});

export const deactivateUser: RequestHandler = apiHandler(async (req, res) => {
  const data = await usersService.deactivate(actor(req), req.params.id as string);
  res.json({ data });
});

export const activateUser: RequestHandler = apiHandler(async (req, res) => {
  const data = await usersService.activate(actor(req), req.params.id as string);
  res.json({ data });
});

// ── Self-service ────────────────────────────────────────────────────────────

export const getMe: RequestHandler = apiHandler(async (req, res) => {
  const data = await usersService.getMe(actor(req));
  res.json({ data });
});

export const updateMe: RequestHandler = apiHandler(async (req, res) => {
  const body = req.body as { name?: string; email?: string };
  const data = await usersService.updateMe(actor(req), body);
  res.json({ data });
});

export const changePassword: RequestHandler = apiHandler(async (req, res) => {
  const body = req.body as { currentPassword: string; newPassword: string };
  await usersService.changePassword(actor(req), body);
  res.json({ data: { ok: true } });
});

export const listMySessions: RequestHandler = apiHandler(async (req, res) => {
  const result = await usersService.listSessions(actor(req));
  res.json({ data: result.data });
});

export const revokeMySession: RequestHandler = apiHandler(async (req, res) => {
  await usersService.revokeSession(actor(req), req.params.id as string);
  res.json({ data: { ok: true } });
});

// ── Audit ───────────────────────────────────────────────────────────────────

export const listAuditLogs: RequestHandler = apiHandler(async (req, res) => {
  const result = await usersService.listAudit(actor(req), req.query as unknown as ListAuditQuery);
  res.json({ data: result.data, meta: result.meta });
});
