import type { RequestHandler } from "express";
import { apiHandler } from "../../lib/apiHandler.js";
import { teachersService } from "./teachers.service.js";
import type {
  CreateTeacherInput,
  ListTeachersQuery,
  UpdateTeacherInput,
} from "./teachers.schemas.js";

const actor = (req: Parameters<RequestHandler>[0]) => {
  const user = req.user;
  if (!user) throw new Error("authGuard did not run before teachers controller");
  return user;
};

export const listTeachers: RequestHandler = apiHandler(async (req, res) => {
  const result = await teachersService.list(actor(req), req.query as unknown as ListTeachersQuery);
  res.json({ data: result.data, meta: result.meta });
});

export const createTeacher: RequestHandler = apiHandler(async (req, res) => {
  const data = await teachersService.create(actor(req), req.body as CreateTeacherInput);
  res.status(201).json({ data });
});

export const updateTeacher: RequestHandler = apiHandler(async (req, res) => {
  const data = await teachersService.update(
    actor(req),
    req.params.id as string,
    req.body as UpdateTeacherInput,
  );
  res.json({ data });
});
