import { headers } from "next/headers";
import { apiGet } from "@/lib/api";
import type { MinimalStudentDTO } from "@/lib/types";
import { FilterBar } from "@/components/common/FilterBar";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Roster · School Diary" };

/**
 * Minimal roster (docs/06 §4) — the coordinator DTO never includes dob,
 * phone or address; this page renders exactly those fields.
 */
export default async function CoordinatorStudentsPage(props: PageProps<"/coordinator/students">) {
  const searchParams = await props.searchParams;
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  const page = typeof searchParams.page === "string" ? searchParams.page : "1";

  const cookie = (await headers()).get("cookie");
  const { data: rows, meta } = await apiGet<MinimalStudentDTO[]>(
    "/students",
    { q: q || undefined, page, limit: 25 },
    { cookie },
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Roster</h1>
        <p className="text-sm text-muted-foreground">
          Minimal student list for activity enrollment.
        </p>
      </div>

      <FilterBar
        basePath="/coordinator/students"
        values={{ q }}
        fields={[
          { name: "q", label: "Search", type: "text", placeholder: "Name or admission no…" },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState title="No students found" />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Admission no</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <td className="font-mono text-sm">{row.admissionNo}</td>
                  <td className="font-medium">
                    {row.firstName} {row.lastName}
                  </td>
                  <td className="text-muted-foreground">
                    {row.currentSectionId ? "Assigned" : "—"}
                  </td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination meta={meta} searchParams={searchParams} basePath="/coordinator/students" />
    </div>
  );
}
