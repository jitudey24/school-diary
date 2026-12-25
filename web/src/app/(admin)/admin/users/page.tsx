import { headers } from "next/headers";
import { apiGet } from "@/lib/api";
import { ROLES, type UserDTO } from "@/lib/types";
import { FilterBar } from "@/components/common/FilterBar";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { UserForm } from "@/components/users/UserForm";
import { UserRowActions } from "@/components/users/UserRowActions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Users · School Diary" };

/** FR-AUTH-01 — user accounts & roles (admin only, users:manage). */
export default async function UsersPage(props: PageProps<"/admin/users">) {
  const searchParams = await props.searchParams;
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  const role = typeof searchParams.role === "string" ? searchParams.role : "";
  const page = typeof searchParams.page === "string" ? searchParams.page : "1";

  const cookie = (await headers()).get("cookie");
  const { data: users, meta } = await apiGet<UserDTO[]>(
    "/users",
    { q: q || undefined, role: role || undefined, page, limit: 20 },
    { cookie },
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Users</h1>
          <p className="text-sm text-muted-foreground">Login accounts and their roles.</p>
        </div>
        <UserForm />
      </div>

      <FilterBar
        basePath="/admin/users"
        values={{ q, role }}
        fields={[
          { name: "q", label: "Search", type: "text", placeholder: "Name or email…" },
          {
            name: "role",
            label: "Role",
            type: "select",
            options: ROLES.map((option) => ({ value: option, label: option })),
          },
        ]}
      />

      {users.length === 0 ? (
        <EmptyState title="No users found" hint="Adjust the filters or create a user." />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <td className="font-medium">{user.name}</td>
                  <td className="text-muted-foreground">{user.email}</td>
                  <td>
                    <Badge variant="outline" className="capitalize">
                      {user.role}
                    </Badge>
                  </td>
                  <td>
                    <StatusBadge status={user.banned ? "banned" : "active"} />
                  </td>
                  <td className="text-muted-foreground">{user.createdAt.slice(0, 10)}</td>
                  <td className="text-right">
                    <UserRowActions userId={user.id} banned={user.banned} />
                  </td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination meta={meta} searchParams={searchParams} basePath="/admin/users" />
    </div>
  );
}
