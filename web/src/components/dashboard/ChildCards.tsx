import Link from "next/link";
import { Baby, ChevronRight } from "lucide-react";
import type { StudentDTO } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";

/** FR-DSH-05 — one card per LINKED child (server passes scoped rows only). */
export function ChildCards({ children: students }: { children: StudentDTO[] }) {
  if (students.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
        No children linked to your account yet — contact the school office.
      </p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {students.map((student) => (
        <Card key={student.id}>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="flex size-8 items-center justify-center rounded-full bg-muted">
                  <Baby className="size-4" aria-hidden />
                </span>
                {student.firstName} {student.lastName}
              </CardTitle>
              <StatusBadge status={student.status} />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
              <Badge variant="outline" className="font-mono text-xs">
                {student.admissionNo}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {student.section
                  ? `${student.section.className} · ${student.section.name}`
                  : "No section"}
              </Badge>
            </div>
            <Link
              href={`/parent/children/${student.id}`}
              className="inline-flex items-center text-sm font-medium text-primary hover:underline"
            >
              Open overview <ChevronRight className="ml-1 size-4" />
            </Link>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
