import type { RequestHandler } from "express";
import { apiHandler } from "../../lib/apiHandler.js";
import { classesService } from "./classes.service.js";
import type {
  CreateAssignmentInput,
  CreateClassInput,
  CreateSectionInput,
  RosterQuery,
  UpdateClassInput,
  UpdateSectionInput,
} from "./classes.schemas.js";

const actor = (req: Parameters<RequestHandler>[0]) => {
  const user = req.user;
  if (!user) throw new Error("authGuard did not run before classes controller");
  return user;
};

export const getClasses: RequestHandler = apiHandler(async (_req, res) => {
  const data = await classesService.getTree();
  res.json({ data });
});

export const createClass: RequestHandler = apiHandler(async (req, res) => {
  const result = await classesService.createClass(actor(req), req.body as CreateClassInput);
  res.status(201).json({ data: result.data });
});

export const updateClass: RequestHandler = apiHandler(async (req, res) => {
  const result = await classesService.updateClass(
    actor(req),
    req.params.id as string,
    req.body as UpdateClassInput,
  );
  res.json({ data: result.data });
});

export const createSection: RequestHandler = apiHandler(async (req, res) => {
  const result = await classesService.createSection(actor(req), req.body as CreateSectionInput);
  res.status(201).json({ data: result.data });
});

export const updateSection: RequestHandler = apiHandler(async (req, res) => {
  const result = await classesService.updateSection(
    actor(req),
    req.params.id as string,
    req.body as UpdateSectionInput,
  );
  res.json({ data: result.data });
});

export const getSectionStudents: RequestHandler = apiHandler(async (req, res) => {
  const data = await classesService.getRoster(
    actor(req),
    req.params.id as string,
    req.query as unknown as RosterQuery,
  );
  res.json({ data });
});

export const createTeacherAssignment: RequestHandler = apiHandler(async (req, res) => {
  const result = await classesService.createAssignment(
    actor(req),
    req.body as CreateAssignmentInput,
  );
  res.status(201).json({ data: result.data });
});

export const deleteTeacherAssignment: RequestHandler = apiHandler(async (req, res) => {
  const result = await classesService.deleteAssignment(actor(req), req.params.id as string);
  res.json({ data: result.data });
});
