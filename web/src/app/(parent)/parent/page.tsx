import { headers } from "next/headers";
import { apiGet } from "@/lib/api";
import type { StudentDTO } from "@/lib/types";
import { ChildCards } from "@/components/dashboard/ChildCards";

export const metadata = { title: "Parent dashboard · School Diary" };

/**
 * FR-DSH-05 — per-child cards. The API returns ONLY linked children
 * (BR-01); an unlinked ID typed into the URL 403s at the API (cosmetic
 * navigation only, docs/07 §2).
 */
export default async function ParentDashboard() {
  const cookie = (await headers()).get("cookie");
  const { data: children } = await apiGet<StudentDTO[]>("/students", { limit: 50 }, { cookie });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Your children</h1>
        <p className="text-sm text-muted-foreground">
          Only children linked to your account are shown — the API enforces this.
        </p>
      </div>

      <ChildCards>{children}</ChildCards>
    </div>
  );
}
