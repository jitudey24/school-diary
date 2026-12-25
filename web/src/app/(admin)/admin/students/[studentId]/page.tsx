import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft, Users } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { StudentDTO } from "@/lib/types";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/common/StatusBadge";
import { StudentArchiveButton } from "@/components/students/StudentArchiveButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Student profile · School Diary" };

/** Student profile (FR-STU-03 read view) + archive action (FR-STU-02). */
export default async function StudentDetailPage(props: PageProps<"/admin/students/[studentId]">) {
  const { studentId } = await props.params;

  const cookie = (await headers()).get("cookie");
  let student: StudentDTO;
  try {
    student = (await apiGet<StudentDTO>(`/students/${studentId}`, undefined, { cookie })).data;
  } catch {
    notFound();
  }

  const rows: Array<[string, string]> = [
    ["Admission number", student.admissionNo],
    ["Date of birth", student.dob ?? "—"],
    ["Gender", student.gender ?? "—"],
    ["Class", student.section ? `${student.section.className} · ${student.section.name}` : "—"],
    ["Academic year", student.academicYear ?? "—"],
    ["Phone", student.phone ?? "—"],
    ["Address", student.address ?? "—"],
    ["Login account", student.userId ? "Linked" : "Not linked"],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/students">
              <ArrowLeft className="mr-1 size-4" /> Students
            </Link>
          </Button>
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              {student.firstName} {student.lastName}
              <StatusBadge status={student.status} />
            </h1>
            <p className="font-mono text-sm text-muted-foreground">{student.admissionNo}</p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/admin/students/${student.id}/guardians`}>
              <Users className="mr-1 size-4" /> Guardians
            </Link>
          </Button>
          {student.status === "active" ? (
            <StudentArchiveButton
              studentId={student.id}
              name={`${student.firstName} ${student.lastName}`}
            />
          ) : null}
        </div>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
                <dd className="text-sm">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {student.status === "archived" ? (
        <p className="max-w-2xl rounded-lg border border-muted bg-muted/40 p-4 text-sm text-muted-foreground">
          <Badge variant="secondary" className="mr-2">
            Archived
          </Badge>
          This record is hidden from active rosters but kept in history (FR-STU-02).
        </p>
      ) : null}
    </div>
  );
}
