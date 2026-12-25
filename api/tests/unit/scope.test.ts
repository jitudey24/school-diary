import { describe, expect, it } from "vitest";
import {
  assertAssignedSection,
  assertLinkedStudent,
  assertSelfStudent,
  hydrateActor,
  resolveAssignedSectionIds,
  resolveLinkedStudentIds,
  sectionsOfStudents,
  type ScopeDependencies,
} from "../../src/lib/scope.js";
import { ApiError } from "../../src/lib/errors.js";

/**
 * Scope-resolver unit tests (docs/10 §5, AC-1A #7 — ≥90% branch coverage).
 * Dependencies are injected — no database required.
 */

const linked = ["stu_a", "stu_b"];
const assigned = ["sec_1", "sec_2"];

const deps: ScopeDependencies = {
  findActiveLinkedStudentIds: async () => linked,
  findActiveAssignedSectionIds: async () => assigned,
  findStudentScopeByUser: async (userId) =>
    userId === "u_student"
      ? { studentId: "stu_a", sectionId: "sec_1" }
      : userId === "u_norecord"
        ? { studentId: "stu_x" }
        : null,
  findTeacherIdByUser: async (userId) => (userId === "u_teacher" ? "tch_1" : null),
};

describe("resolveLinkedStudentIds", () => {
  it("returns the actor's active links via injected deps", async () => {
    await expect(resolveLinkedStudentIds("u_parent", deps)).resolves.toEqual(linked);
  });

  it("returns an empty scope when the parent has no links", async () => {
    const empty: ScopeDependencies = { ...deps, findActiveLinkedStudentIds: async () => [] };
    await expect(resolveLinkedStudentIds("u_parent", empty)).resolves.toEqual([]);
  });
});

describe("resolveAssignedSectionIds", () => {
  it("returns active assigned sections", async () => {
    await expect(resolveAssignedSectionIds("tch_1", deps)).resolves.toEqual(assigned);
  });

  it("returns an empty scope for an unassigned teacher", async () => {
    const none: ScopeDependencies = { ...deps, findActiveAssignedSectionIds: async () => [] };
    await expect(resolveAssignedSectionIds("tch_none", none)).resolves.toEqual([]);
  });
});

describe("assertLinkedStudent", () => {
  it("passes for a linked student", () => {
    expect(() => assertLinkedStudent("stu_a", linked)).not.toThrow();
  });

  it("throws 403 FORBIDDEN for an unlinked student (never 404)", () => {
    try {
      assertLinkedStudent("stu_other", linked);
      expect.unreachable("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).statusCode).toBe(403);
      expect((err as ApiError).code).toBe("FORBIDDEN");
    }
  });

  it("throws 403 when the scope itself is empty", () => {
    expect(() => assertLinkedStudent("stu_a", [])).toThrow(ApiError);
  });
});

describe("assertAssignedSection", () => {
  it("passes for an assigned section", () => {
    expect(() => assertAssignedSection("sec_1", assigned)).not.toThrow();
  });

  it("throws 403 for a section outside the assignment scope", () => {
    try {
      assertAssignedSection("sec_9", assigned);
      expect.unreachable("should have thrown");
    } catch (err) {
      expect((err as ApiError).statusCode).toBe(403);
    }
  });
});

describe("assertSelfStudent", () => {
  it("passes when the requested id is the actor's own", () => {
    expect(() => assertSelfStudent("stu_a", "stu_a")).not.toThrow();
  });

  it("throws 403 for another student's id", () => {
    try {
      assertSelfStudent("stu_b", "stu_a");
      expect.unreachable("should have thrown");
    } catch (err) {
      expect((err as ApiError).statusCode).toBe(403);
    }
  });

  it("throws 403 when the actor has no student record", () => {
    expect(() => assertSelfStudent("stu_a", undefined)).toThrow(ApiError);
  });
});

describe("sectionsOfStudents", () => {
  it("derives the unique section set from linked children (G-4)", () => {
    const result = sectionsOfStudents([
      { sectionId: "sec_1" },
      { sectionId: "sec_2" },
      { sectionId: "sec_1" },
      {},
    ]);
    expect(result).toEqual(["sec_1", "sec_2"]);
  });

  it("returns an empty array for an empty input", () => {
    expect(sectionsOfStudents([])).toEqual([]);
  });
});

describe("hydrateActor", () => {
  const headers = { cookie: "x=1", "user-agent": "vitest" };

  it("hydrates an admin without student/teacher lookups", async () => {
    const actor = await hydrateActor(
      { id: "u_admin", name: "A", email: "a@x", role: "admin" },
      headers,
      deps,
    );
    expect(actor).toMatchObject({ userId: "u_admin", role: "admin" });
    expect(actor.studentId).toBeUndefined();
    expect(actor.teacherId).toBeUndefined();
    expect(actor.headers).toBe(headers);
  });

  it("hydrates a student with studentId + sectionId", async () => {
    const actor = await hydrateActor(
      { id: "u_student", name: "S", email: "s@x", role: "student" },
      headers,
      deps,
    );
    expect(actor.studentId).toBe("stu_a");
    expect(actor.sectionId).toBe("sec_1");
  });

  it("hydrates a student without a student record (no ids)", async () => {
    const actor = await hydrateActor(
      { id: "u_norecord", name: "S", email: "s@x", role: "student" },
      headers,
      deps,
    );
    expect(actor.studentId).toBe("stu_x");
    expect(actor.sectionId).toBeUndefined();
  });

  it("returns null scope when no student record exists at all", async () => {
    const none: ScopeDependencies = { ...deps, findStudentScopeByUser: async () => null };
    const actor = await hydrateActor(
      { id: "u_ghost", name: "S", email: "s@x", role: "student" },
      headers,
      none,
    );
    expect(actor.studentId).toBeUndefined();
  });

  it("hydrates a teacher with teacherId", async () => {
    const actor = await hydrateActor(
      { id: "u_teacher", name: "T", email: "t@x", role: "teacher" },
      headers,
      deps,
    );
    expect(actor.teacherId).toBe("tch_1");
  });

  it("hydrates a coordinator with teacherId", async () => {
    const actor = await hydrateActor(
      { id: "u_teacher", name: "C", email: "c@x", role: "coordinator" },
      headers,
      deps,
    );
    expect(actor.teacherId).toBe("tch_1");
  });

  it("leaves teacherId undefined when no teacher record exists", async () => {
    const actor = await hydrateActor(
      { id: "u_none", name: "T", email: "t@x", role: "teacher" },
      headers,
      deps,
    );
    expect(actor.teacherId).toBeUndefined();
  });

  it("throws 403 for a user with no/unknown role (privilege escalation defense)", async () => {
    await expect(
      hydrateActor({ id: "u_x", name: "X", email: "x@x", role: "superuser" }, headers, deps),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      hydrateActor({ id: "u_x", name: "X", email: "x@x" }, headers, deps),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
