import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import type { GuardianLinkDTO, StudentDTO, UserDTO } from "@/lib/types";
import { GuardianManager } from "@/components/students/GuardianManager";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Guardians · School Diary" };

/** FR-STU-05/06 — link/unlink guardians (admin only; parents can't self-link). */
export default async function GuardiansPage(
  props: PageProps<"/admin/students/[studentId]/guardians">,
) {
  const { studentId } = await props.params;

  const cookie = (await headers()).get("cookie");
  const opts = { cookie };

  let student: StudentDTO;
  try {
    student = (await apiGet<StudentDTO>(`/students/${studentId}`, undefined, opts)).data;
  } catch {
    notFound();
  }

  const [{ data: links }, { data: users }] = await Promise.all([
    apiGet<GuardianLinkDTO[]>(`/students/${studentId}/guardians`, undefined, opts),
    apiGet<UserDTO[]>("/users", { role: "parent", limit: 100 }, opts),
  ]);

  const parents = users
    .filter((user) => !user.banned)
    .map((user) => ({ id: user.id, label: `${user.name} (${user.email})` }));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/admin/students/${student.id}`}>
            <ArrowLeft className="mr-1 size-4" /> Profile
          </Link>
        </Button>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Guardians</h1>
          <p className="text-sm text-muted-foreground">
            {student.firstName} {student.lastName} · {student.admissionNo}
          </p>
        </div>
      </div>

      <GuardianManager studentId={student.id} links={links} parents={parents} />
    </div>
  );
}
