import Link from "next/link";
import { headers } from "next/headers";
import { Download, Plus } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { ClassTreeDTO, StudentDTO } from "@/lib/types";
import { FilterBar } from "@/components/common/FilterBar";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Students · School Diary" };

/** FR-STU-03 — student list with filters + pagination (admin scope). */
export default async function StudentsPage(props: PageProps<"/admin/students">) {
  const searchParams = await props.searchParams;
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  const status = typeof searchParams.status === "string" ? searchParams.status : "";
  const sectionId = typeof searchParams.sectionId === "string" ? searchParams.sectionId : "";
  const page = typeof searchParams.page === "string" ? searchParams.page : "1";

  const cookie = (await headers()).get("cookie");
  const opts = { cookie };

  const [{ data: students, meta }, { data: classes }] = await Promise.all([
    apiGet<StudentDTO[]>(
      "/students",
      {
        q: q || undefined,
        status: status || undefined,
        sectionId: sectionId || undefined,
        page,
        limit: 20,
      },
      opts,
    ),
    apiGet<ClassTreeDTO[]>("/classes", undefined, opts),
  ]);

  const sectionOptions = classes.flatMap((cls) =>
    cls.sections.map((section) => ({
      value: section.id,
      label: `${cls.name} · ${section.name}`,
    })),
  );

  const exportHref = (() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (sectionId) params.set("sectionId", sectionId);
    const query = params.toString();
    return `/api/export/students${query ? `?${query}` : ""}`;
  })();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Students</h1>
          <p className="text-sm text-muted-foreground">Enrolled students across all sections.</p>
        </div>
        <div className="flex gap-2">
          {/* CSV export hits the API directly (browser download, session cookie) */}
          <Button asChild variant="outline">
            <a href={exportHref} download>
              <Download className="mr-2 size-4" /> Export CSV
            </a>
          </Button>
          <Button asChild>
            <Link href="/admin/students/new">
              <Plus className="mr-2 size-4" /> New student
            </Link>
          </Button>
        </div>
      </div>

      <FilterBar
        basePath="/admin/students"
        values={{ q, status, sectionId }}
        fields={[
          { name: "q", label: "Search", type: "text", placeholder: "Name or admission no…" },
          {
            name: "sectionId",
            label: "Section",
            type: "select",
            options: sectionOptions,
          },
          {
            name: "status",
            label: "Status",
            type: "select",
            options: [
              { value: "active", label: "Active" },
              { value: "archived", label: "Archived" },
            ],
          },
        ]}
      />

      {students.length === 0 ? (
        <EmptyState
          title="No students found"
          hint="Adjust the filters or create the first student."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/students/new">New student</Link>
            </Button>
          }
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
                <TableHead className="text-right">Profile</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id}>
                  <td className="font-mono text-sm">{student.admissionNo}</td>
                  <td className="font-medium">
                    {student.firstName} {student.lastName}
                  </td>
                  <td className="text-muted-foreground">
                    {student.section
                      ? `${student.section.className} · ${student.section.name}`
                      : "—"}
                  </td>
                  <td>
                    <StatusBadge status={student.status} />
                  </td>
                  <td className="text-right">
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/admin/students/${student.id}`}>View</Link>
                    </Button>
                  </td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination meta={meta} searchParams={searchParams} basePath="/admin/students" />
    </div>
  );
}
