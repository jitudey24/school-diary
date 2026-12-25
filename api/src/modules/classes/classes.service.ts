import mongoose from "mongoose";
import { conflict, forbidden, notFound, validationFailed } from "../../lib/errors.js";
import { recordAudit, requestMeta } from "../../lib/audit.js";
import {
  countActiveStudentsBySection,
  getTeachersBasic,
  isSectionActive,
  isTeacherActive,
} from "../../lib/directory.js";
import { escapeRegex } from "../../lib/pagination.js";
import { resolveAssignedSectionIds, resolveLinkedStudentIds } from "../../lib/scope.js";
import type { ActorContext } from "../../types/actor.js";
import {
  assignmentsRepository,
  classesRepository,
  sectionsRepository,
  type SectionDoc,
} from "./classes.repository.js";
import type {
  CreateAssignmentInput,
  CreateClassInput,
  CreateSectionInput,
  RosterQuery,
  UpdateClassInput,
  UpdateSectionInput,
} from "./classes.schemas.js";

const oid = (id: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(id);

const db = (): mongoose.mongo.Db => {
  const connection = mongoose.connection.db;
  if (!connection) throw new Error("MongoDB is not connected yet — check /health");
  return connection;
};

export type ClassTreeDTO = {
  id: string;
  name: string;
  academicYear: string;
  order: number;
  status: string;
  sections: Array<{
    id: string;
    name: string;
    academicYear: string | null;
    status: string;
    classTeacherId: string | null;
    classTeacher: { firstName: string; lastName: string } | null;
    studentCount: number;
  }>;
};

export type RosterRowDTO = {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  status: string;
};

export const classesService = {
  /** GET /classes — tree: classes → sections → active student counts (all roles: classes:read). */
  async getTree(): Promise<ClassTreeDTO[]> {
    const classes = await classesRepository.findAll();
    const sections = await sectionsRepository.findByClassIds(classes.map((c) => String(c._id)));
    const counts = await countActiveStudentsBySection(sections.map((s) => String(s._id)));
    const teacherLabels = await getTeachersBasic(
      sections.map((s) => (s.classTeacherId ? String(s.classTeacherId) : "")).filter(Boolean),
    );

    return classes.map((cls) => ({
      id: String(cls._id),
      name: cls.name,
      academicYear: cls.academicYear,
      order: cls.order ?? 0,
      status: cls.status,
      sections: sections
        .filter((section) => String(section.classId) === String(cls._id))
        .map((section) => {
          const teacherId = section.classTeacherId ? String(section.classTeacherId) : null;
          const teacher = teacherId ? (teacherLabels.get(teacherId) ?? null) : null;
          return {
            id: String(section._id),
            name: section.name,
            academicYear: section.academicYear ?? null,
            status: section.status,
            classTeacherId: teacherId,
            classTeacher: teacher
              ? { firstName: teacher.firstName, lastName: teacher.lastName }
              : null,
            studentCount: counts.get(String(section._id)) ?? 0,
          };
        }),
    }));
  },

  async createClass(actor: ActorContext, input: CreateClassInput) {
    if (await classesRepository.findByNameYear(input.name, input.academicYear)) {
      throw conflict("Class already exists for this academic year");
    }
    const id = await classesRepository.insert({
      name: input.name,
      academicYear: input.academicYear,
      order: input.order ?? 0,
      status: "active",
    });
    await recordAudit({
      actor,
      action: "class.create",
      entity: "classes",
      entityId: id,
      meta: { name: input.name, academicYear: input.academicYear },
      ...requestMeta(actor.headers),
    });
    return { data: { id, name: input.name, academicYear: input.academicYear, status: "active" } };
  },

  async updateClass(actor: ActorContext, id: string, input: UpdateClassInput) {
    const current = await classesRepository.findById(id);
    if (!current) throw notFound("Class not found");

    const name = input.name ?? current.name;
    const academicYear = input.academicYear ?? current.academicYear;
    if (name !== current.name || academicYear !== current.academicYear) {
      const dup = await classesRepository.findByNameYear(name, academicYear, id);
      if (dup) throw conflict("Class already exists for this academic year");
    }

    const setFields: Record<string, unknown> = {};
    if (input.name !== undefined) setFields.name = input.name;
    if (input.academicYear !== undefined) setFields.academicYear = input.academicYear;
    if (input.order !== undefined) setFields.order = input.order;
    if (Object.keys(setFields).length > 0) {
      await classesRepository.update(id, setFields);
      await recordAudit({
        actor,
        action: "class.update",
        entity: "classes",
        entityId: id,
        meta: { fields: Object.keys(setFields) },
        ...requestMeta(actor.headers),
      });
    }
    return { data: { id, name, academicYear } };
  },

  async createSection(actor: ActorContext, input: CreateSectionInput) {
    const parentClass = await classesRepository.findById(input.classId);
    if (!parentClass) throw notFound("Class not found");
    if (input.classTeacherId && !(await isTeacherActive(input.classTeacherId))) {
      throw validationFailed("classTeacherId: teacher not found or inactive");
    }
    const academicYear = input.academicYear ?? parentClass.academicYear;
    if (await sectionsRepository.findByNameYear(input.classId, input.name, academicYear)) {
      throw conflict("Section already exists for this class and academic year");
    }

    const id = await sectionsRepository.insert({
      classId: oid(input.classId),
      name: input.name,
      academicYear,
      classTeacherId: input.classTeacherId ? oid(input.classTeacherId) : undefined,
      status: "active",
    });
    await recordAudit({
      actor,
      action: "section.create",
      entity: "sections",
      entityId: id,
      meta: { classId: input.classId, name: input.name },
      ...requestMeta(actor.headers),
    });
    return {
      data: { id, classId: input.classId, name: input.name, academicYear, status: "active" },
    };
  },

  async updateSection(actor: ActorContext, id: string, input: UpdateSectionInput) {
    const current = await sectionsRepository.findById(id);
    if (!current) throw notFound("Section not found");

    if (input.classTeacherId !== undefined && input.classTeacherId !== null) {
      if (!(await isTeacherActive(input.classTeacherId))) {
        throw validationFailed("classTeacherId: teacher not found or inactive");
      }
    }

    const classId = String(current.classId);
    const name = input.name ?? current.name;
    const academicYear = input.academicYear ?? current.academicYear ?? "";
    if (academicYear && (name !== current.name || academicYear !== (current.academicYear ?? ""))) {
      const dup = await sectionsRepository.findByNameYear(classId, name, academicYear, id);
      if (dup) throw conflict("Section already exists for this class and academic year");
    }

    const setFields: Record<string, unknown> = {};
    if (input.name !== undefined) setFields.name = input.name;
    if (input.academicYear !== undefined) setFields.academicYear = input.academicYear;
    if (input.status !== undefined) setFields.status = input.status;
    if (input.classTeacherId !== undefined) {
      setFields.classTeacherId = input.classTeacherId ? oid(input.classTeacherId) : null;
    }
    if (Object.keys(setFields).length > 0) {
      await sectionsRepository.update(id, setFields);
      await recordAudit({
        actor,
        action: "section.update",
        entity: "sections",
        entityId: id,
        meta: { fields: Object.keys(setFields) },
        ...requestMeta(actor.headers),
      });
    }
    return { data: { id, classId, name, academicYear } };
  },

  /**
   * GET /sections/:id/students — roster (docs/06 §5, §9):
   * admin all · teacher assigned sections · student own section ·
   * parent linked children only · coordinator minimal.
   */
  async getRoster(
    actor: ActorContext,
    sectionId: string,
    query: RosterQuery,
  ): Promise<RosterRowDTO[]> {
    const section = await sectionsRepository.findById(sectionId);
    if (!section) throw notFound("Section not found");

    let scopedStudentIds: string[] | null = null;
    switch (actor.role) {
      case "admin":
        break;
      case "coordinator":
        break; // minimal roster read for enrollment (docs/03 §1)
      case "teacher": {
        const assigned = actor.teacherId ? await resolveAssignedSectionIds(actor.teacherId) : [];
        if (!assigned.includes(sectionId)) throw forbidden();
        break;
      }
      case "student":
        if (!actor.sectionId || actor.sectionId !== sectionId) throw forbidden();
        break;
      case "parent":
        // G-4: only linked children — never the whole section.
        scopedStudentIds = await resolveLinkedStudentIds(actor.userId);
        break;
    }

    const match: Record<string, unknown> = {
      currentSectionId: oid(sectionId),
      status: "active",
    };
    if (scopedStudentIds) match._id = { $in: scopedStudentIds.map(oid) };
    if (query.q) {
      const pattern = new RegExp(escapeRegex(query.q), "i");
      match.$or = [{ firstName: pattern }, { lastName: pattern }, { admissionNo: pattern }];
    }

    const rows = await db()
      .collection<{
        _id: mongoose.Types.ObjectId;
        admissionNo: string;
        firstName: string;
        lastName: string;
        status: string;
      }>("students")
      .find(match, { projection: { admissionNo: 1, firstName: 1, lastName: 1, status: 1 } })
      .sort({ firstName: 1, lastName: 1 })
      .toArray();

    return rows.map((row) => ({
      id: String(row._id),
      admissionNo: row.admissionNo,
      firstName: row.firstName,
      lastName: row.lastName,
      status: row.status,
    }));
  },

  // ── Teacher assignments (FR-CLS-03) ──────────────────────────────────────

  async createAssignment(actor: ActorContext, input: CreateAssignmentInput) {
    if (!(await isTeacherActive(input.teacherId))) {
      throw validationFailed("teacherId: teacher not found or inactive");
    }
    if (!(await isSectionActive(input.sectionId))) {
      throw validationFailed("sectionId: section not found or inactive");
    }

    const existing = await assignmentsRepository.findByTuple(
      input.teacherId,
      input.sectionId,
      input.subject,
      input.academicYear,
    );
    if (existing && existing.active) throw conflict("Assignment already exists");

    let id: string;
    if (existing) {
      // Same tuple removed earlier → reactivate (keeps the unique index intact).
      id = String(existing._id);
      await assignmentsRepository.update(id, { active: true, role: input.role });
    } else {
      id = await assignmentsRepository.insert({
        teacherId: oid(input.teacherId),
        sectionId: oid(input.sectionId),
        subject: input.subject,
        role: input.role,
        academicYear: input.academicYear,
        active: true,
      });
    }

    await recordAudit({
      actor,
      action: "assignment.create",
      entity: "teacherAssignments",
      entityId: id,
      meta: {
        teacherId: input.teacherId,
        sectionId: input.sectionId,
        subject: input.subject,
        role: input.role,
      },
      ...requestMeta(actor.headers),
    });
    return { data: { id } };
  },

  /** Soft-removes the assignment: active=false → scope resolvers drop it immediately. */
  async deleteAssignment(actor: ActorContext, id: string) {
    const existing = await assignmentsRepository.findById(id);
    if (!existing) throw notFound("Assignment not found");
    if (existing.active) {
      await assignmentsRepository.update(id, { active: false });
      await recordAudit({
        actor,
        action: "assignment.delete",
        entity: "teacherAssignments",
        entityId: id,
        meta: { teacherId: String(existing.teacherId), sectionId: String(existing.sectionId) },
        ...requestMeta(actor.headers),
      });
    }
    return { data: { id, active: false } };
  },

  /**
   * Cross-module entry point (docs/08 §1.1 — access through the service):
   * teachers.service calls this on offboard so every assignment of the
   * teacher is dropped from scope resolvers immediately (docs/05 §4.4).
   */
  async offboardTeacher(actor: ActorContext, teacherId: string): Promise<number> {
    const count = await assignmentsRepository.deactivateByTeacher(teacherId);
    if (count > 0) {
      await recordAudit({
        actor,
        action: "assignment.delete",
        entity: "teacherAssignments",
        meta: { teacherId, reason: "teacher offboard", count },
        ...requestMeta(actor.headers),
      });
    }
    return count;
  },
};

export type { SectionDoc };
