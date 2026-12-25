import mongoose from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { getAuth, mapBetterAuthError } from "../auth/better-auth.js";
import { conflict, notFound } from "../../lib/errors.js";
import { recordAudit, requestMeta } from "../../lib/audit.js";
import { findUserByEmail } from "../../lib/directory.js";
import { listMeta } from "../../lib/pagination.js";
import type { ActorContext } from "../../types/actor.js";
import { classesService } from "../classes/classes.service.js";
import { teachersRepository, type TeacherDoc } from "./teachers.repository.js";
import type {
  CreateTeacherInput,
  ListTeachersQuery,
  UpdateTeacherInput,
} from "./teachers.schemas.js";

const oid = (id: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(id);

export type TeacherDTO = {
  id: string;
  userId: string | null;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  subjects: string[];
  status: string;
  joiningDate: string | null;
};

const toTeacherDTO = (doc: TeacherDoc): TeacherDTO => ({
  id: String(doc._id),
  userId: doc.userId ? String(doc.userId) : null,
  employeeId: doc.employeeId,
  firstName: doc.firstName,
  lastName: doc.lastName,
  email: doc.email,
  phone: doc.phone ?? null,
  subjects: doc.subjects ?? [],
  status: doc.status,
  joiningDate: doc.joiningDate ? doc.joiningDate.toISOString().slice(0, 10) : null,
});

export const teachersService = {
  async list(actor: ActorContext, query: ListTeachersQuery) {
    const { rows, total } = await teachersRepository.findPaged(query);
    return { data: rows.map(toTeacherDTO), meta: listMeta(query, total) };
  },

  /**
   * POST /teachers (docs/06 §5) — provisions the linked login user
   * (role=teacher, Better Auth hashes the password) then the teacher record.
   * On a teacher-record failure the freshly created user is rolled back
   * best-effort so no orphan accounts remain.
   */
  async create(actor: ActorContext, input: CreateTeacherInput): Promise<TeacherDTO> {
    if (await teachersRepository.findByEmployeeId(input.employeeId)) {
      throw conflict("Employee ID already exists");
    }
    if (await findUserByEmail(input.email)) throw conflict("Email already exists");

    let userId = "";
    try {
      const created = await (
        await getAuth()
      ).api.createUser({
        headers: fromNodeHeaders(actor.headers),
        body: {
          name: `${input.firstName} ${input.lastName}`,
          email: input.email.toLowerCase(),
          password: input.password,
          role: "teacher",
        },
      });
      userId = created.user.id;
    } catch (err) {
      mapBetterAuthError(err);
    }

    let teacherId: string;
    try {
      teacherId = await teachersRepository.insert({
        userId: userId ? oid(userId) : undefined,
        employeeId: input.employeeId,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email.toLowerCase(),
        phone: input.phone,
        subjects: input.subjects,
        status: "active",
        joiningDate: input.joiningDate ? new Date(`${input.joiningDate}T00:00:00.000Z`) : undefined,
      });
    } catch (err) {
      // Roll back the linked user (best-effort) before surfacing the error.
      if (userId) {
        try {
          await (
            await getAuth()
          ).api.removeUser({ headers: fromNodeHeaders(actor.headers), body: { userId } });
        } catch {
          /* rollback best-effort — the error below is the one that matters */
        }
      }
      throw err;
    }

    await recordAudit({
      actor,
      action: "teacher.create",
      entity: "teachers",
      entityId: teacherId,
      meta: { employeeId: input.employeeId, email: input.email.toLowerCase() },
      ...requestMeta(actor.headers),
    });

    const doc = await teachersRepository.findById(teacherId);
    if (!doc) throw notFound("Teacher not found");
    return toTeacherDTO(doc);
  },

  async update(actor: ActorContext, id: string, input: UpdateTeacherInput): Promise<TeacherDTO> {
    const current = await teachersRepository.findById(id);
    if (!current) throw notFound("Teacher not found");

    if (input.employeeId && input.employeeId !== current.employeeId) {
      const existing = await teachersRepository.findByEmployeeId(input.employeeId, id);
      if (existing) throw conflict("Employee ID already exists");
    }

    const setFields: Record<string, unknown> = {};
    if (input.firstName !== undefined) setFields.firstName = input.firstName;
    if (input.lastName !== undefined) setFields.lastName = input.lastName;
    if (input.employeeId !== undefined) setFields.employeeId = input.employeeId;
    if (input.phone !== undefined) setFields.phone = input.phone;
    if (input.subjects !== undefined) setFields.subjects = input.subjects;
    if (input.joiningDate !== undefined) {
      setFields.joiningDate = new Date(`${input.joiningDate}T00:00:00.000Z`);
    }
    if (input.status !== undefined) setFields.status = input.status;

    // Email is denormalized on the teacher record AND lives on the user doc.
    if (input.email !== undefined && input.email.toLowerCase() !== current.email) {
      const lower = input.email.toLowerCase();
      const existingUser = await findUserByEmail(lower);
      if (existingUser && existingUser.id !== (current.userId ? String(current.userId) : "")) {
        throw conflict("Email already exists");
      }
      setFields.email = lower;
      if (current.userId) {
        try {
          await mongoose.connection.db
            ?.collection("users")
            .updateOne(
              { _id: new mongoose.Types.ObjectId(String(current.userId)) },
              { $set: { email: lower } },
            );
        } catch (err) {
          const code = (err as { code?: number }).code;
          if (code === 11000) throw conflict("Email already exists");
          throw err;
        }
      }
    }

    if (Object.keys(setFields).length > 0) {
      await teachersRepository.update(id, setFields);
    }

    // Offboard: inactive teacher loses every assignment (docs/05 §4.4).
    if (input.status === "inactive" && current.status !== "inactive") {
      await classesService.offboardTeacher(actor, id);
    }

    if (Object.keys(setFields).length > 0) {
      await recordAudit({
        actor,
        action: "teacher.update",
        entity: "teachers",
        entityId: id,
        meta: { fields: Object.keys(setFields) },
        ...requestMeta(actor.headers),
      });
    }

    const doc = await teachersRepository.findById(id);
    if (!doc) throw notFound("Teacher not found");
    return toTeacherDTO(doc);
  },
};
