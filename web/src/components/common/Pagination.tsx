import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ListMeta } from "@/lib/api";

/**
 * Server-safe pagination controls — builds URLs from the current
 * searchParams so filters survive page changes (docs/07 §2 pattern).
 */
export function Pagination({
  meta,
  searchParams,
  basePath,
}: {
  meta: ListMeta | undefined;
  searchParams: Record<string, string | string[] | undefined>;
  basePath: string;
}) {
  if (!meta || meta.total <= meta.limit) return null;
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));
  const page = Math.min(Math.max(1, meta.page), totalPages);

  const hrefFor = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (typeof value === "string") params.set(key, value);
    }
    params.set("page", String(target));
    return `${basePath}?${params.toString()}`;
  };

  return (
    <div className="flex items-center justify-between gap-4 pt-4 text-sm text-muted-foreground">
      <span>
        Page {page} of {totalPages} · {meta.total} total
      </span>
      <div className="flex gap-2">
        <Button asChild variant="outline" size="sm" disabled={page <= 1}>
          <Link href={page <= 1 ? "#" : hrefFor(page - 1)} aria-disabled={page <= 1}>
            <ChevronLeft className="mr-1 size-4" /> Prev
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm" disabled={page >= totalPages}>
          <Link
            href={page >= totalPages ? "#" : hrefFor(page + 1)}
            aria-disabled={page >= totalPages}
          >
            Next <ChevronRight className="ml-1 size-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
