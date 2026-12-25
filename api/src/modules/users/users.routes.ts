import { Router } from "express";
import { authGuard } from "../../middleware/authGuard.js";
import { requireCapability } from "../../middleware/requireCapability.js";
import { validate } from "../../middleware/validate.js";
import { idParamsSchema } from "../../lib/validators.js";
import {
  changePasswordSchema,
  createUserSchema,
  listAuditQuerySchema,
  listUsersQuerySchema,
  updateMeSchema,
  updateUserSchema,
} from "./users.schemas.js";
import {
  activateUser,
  changePassword,
  createUser,
  deactivateUser,
  getMe,
  getUser,
  listAuditLogs,
  listMySessions,
  listUsers,
  revokeMySession,
  updateMe,
  updateUser,
} from "./users.controller.js";

/**
 * /users + /me + /audit-logs (docs/06 §3/§5.1, docs/03 §2.2).
 * Chain: authGuard → requireCapability → validate → controller.
 */
export const usersRouter: Router = Router();

// Self-service (any authenticated role)
usersRouter.get("/me", authGuard, getMe);
usersRouter.patch("/me", authGuard, validate({ body: updateMeSchema }), updateMe);
usersRouter.post(
  "/me/password",
  authGuard,
  validate({ body: changePasswordSchema }),
  changePassword,
);
usersRouter.get("/me/sessions", authGuard, listMySessions);
usersRouter.delete(
  "/me/sessions/:id",
  authGuard,
  validate({ params: idParamsSchema }),
  revokeMySession,
);

// Admin user management (users:manage)
usersRouter.get(
  "/users",
  authGuard,
  requireCapability("users:manage"),
  validate({ query: listUsersQuerySchema }),
  listUsers,
);
usersRouter.get(
  "/users/:id",
  authGuard,
  requireCapability("users:manage"),
  validate({ params: idParamsSchema }),
  getUser,
);
usersRouter.post(
  "/users",
  authGuard,
  requireCapability("users:manage"),
  validate({ body: createUserSchema }),
  createUser,
);
usersRouter.patch(
  "/users/:id",
  authGuard,
  requireCapability("users:manage"),
  validate({ params: idParamsSchema, body: updateUserSchema }),
  updateUser,
);
usersRouter.delete(
  "/users/:id",
  authGuard,
  requireCapability("users:manage"),
  validate({ params: idParamsSchema }),
  deactivateUser,
);
usersRouter.post(
  "/users/:id/activate",
  authGuard,
  requireCapability("users:manage"),
  validate({ params: idParamsSchema }),
  activateUser,
);

// Audit trail (audit:read → admin)
usersRouter.get(
  "/audit-logs",
  authGuard,
  requireCapability("audit:read"),
  validate({ query: listAuditQuerySchema }),
  listAuditLogs,
);
