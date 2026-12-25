/**
 * Client-side DTO mirrors of the API responses (docs/07 §4.4).
 * One interface per DTO — no raw Mongoose shapes ever reach the browser
 * (response shaping happens in Express).
 */

export const ROLES = ["admin", "teacher", "student", "parent", "coordinator"] as const;
export type Role = (typeof ROLES)[number];

export type UserDTO = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  emailVerified: boolean;
  createdAt: string;
};

/** GET /me — the session profile (docs/06 §3). */
export type MeDTO = UserDTO & {
  studentId?: string;
  teacherId?: string;
  sectionId?: string;
};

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

/** Coordinator roster row — reduced field set (docs/06 §4 "minimal"). */
export type MinimalStudentDTO = {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  currentSectionId: string;
  status: string;
};

export type GuardianLinkDTO = {
  linkId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  relation: string;
  isPrimary: boolean;
  status: string;
  linkedAt: string;
  revokedAt: string | null;
};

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

export type AuditLogDTO = {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entity: string;
  entityId: string | null;
  meta: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
};

export type SessionDTO = {
  id: string;
  current: boolean;
  createdAt: string;
  updatedAt: string;
  ipAddress: string | null;
  userAgent: string | null;
};

/** Role → home dashboard path (mirror of docs/07 §2 route map). */
export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin",
  teacher: "/teacher",
  student: "/student",
  parent: "/parent",
  coordinator: "/coordinator",
};
