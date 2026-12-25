import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { ApiError, apiGet } from "@/lib/api";
import type { StudentDTO } from "@/lib/types";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Child overview · School Diary" };

/**
 * Per-child overview (docs/07 §2). The URL id is COSMETIC navigation —
 * the API independently403s unlinked ids (BR-01), which we surface here
 * as a forbidden state, never as data.
 */
export default async function ChildOverviewPage(props: PageProps<"/parent/children/[studentId]">) {
  const { studentId } = await props.params;
  const cookie = (await headers()).get("cookie");

  let student: StudentDTO | null = null;
  let forbidden = false;
  try {
    student = (await apiGet<StudentDTO>(`/students/${studentId}`, undefined, { cookie })).data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) forbidden = true;
    else student = null;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/parent/children">
            <ArrowLeft className="mr-1 size-4" /> My children
          </Link>
        </Button>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground">
            Attendance, diary and leave arrive in Phase 1B.
          </p>
        </div>
      </div>

      {forbidden ? (
        <div className="flex max-w-xl items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-6">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
          <div>
            <p className="text-sm font-medium">This child is not linked to your account</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The request was rejected by the server (403). Only linked children can be viewed.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link href="/parent/children">Back to my children</Link>
            </Button>
          </div>
        </div>
      ) : !student ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          Student record not found.
        </p>
      ) : (
        <Card className="max-w-xl">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">
              {student.firstName} {student.lastName}
            </CardTitle>
            <StatusBadge status={student.status} />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="font-mono text-xs">
                {student.admissionNo}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {student.section
                  ? `${student.section.className} · ${student.section.name}`
                  : "No section"}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {student.academicYear ?? "—"}
              </Badge>
            </div>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Date of birth
                </dt>
                <dd className="text-sm">{student.dob ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Phone</dt>
                <dd className="text-sm">{student.phone ?? "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Address</dt>
                <dd className="text-sm">{student.address ?? "—"}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
