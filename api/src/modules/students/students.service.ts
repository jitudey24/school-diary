import mongoose from "mongoose";
import { conflict, forbidden, notFound, validationFailed } from "../../lib/errors.js";
import { recordAudit, requestMeta } from "../../lib/audit.js";
import { getSectionLabels, getUserBasic, isSectionActive } from "../../lib/directory.js";
import { listMeta } from "../../lib/pagination.js";
import {
  assertLinkedStudent,
  assertSelfStudent,
  resolveAssignedSectionIds,
  resolveLinkedStudentIds,
} from "../../lib/scope.js";
import type { ActorContext } from "../../types/actor.js";
import {
  guardianLinksRepository,
  studentsRepository,
  type StudentDoc,
} from "./students.repository.js";
import type {
  CreateStudentInput,
  LinkGuardianInput,
  ListStudentsQuery,
  UpdateStudentInput,
} from "./students.schemas.js";

const oid = (id: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(id);

/** Full student DTO (docs/06 §4) — never raw Mongo docs. */
export type StudentDTO = {
  id: string;
  userId: string | null;
  admissionNo: string;
  firstName: string;
  lastName: string;
  dob: string | null;
  gender: string | null;
  currentSectionId: string;
  section: { name: string; className: string } | null;
  academicYear: string | null;
  photoUrl: string | null;
  phone: string | null;
  address: string | null;
  status: string;
};

/** Coordinator roster row (docs/06 §4 "minimal"). */
export type MinimalStudentDTO = {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  currentSectionId: string;
  status: string;
};

const toStudentDTO = async (doc: StudentDoc): Promise<StudentDTO> => {
  const sectionId = String(doc.currentSectionId);
  const labels = await getSectionLabels([sectionId]);
  const label = labels.get(sectionId);
  return {
    id: String(doc._id),
    userId: doc.userId ? String(doc.userId) : null,
    admissionNo: doc.admissionNo,
    firstName: doc.firstName,
    lastName: doc.lastName,
    dob: doc.dob ? doc.dob.toISOString().slice(0, 10) : null,
    gender: doc.gender ?? null,
    currentSectionId: sectionId,
    section: label ? { name: label.name, className: label.className } : null,
    academicYear: doc.academicYear ?? null,
    photoUrl: doc.photoUrl ?? null,
    phone: doc.phone ?? null,
    address: doc.address ?? null,
    status: doc.status,
  };
};

const toMinimalDTO = (doc: StudentDoc): MinimalStudentDTO => ({
  id: String(doc._id),
  admissionNo: doc.admissionNo,
  firstName: doc.firstName,
  lastName: doc.lastName,
  currentSectionId: String(doc.currentSectionId),
  status: doc.status,
});

const asDate = (dateOnly: string): Date => new Date(`${dateOnly}T00:00:00.000Z`);

/**
 * Resolve the caller's read scope for /students (docs/06 §9 row 1).
 * Returns `null` for unrestricted (admin/coordinator), an explicit section
 * scope for teachers, or a student-id scope for student/parent.
 */
async function resolveListScope(actor: ActorContext): Promise<{
  studentIds: string[] | null;
  sectionIds: string[] | null;
  minimal: boolean;
}> {
  switch (actor.role) {
    case "admin":
      return { studentIds: null, sectionIds: null, minimal: false };
    case "coordinator":
      return { studentIds: null, sectionIds: null, minimal: true };
    case "teacher":
      // No resolved teacher record → no sections → no rows (deny by default).
      return {
        studentIds: null,
        sectionIds: actor.teacherId ? await resolveAssignedSectionIds(actor.teacherId) : [],
        minimal: false,
      };
    case "student":
      return {
        studentIds: actor.studentId ? [actor.studentId] : [],
        sectionIds: null,
        minimal: false,
      };
    case "parent":
      return {
        studentIds: await resolveLinkedStudentIds(actor.userId),
        sectionIds: null,
        minimal: false,
      };
  }
}

export const studentsService = {
  async list(actor: ActorContext, query: ListStudentsQuery) {
    const scope = await resolveListScope(actor);

    // Optional section filter must INTERSECT the scope, never replace it.
    let sectionIds = scope.sectionIds;
    if (query.sectionId) {
      if (sectionIds && !sectionIds.includes(query.sectionId)) {
        sectionIds = []; // requested section outside scope → empty page (no leak)
      } else {
        sectionIds = [query.sectionId];
      }
    }

    const { rows, total } = await studentsRepository.findPaged({
      ...query,
      scopedStudentIds: scope.studentIds,
      scopedSectionIds: sectionIds,
      minimal: scope.minimal,
    });

    if (scope.minimal) {
      return { data: rows.map(toMinimalDTO), meta: listMeta(query, total) };
    }
    const data = await Promise.all(rows.map(toStudentDTO));
    return { data, meta: listMeta(query, total) };
  },

  async getById(actor: ActorContext, id: string): Promise<StudentDTO | MinimalStudentDTO> {
    const student = await studentsRepository.findById(id);
    if (!student) {
      // Scoped roles must not learn whether an arbitrary ID exists (G-9).
      if (actor.role === "parent" || (actor.role === "student" && actor.studentId !== id)) {
        throw forbidden();
      }
      throw notFound("Student not found");
    }

    switch (actor.role) {
      case "admin":
        break;
      case "coordinator":
        return toMinimalDTO(student);
      case "teacher": {
        const sections = actor.teacherId ? await resolveAssignedSectionIds(actor.teacherId) : [];
        if (!sections.includes(String(student.currentSectionId))) throw forbidden();
        break;
      }
      case "student":
        assertSelfStudent(id, actor.studentId);
        break;
      case "parent": {
        const linked = await resolveLinkedStudentIds(actor.userId);
        assertLinkedStudent(id, linked);
        break;
      }
    }
    return toStudentDTO(student);
  },

  async create(actor: ActorContext, input: CreateStudentInput): Promise<StudentDTO> {
    if (!(await isSectionActive(input.currentSectionId))) {
      throw validationFailed("currentSectionId: section not found or inactive");
    }
    if (await studentsRepository.findByAdmissionNo(input.admissionNo)) {
      throw conflict("Admission number already exists");
    }
    if (input.userId) {
      const user = await getUserBasic(input.userId);
      if (!user) throw validationFailed("userId: user not found");
      if (user.role !== "student")
        throw validationFailed("userId: user must have the student role");
      if (user.banned) throw validationFailed("userId: user account is deactivated");
    }

    const id = await studentsRepository.insert({
      userId: input.userId ? oid(input.userId) : undefined,
      admissionNo: input.admissionNo,
      firstName: input.firstName,
      lastName: input.lastName,
      dob: input.dob ? asDate(input.dob) : undefined,
      gender: input.gender,
      currentSectionId: oid(input.currentSectionId),
      academicYear: input.academicYear,
      photoUrl: input.photoUrl,
      phone: input.phone,
      address: input.address,
      status: "active",
    });

    await recordAudit({
      actor,
      action: "student.create",
      entity: "students",
      entityId: id,
      meta: { admissionNo: input.admissionNo, currentSectionId: input.currentSectionId },
      ...requestMeta(actor.headers),
    });

    const doc = await studentsRepository.findById(id);
    if (!doc) throw notFound("Student not found");
    return toStudentDTO(doc);
  },

  async update(actor: ActorContext, id: string, input: UpdateStudentInput): Promise<StudentDTO> {
    const current = await studentsRepository.findById(id);
    if (!current) throw notFound("Student not found");

    if (input.admissionNo && input.admissionNo !== current.admissionNo) {
      const existing = await studentsRepository.findByAdmissionNo(input.admissionNo);
      if (existing && String(existing._id) !== id)
        throw conflict("Admission number already exists");
    }
    if (input.currentSectionId && !(await isSectionActive(input.currentSectionId))) {
      throw validationFailed("currentSectionId: section not found or inactive");
    }
    if (input.userId) {
      const user = await getUserBasic(input.userId);
      if (!user) throw validationFailed("userId: user not found");
      if (user.role !== "student")
        throw validationFailed("userId: user must have the student role");
    }

    const setFields: Record<string, unknown> = {};
    if (input.admissionNo !== undefined) setFields.admissionNo = input.admissionNo;
    if (input.firstName !== undefined) setFields.firstName = input.firstName;
    if (input.lastName !== undefined) setFields.lastName = input.lastName;
    if (input.dob !== undefined) setFields.dob = asDate(input.dob);
    if (input.gender !== undefined) setFields.gender = input.gender;
    if (input.currentSectionId !== undefined)
      setFields.currentSectionId = oid(input.currentSectionId);
    if (input.academicYear !== undefined) setFields.academicYear = input.academicYear;
    if (input.photoUrl !== undefined) setFields.photoUrl = input.photoUrl;
    if (input.phone !== undefined) setFields.phone = input.phone;
    if (input.address !== undefined) setFields.address = input.address;
    if (input.userId !== undefined) setFields.userId = input.userId ? oid(input.userId) : null;
    if (Object.keys(setFields).length === 0) return toStudentDTO(current);

    await studentsRepository.update(id, setFields);
    await recordAudit({
      actor,
      action: "student.update",
      entity: "students",
      entityId: id,
      meta: { fields: Object.keys(setFields) },
      ...requestMeta(actor.headers),
    });

    const doc = await studentsRepository.findById(id);
    if (!doc) throw notFound("Student not found");
    return toStudentDTO(doc);
  },

  /** FR-STU-02 soft delete: disappears from active rosters, kept in history. */
  async archive(actor: ActorContext, id: string): Promise<StudentDTO> {
    const current = await studentsRepository.findById(id);
    if (!current) throw notFound("Student not found");
    if (current.status !== "archived") {
      await studentsRepository.update(id, { status: "archived", archivedAt: new Date() });
      await recordAudit({
        actor,
        action: "student.archive",
        entity: "students",
        entityId: id,
        ...requestMeta(actor.headers),
      });
    }
    const doc = await studentsRepository.findById(id);
    if (!doc) throw notFound("Student not found");
    return toStudentDTO(doc);
  },

  // ── Guardian links (FR-STU-05/06, BR-01) ─────────────────────────────────

  /** Route gate: students:manage (admin) or students:read:linked (parent, self-checked). */
  async listGuardians(actor: ActorContext, studentId: string) {
    if (actor.role === "parent") {
      const linked = await resolveLinkedStudentIds(actor.userId);
      assertLinkedStudent(studentId, linked);
    } else if (actor.role !== "admin") {
      throw forbidden();
    }
    if (!(await studentsRepository.findById(studentId))) throw notFound("Student not found");

    const links = await guardianLinksRepository.listByStudent(studentId);
    const users = await Promise.all(links.map((link) => getUserBasic(String(link.userId))));
    return {
      data: links.map((link, index) => ({
        linkId: String(link._id),
        userId: String(link.userId),
        name: users[index]?.name ?? "",
        email: users[index]?.email ?? "",
        role: users[index]?.role ?? "",
        relation: link.relation,
        isPrimary: link.isPrimary,
        status: link.status,
        linkedAt: link.createdAt.toISOString(),
        revokedAt: link.revokedAt ? link.revokedAt.toISOString() : null,
      })),
    };
  },

  async linkGuardian(actor: ActorContext, studentId: string, input: LinkGuardianInput) {
    const student = await studentsRepository.findById(studentId);
    if (!student) throw notFound("Student not found");

    const user = await getUserBasic(input.userId);
    if (!user) throw validationFailed("userId: user not found");
    if (user.role !== "parent") throw validationFailed("userId: user must have the parent role");
    if (user.banned) throw validationFailed("userId: user account is deactivated");

    const existing = await guardianLinksRepository.findAnyPair(input.userId, studentId);
    if (existing && existing.status === "active") throw conflict("Guardian link already exists");

    const fields = {
      relation: input.relation,
      isPrimary: input.isPrimary,
      linkedBy: oid(actor.userId),
    };

    let linkId: string;
    if (existing) {
      // Re-linking a previously revoked pair reactivates the same row.
      linkId = String(existing._id);
      await guardianLinksRepository.reactivate(linkId, fields);
    } else {
      linkId = await guardianLinksRepository.insert({
        userId: oid(input.userId),
        studentId: oid(studentId),
        relation: input.relation,
        isPrimary: input.isPrimary,
        status: "active",
        linkedBy: oid(actor.userId),
        createdAt: new Date(),
      });
    }

    await recordAudit({
      actor,
      action: "guardian.link",
      entity: "studentGuardianLinks",
      entityId: linkId,
      meta: { studentId, userId: input.userId, relation: input.relation },
      ...requestMeta(actor.headers),
    });

    return { data: { linkId, status: "active" as const } };
  },

  /** FR-STU-06: revoked links vanish from scope resolvers on the next request. */
  async unlinkGuardian(actor: ActorContext, studentId: string, linkId: string) {
    const link = await guardianLinksRepository.findById(linkId);
    if (!link || String(link.studentId) !== studentId) throw notFound("Guardian link not found");
    if (link.status !== "revoked") {
      await guardianLinksRepository.revoke(linkId);
      await recordAudit({
        actor,
        action: "guardian.unlink",
        entity: "studentGuardianLinks",
        entityId: linkId,
        meta: { studentId, userId: String(link.userId) },
        ...requestMeta(actor.headers),
      });
    }
    return { data: { linkId, status: "revoked" as const } };
  },

  /** FR-STU-08 CSV export (admin scope = unrestricted). */
  async exportCsv(actor: ActorContext, query: ListStudentsQuery): Promise<string> {
    const rows = await studentsRepository.findAll({
      ...query,
      scopedStudentIds: null,
      scopedSectionIds: query.sectionId ? [query.sectionId] : null,
    });
    const labels = await getSectionLabels(rows.map((row) => String(row.currentSectionId)));

    const escape = (value: unknown): string => {
      const text = value === undefined || value === null ? "" : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const header = [
      "admissionNo",
      "firstName",
      "lastName",
      "dob",
      "gender",
      "class",
      "section",
      "status",
      "phone",
      "address",
    ];
    const lines = rows.map((row) => {
      const label = labels.get(String(row.currentSectionId));
      return [
        row.admissionNo,
        row.firstName,
        row.lastName,
        row.dob ? row.dob.toISOString().slice(0, 10) : "",
        row.gender ?? "",
        label?.className ?? "",
        label?.name ?? "",
        row.status,
        row.phone ?? "",
        row.address ?? "",
      ]
        .map(escape)
        .join(",");
    });

    await recordAudit({
      actor,
      action: "student.update",
      entity: "students",
      meta: { export: true, count: rows.length },
      ...requestMeta(actor.headers),
    });

    return [header.join(","), ...lines].join("\r\n");
  },
};

/** Re-export for the repository type used by tests. */
export type { StudentDoc };
