import { headers } from "next/headers";
import { apiGet } from "@/lib/api";
import type { AuditLogDTO } from "@/lib/types";
import { FilterBar } from "@/components/common/FilterBar";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Audit logs · School Diary" };

/** AC-1A #8 surface — every mutation's audit trail (audit:read). */
export default async function AuditLogsPage(props: PageProps<"/admin/audit-logs">) {
  const searchParams = await props.searchParams;
  const action = typeof searchParams.action === "string" ? searchParams.action : "";
  const entity = typeof searchParams.entity === "string" ? searchParams.entity : "";
  const page = typeof searchParams.page === "string" ? searchParams.page : "1";

  const cookie = (await headers()).get("cookie");
  const { data: rows, meta } = await apiGet<AuditLogDTO[]>(
    "/audit-logs",
    { action: action || undefined, entity: entity || undefined, page, limit: 25 },
    { cookie },
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Audit logs</h1>
        <p className="text-sm text-muted-foreground">Who changed what, and when.</p>
      </div>

      <FilterBar
        basePath="/admin/audit-logs"
        values={{ action, entity }}
        fields={[
          { name: "action", label: "Action", type: "text", placeholder: "e.g. student.create" },
          { name: "entity", label: "Entity", type: "text", placeholder: "e.g. students" },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState title="No audit entries" hint="Adjust the filters." />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <td className="whitespace-nowrap text-sm text-muted-foreground">
                    {row.createdAt.slice(0, 19).replace("T", " ")}
                  </td>
                  <td className="font-medium">{row.actorName}</td>
                  <td>
                    <Badge variant="outline" className="font-mono text-xs">
                      {row.action}
                    </Badge>
                  </td>
                  <td className="text-muted-foreground">{row.entity}</td>
                  <td className="max-w-56 truncate font-mono text-xs text-muted-foreground">
                    {row.entityId ?? "—"}
                    {row.meta ? ` · ${JSON.stringify(row.meta)}` : ""}
                  </td>
                  <td className="text-xs text-muted-foreground">{row.ip ?? "—"}</td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination meta={meta} searchParams={searchParams} basePath="/admin/audit-logs" />
    </div>
  );
}
