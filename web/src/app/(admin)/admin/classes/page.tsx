import { headers } from "next/headers";
import { apiGet } from "@/lib/api";
import type { ClassTreeDTO, TeacherDTO } from "@/lib/types";
import { ClassTreeManager } from "@/components/classes/ClassTreeManager";

export const metadata = { title: "Classes · School Diary" };

/** FR-CLS-01…07 — class/section tree + teacher assignments. */
export default async function ClassesPage() {
  const cookie = (await headers()).get("cookie");
  const opts = { cookie };

  const [{ data: classes }, { data: teachers }] = await Promise.all([
    apiGet<ClassTreeDTO[]>("/classes", undefined, opts),
    apiGet<TeacherDTO[]>("/teachers", { limit: 100, status: "active" }, opts),
  ]);

  const teacherOptions = teachers.map((teacher) => ({
    id: teacher.id,
    label: `${teacher.firstName} ${teacher.lastName} (${teacher.employeeId})`,
  }));

  return <ClassTreeManager classes={classes} teachers={teacherOptions} />;
}
