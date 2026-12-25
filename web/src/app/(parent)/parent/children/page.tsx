import Link from "next/link";
import { headers } from "next/headers";
import { ChevronRight } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { StudentDTO } from "@/lib/types";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "My children · School Diary" };

/** Child switcher/selector (docs/07 §2) — linked children only (BR-01). */
export default async function ChildrenPage() {
  const cookie = (await headers()).get("cookie");
  const { data: children } = await apiGet<StudentDTO[]>("/students", { limit: 50 }, { cookie });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">My children</h1>
        <p className="text-sm text-muted-foreground">Switch between linked children.</p>
      </div>

      {children.length === 0 ? (
        <EmptyState
          title="No children linked"
          hint="Contact the school office to link your children."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Admission no</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Overview</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {children.map((child) => (
                <TableRow key={child.id}>
                  <td className="font-mono text-sm">{child.admissionNo}</td>
                  <td className="font-medium">
                    {child.firstName} {child.lastName}
                  </td>
                  <td className="text-muted-foreground">
                    {child.section ? `${child.section.className} · ${child.section.name}` : "—"}
                  </td>
                  <td>
                    <StatusBadge status={child.status} />
                  </td>
                  <td className="text-right">
                    <Link
                      href={`/parent/children/${child.id}`}
                      className="inline-flex items-center text-sm font-medium text-primary hover:underline"
                    >
                      Open <ChevronRight className="ml-1 size-4" />
                    </Link>
                  </td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Tip: bookmarks with an unlinked child ID are rejected by the API with 403 — you will never
        see another child&apos;s data.
      </p>
    </div>
  );
}
