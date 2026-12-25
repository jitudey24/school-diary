import { Router } from "express";
import { usersRouter } from "../modules/users/users.routes.js";
import { studentsRouter } from "../modules/students/students.routes.js";
import { classesRouter } from "../modules/classes/classes.routes.js";
import { teachersRouter } from "../modules/teachers/teachers.routes.js";

/**
 * /api/v1 — Phase 1A modules (docs/06 §2–5).
 * Each module owns its router; mount order here is the URL surface.
 * Unauthenticated requests to any /api/v1 route are rejected by authGuard
 * inside each module (401 before any data access).
 */
export const apiRouter: Router = Router();

apiRouter.use(usersRouter);
apiRouter.use(studentsRouter);
apiRouter.use(classesRouter);
apiRouter.use(teachersRouter);
