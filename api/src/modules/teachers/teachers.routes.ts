import { Router } from "express";
import { authGuard } from "../../middleware/authGuard.js";
import { requireCapability } from "../../middleware/requireCapability.js";
import { validate } from "../../middleware/validate.js";
import {
  createTeacherSchema,
  listTeachersQuerySchema,
  teacherIdParamsSchema,
  updateTeacherSchema,
} from "./teachers.schemas.js";
import { createTeacher, listTeachers, updateTeacher } from "./teachers.controller.js";

/** /teachers (docs/06 §5): read = teachers:read, write = teachers:manage. */
export const teachersRouter: Router = Router();

teachersRouter.get(
  "/teachers",
  authGuard,
  requireCapability("teachers:read"),
  validate({ query: listTeachersQuerySchema }),
  listTeachers,
);
teachersRouter.post(
  "/teachers",
  authGuard,
  requireCapability("teachers:manage"),
  validate({ body: createTeacherSchema }),
  createTeacher,
);
teachersRouter.patch(
  "/teachers/:id",
  authGuard,
  requireCapability("teachers:manage"),
  validate({ params: teacherIdParamsSchema, body: updateTeacherSchema }),
  updateTeacher,
);
