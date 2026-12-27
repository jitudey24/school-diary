import Link from "next/link";
import { Suspense } from "react";
import { headers } from "next/headers";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  GraduationCap,
} from "lucide-react";
import { apiGet } from "@/lib/api";
import type { StudentDTO } from "@/lib/types";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Student dashboard · School Diary" };

const studentModules = [
  {
    title: "My Diary",
    description: "Read daily class updates and lesson notes.",
    href: "/student/diary",
    icon: BookOpen,
  },
  {
    title: "Attendance",
    description: "Review your attendance record and history.",
    href: "/student/attendance",
    icon: CalendarCheck,
  },
  {
    title: "Leave Requests",
    description: "Request leave and follow its approval status.",
    href: "/student/leave",
    icon: ClipboardList,
  },
];

/** FR-DSH-04 — student home; student data remains API-scoped to the signed-in student. */
export default function StudentDashboard() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4" aria-label="Loading student dashboard">
          <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-36 animate-pulse rounded-xl bg-muted" />
          <div className="grid gap-4 md:grid-cols-3">
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
          </div>
        </div>
      }
    >
      <StudentDashboardContent />
    </Suspense>
  );
}

async function StudentDashboardContent() {
  const cookie = (await headers()).get("cookie");
  const { data: rows } = await apiGet<StudentDTO[]>("/students", { limit: 5 }, { cookie });
  const me = rows[0];

  return (
    <div className="space-y-8">
      <section className="space-y-1">
        <p className="text-sm font-medium text-primary">Student portal</p>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back{me ? `, ${me.firstName}` : ""}!</h1>
        <p className="text-sm text-muted-foreground">
          Your school day, learning updates, and attendance in one place.
        </p>
      </section>

      {!me ? (
        <EmptyState
          title="No student record linked to your account"
          hint="Ask the school office to link your admission record to this login."
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="grid gap-5 bg-gradient-to-r from-primary/10 via-background to-background p-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <GraduationCap className="size-6" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    My student profile
                  </p>
                  <h2 className="truncate text-lg font-semibold">
                    {me.firstName} {me.lastName}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Admission no. {me.admissionNo}
                  </p>
                </div>
              </div>
              <StatusBadge status={me.status} />
            </div>
            <CardContent className="grid gap-4 border-t pt-5 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Class & section</p>
                <p className="mt-1 text-sm font-medium">
                  {me.section ? `${me.section.className} · ${me.section.name}` : "Not assigned"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Academic year</p>
                <p className="mt-1 text-sm font-medium">{me.academicYear ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Date of birth</p>
                <p className="mt-1 text-sm font-medium">{me.dob ?? "—"}</p>
              </div>
            </CardContent>
          </Card>

          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">My school activities</h2>
              <p className="text-sm text-muted-foreground">
                Open a section to view your personal school records.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {studentModules.map(({ title, description, href, icon: Icon }) => (
                <Link key={title} href={href} className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Card className="h-full transition-colors group-hover:border-primary/50 group-hover:bg-muted/30">
                    <CardHeader className="space-y-3">
                      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="size-5" aria-hidden="true" />
                      </div>
                      <CardTitle className="text-base">{title}</CardTitle>
                    </CardHeader>
                    <CardContent className="flex items-end justify-between gap-3">
                      <p className="text-sm text-muted-foreground">{description}</p>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
