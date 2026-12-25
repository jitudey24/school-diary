import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { ClassTreeDTO, UserDTO } from "@/lib/types";
import { StudentForm } from "@/components/students/StudentForm";
import { Button } from "@/components/ui/button";

export const metadata = { title: "New student · School Diary" };

/** FR-STU-01 — create student (admin, students:manage). */
export default async function NewStudentPage() {
  const cookie = (await headers()).get("cookie");
  const opts = { cookie };

  const [{ data: classes }, { data: users }] = await Promise.all([
    apiGet<ClassTreeDTO[]>("/classes", undefined, opts),
    apiGet<UserDTO[]>("/users", { role: "student", limit: 100 }, opts),
  ]);

  const sections = classes.flatMap((cls) =>
    cls.sections
      .filter((section) => section.status === "active")
      .map((section) => ({ id: section.id, label: `${cls.name} · ${section.name}` })),
  );

  const usersWithoutRecord = users
    .filter((user) => !user.banned)
    .map((user) => ({ id: user.id, label: `${user.name} (${user.email})` }));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/students">
            <ArrowLeft className="mr-1 size-4" /> Students
          </Link>
        </Button>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">New student</h1>
          <p className="text-sm text-muted-foreground">Enroll a student into a class section.</p>
        </div>
      </div>

      {sections.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          No active sections yet — create a class and section first on the{" "}
          <Link href="/admin/classes" className="text-primary underline">
            Classes page
          </Link>
          .
        </p>
      ) : (
        <StudentForm sections={sections} users={usersWithoutRecord} />
      )}
    </div>
  );
}
