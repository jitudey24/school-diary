import { Badge } from "@/components/ui/badge";

const TONES: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  active: "default",
  archived: "secondary",
  inactive: "secondary",
  revoked: "destructive",
  banned: "destructive",
};

/** Status pill shared by students/users/lists (docs/07 §3 common/). */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={TONES[status] ?? "outline"} className="capitalize">
      {status}
    </Badge>
  );
}
