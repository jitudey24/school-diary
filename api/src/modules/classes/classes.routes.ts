import { Router } from "express";
import { authGuard } from "../../middleware/authGuard.js";
import { requireCapability } from "../../middleware/requireCapability.js";
import { validate } from "../../middleware/validate.js";
import {
  assignmentIdParamsSchema,
  classIdParamsSchema,
  createAssignmentSchema,
  createClassSchema,
  createSectionSchema,
  rosterQuerySchema,
  sectionIdParamsSchema,
  updateClassSchema,
  updateSectionSchema,
} from "./classes.schemas.js";
import {
  createClass,
  createSection,
  createTeacherAssignment,
  deleteTeacherAssignment,
  getClasses,
  getSectionStudents,
  updateClass,
  updateSection,
} from "./classes.controller.js";

/**
 * /classes, /sections, /teacher-assignments (docs/06 §5).
 * Read = classes:read (all roles) · write = classes:manage (admin only) ·
 * roster = scoped in the service (docs/06 §9 row 1 columns for sections).
 */
export const classesRouter: Router = Router();

classesRouter.get("/classes", authGuard, requireCapability("classes:read"), getClasses);
classesRouter.post(
  "/classes",
  authGuard,
  requireCapability("classes:manage"),
  validate({ body: createClassSchema }),
  createClass,
);
classesRouter.patch(
  "/classes/:id",
  authGuard,
  requireCapability("classes:manage"),
  validate({ params: classIdParamsSchema, body: updateClassSchema }),
  updateClass,
);

classesRouter.post(
  "/sections",
  authGuard,
  requireCapability("classes:manage"),
  validate({ body: createSectionSchema }),
  createSection,
);
classesRouter.patch(
  "/sections/:id",
  authGuard,
  requireCapability("classes:manage"),
  validate({ params: sectionIdParamsSchema, body: updateSectionSchema }),
  updateSection,
);

// Roster: scoped per role inside the service (admin/teacher/student/parent/coordinator).
classesRouter.get(
  "/sections/:id/students",
  authGuard,
  validate({ params: sectionIdParamsSchema, query: rosterQuerySchema }),
  getSectionStudents,
);

classesRouter.post(
  "/teacher-assignments",
  authGuard,
  requireCapability("classes:manage"),
  validate({ body: createAssignmentSchema }),
  createTeacherAssignment,
);
classesRouter.delete(
  "/teacher-assignments/:id",
  authGuard,
  requireCapability("classes:manage"),
  validate({ params: assignmentIdParamsSchema }),
  deleteTeacherAssignment,
);
