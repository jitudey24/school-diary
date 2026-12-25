import type { RequestHandler } from "express";
import { apiHandler } from "../../lib/apiHandler.js";
import { studentsService } from "./students.service.js";
import type {
  CreateStudentInput,
  LinkGuardianInput,
  ListStudentsQuery,
  UpdateStudentInput,
} from "./students.schemas.js";

const actor = (req: Parameters<RequestHandler>[0]) => {
  const user = req.user;
  if (!user) throw new Error("authGuard did not run before students controller");
  return user;
};

export const listStudents: RequestHandler = apiHandler(async (req, res) => {
  const result = await studentsService.list(actor(req), req.query as unknown as ListStudentsQuery);
  res.json({ data: result.data, meta: result.meta });
});

export const getStudent: RequestHandler = apiHandler(async (req, res) => {
  const data = await studentsService.getById(actor(req), req.params.id as string);
  res.json({ data });
});

export const createStudent: RequestHandler = apiHandler(async (req, res) => {
  const data = await studentsService.create(actor(req), req.body as CreateStudentInput);
  res.status(201).json({ data });
});

export const updateStudent: RequestHandler = apiHandler(async (req, res) => {
  const data = await studentsService.update(
    actor(req),
    req.params.id as string,
    req.body as UpdateStudentInput,
  );
  res.json({ data });
});

export const archiveStudent: RequestHandler = apiHandler(async (req, res) => {
  const data = await studentsService.archive(actor(req), req.params.id as string);
  res.json({ data });
});

export const listStudentGuardians: RequestHandler = apiHandler(async (req, res) => {
  const result = await studentsService.listGuardians(actor(req), req.params.id as string);
  res.json({ data: result.data });
});

export const linkStudentGuardian: RequestHandler = apiHandler(async (req, res) => {
  const result = await studentsService.linkGuardian(
    actor(req),
    req.params.id as string,
    req.body as LinkGuardianInput,
  );
  res.status(201).json({ data: result.data });
});

export const unlinkStudentGuardian: RequestHandler = apiHandler(async (req, res) => {
  const result = await studentsService.unlinkGuardian(
    actor(req),
    req.params.id as string,
    req.params.linkId as string,
  );
  res.json({ data: result.data });
});

export const exportStudents: RequestHandler = apiHandler(async (req, res) => {
  const csv = await studentsService.exportCsv(
    actor(req),
    req.query as unknown as ListStudentsQuery,
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="students.csv"');
  res.send(csv);
});
