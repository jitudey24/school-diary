import { headers } from "next/headers";
import { apiGet } from "@/lib/api";
import type { StudentDTO } from "@/lib/types";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Student dashboard · School Diary" };

/** FR-DSH-04 — student home: own record (self scope enforced server-side). */
export default async function StudentDashboard() {
  const cookie = (await headers()).get("cookie");
  const { data: rows } = await apiGet<StudentDTO[]>("/students", { limit: 5 }, { cookie });
  const me = rows[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Student dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Your diary, attendance and results live here.
        </p>
      </div>

      {!me ? (
        <EmptyState
          title="No student record linked to your account"
          hint="Ask the school office to link your admission record to this login."
        />
      ) : (
        <Card className="max-w-xl">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">
              {me.firstName} {me.lastName}
            </CardTitle>
            <StatusBadge status={me.status} />
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Admission no
                </dt>
                <dd className="font-mono text-sm">{me.admissionNo}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Class</dt>
                <dd className="text-sm">
                  {me.section ? `${me.section.className} · ${me.section.name}` : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Academic year
                </dt>
                <dd className="text-sm">{me.academicYear ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Date of birth
                </dt>
                <dd className="text-sm">{me.dob ?? "—"}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="text-base">Coming next</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Phase 1B adds your diary entries, attendance history, and leave requests.
        </CardContent>
      </Card>
    </div>
  );
}
