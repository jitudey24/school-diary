import { headers } from "next/headers";
import { apiGet } from "@/lib/api";
import type { StudentDTO } from "@/lib/types";
import { StatCard } from "@/components/dashboard/StatCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, ClipboardCheck, BookOpen } from "lucide-react";

export const metadata = { title: "Teacher dashboard · School Diary" };

/** FR-DSH-03 — teacher home (Phase 1A: scope overview; diary/attendance in 1B). */
export default async function TeacherDashboard() {
  const cookie = (await headers()).get("cookie");
  const { data: students, meta } = await apiGet<StudentDTO[]>(
    "/students",
    { limit: 1 },
    { cookie },
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Teacher dashboard</h1>
        <p className="text-sm text-muted-foreground">
          You see only your assigned sections — enforced by the API.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Students in my sections"
          value={meta?.total ?? students.length}
          icon={<ClipboardCheck className="size-4 text-muted-foreground" />}
        />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <BookOpen className="size-4" /> Diary
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Draft &amp; publish entries — arrives in Phase 1B.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <CalendarDays className="size-4" /> Attendance
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Roster marking grid — arrives in Phase 1B.
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Coming next</CardTitle>
          <CardDescription>
            Phase 1B adds the daily-operations workspace: diary editor, attendance grid, and the
            leave approval queue.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
