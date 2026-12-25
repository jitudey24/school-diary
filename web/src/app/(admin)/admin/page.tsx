import Link from "next/link";
import { headers } from "next/headers";
import { BookOpenCheck, GraduationCap, School, Users } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { AuditLogDTO, ClassTreeDTO, UserDTO } from "@/lib/types";
import { StatCard } from "@/components/dashboard/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Admin dashboard · School Diary" };

/** FR-DSH-02 — school overview (Phase 1A: backbone counts + recent audit). */
export default async function AdminDashboard() {
  const cookie = (await headers()).get("cookie");
  const opts = { cookie };

  const [students, users, teachers, classes, audit] = await Promise.all([
    apiGet<unknown>("/students", { limit: 1 }, opts),
    apiGet<UserDTO[]>("/users", { limit: 1 }, opts),
    apiGet<unknown>("/teachers", { limit: 1 }, opts),
    apiGet<ClassTreeDTO[]>("/classes", undefined, opts),
    apiGet<AuditLogDTO[]>("/audit-logs", { limit: 6 }, opts),
  ]);

  const sectionCount = classes.data.reduce((sum, cls) => sum + cls.sections.length, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          School-wide overview for the current academic year.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Students"
          value={students.meta?.total ?? 0}
          icon={<GraduationCap className="size-4 text-muted-foreground" />}
        />
        <StatCard
          label="Users"
          value={users.meta?.total ?? 0}
          icon={<Users className="size-4 text-muted-foreground" />}
        />
        <StatCard
          label="Teachers"
          value={teachers.meta?.total ?? 0}
          icon={<BookOpenCheck className="size-4 text-muted-foreground" />}
        />
        <StatCard
          label="Classes / sections"
          value={`${classes.data.length} / ${sectionCount}`}
          icon={<School className="size-4 text-muted-foreground" />}
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Recent activity</CardTitle>
          <Link href="/admin/audit-logs" className="text-sm text-primary hover:underline">
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {audit.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recorded changes yet.</p>
          ) : (
            <ul className="divide-y">
              {audit.data.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{row.actorName}</span>{" "}
                    <span className="text-muted-foreground">·</span> {row.action}
                  </span>
                  <Badge variant="outline" className="shrink-0 font-mono text-xs">
                    {row.entity}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
