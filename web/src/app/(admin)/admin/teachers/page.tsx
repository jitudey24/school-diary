import { headers } from "next/headers";
import { apiGet } from "@/lib/api";
import type { TeacherDTO } from "@/lib/types";
import { FilterBar } from "@/components/common/FilterBar";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TeacherForm } from "@/components/teachers/TeacherForm";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Teachers · School Diary" };

/** Teachers list (FR-TCH read view) with status filter. */
export default async function TeachersPage(props: PageProps<"/admin/teachers">) {
  const searchParams = await props.searchParams;
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  const status = typeof searchParams.status === "string" ? searchParams.status : "";
  const page = typeof searchParams.page === "string" ? searchParams.page : "1";

  const cookie = (await headers()).get("cookie");
  const { data: teachers, meta } = await apiGet<TeacherDTO[]>(
    "/teachers",
    { q: q || undefined, status: status || undefined, page, limit: 20 },
    { cookie },
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Teachers</h1>
          <p className="text-sm text-muted-foreground">Teaching staff and their linked accounts.</p>
        </div>
        <TeacherForm />
      </div>

      <FilterBar
        basePath="/admin/teachers"
        values={{ q, status }}
        fields={[
          { name: "q", label: "Search", type: "text", placeholder: "Name or employee ID…" },
          {
            name: "status",
            label: "Status",
            type: "select",
            options: [
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ],
          },
        ]}
      />

      {teachers.length === 0 ? (
        <EmptyState title="No teachers found" hint="Create the first teacher." />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Subjects</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teachers.map((teacher) => (
                <TableRow key={teacher.id}>
                  <td className="font-mono text-sm">{teacher.employeeId}</td>
                  <td className="font-medium">
                    {teacher.firstName} {teacher.lastName}
                  </td>
                  <td className="text-muted-foreground">{teacher.email}</td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {teacher.subjects.map((subject) => (
                        <Badge key={subject} variant="outline" className="text-xs">
                          {subject}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={teacher.status} />
                  </td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination meta={meta} searchParams={searchParams} basePath="/admin/teachers" />
    </div>
  );
}
