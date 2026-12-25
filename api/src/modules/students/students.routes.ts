import { Router } from "express";
import { authGuard } from "../../middleware/authGuard.js";
import { requireAnyCapability, requireCapability } from "../../middleware/requireCapability.js";
import { validate } from "../../middleware/validate.js";
import {
  createStudentSchema,
  guardianLinkParamsSchema,
  linkGuardianSchema,
  listStudentsQuerySchema,
  studentIdParamsSchema,
  updateStudentSchema,
} from "./students.schemas.js";
import {
  archiveStudent,
  createStudent,
  exportStudents,
  getStudent,
  linkStudentGuardian,
  listStudentGuardians,
  listStudents,
  unlinkStudentGuardian,
  updateStudent,
} from "./students.controller.js";

/**
 * /students (docs/06 §4, docs/06 §9 row 1).
 * Route gates decide WHO may call; the service applies the per-role SCOPE
 * (admin all / teacher assigned / student self / parent linked / coordinator
 * minimal) — both layers are required (docs/10 §5).
 */
export const studentsRouter: Router = Router();

// Read scope: any role with a students read capability (service scopes rows).
studentsRouter.get(
  "/students",
  authGuard,
  requireAnyCapability(
    "students:read:all",
    "students:read:section",
    "students:read:self",
    "students:read:linked",
    "students:read:roster",
  ),
  validate({ query: listStudentsQuerySchema }),
  listStudents,
);

// CSV export must be registered BEFORE /students/:id (docs/06 §4).
studentsRouter.get(
  "/students/export",
  authGuard,
  requireCapability("students:manage"),
  validate({ query: listStudentsQuerySchema }),
  exportStudents,
);

studentsRouter.get(
  "/students/:id",
  authGuard,
  validate({ params: studentIdParamsSchema }),
  getStudent,
);
studentsRouter.post(
  "/students",
  authGuard,
  requireCapability("students:manage"),
  validate({ body: createStudentSchema }),
  createStudent,
);
studentsRouter.patch(
  "/students/:id",
  authGuard,
  requireCapability("students:manage"),
  validate({ params: studentIdParamsSchema, body: updateStudentSchema }),
  updateStudent,
);
studentsRouter.post(
  "/students/:id/archive",
  authGuard,
  requireCapability("students:manage"),
  validate({ params: studentIdParamsSchema }),
  archiveStudent,
);

// Guardian links: read = admin or linked parent (self-checked in service);
// write = admin only (FR-STU-05/06).
studentsRouter.get(
  "/students/:id/guardians",
  authGuard,
  requireAnyCapability("students:manage", "students:read:linked"),
  validate({ params: studentIdParamsSchema }),
  listStudentGuardians,
);
studentsRouter.post(
  "/students/:id/guardians",
  authGuard,
  requireCapability("students:manage"),
  validate({ params: studentIdParamsSchema, body: linkGuardianSchema }),
  linkStudentGuardian,
);
studentsRouter.delete(
  "/students/:id/guardians/:linkId",
  authGuard,
  requireCapability("students:manage"),
  validate({ params: guardianLinkParamsSchema }),
  unlinkStudentGuardian,
);
