import Link from "next/link";
import { headers } from "next/headers";
import { GraduationCap } from "lucide-react";
import { apiGet } from "@/lib/api";
import { StatCard } from "@/components/dashboard/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Coordinator dashboard · School Diary" };

/** FR-DSH-06 — coordinator home: minimal-roster access (no PII beyond roster). */
export default async function CoordinatorDashboard() {
  const cookie = (await headers()).get("cookie");
  const { meta } = await apiGet<unknown>("/students", { limit: 1 }, { cookie });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Coordinator dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Minimal roster access for activities — no contact or medical fields.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Students (roster)"
          value={meta?.total ?? 0}
          hint="Minimal field set only"
          icon={<GraduationCap className="size-4 text-muted-foreground" />}
        />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Roster</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Browse the minimal roster (name, admission no, section, status).</p>
            <Button asChild variant="outline" size="sm">
              <Link href="/coordinator/students">Open roster</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
