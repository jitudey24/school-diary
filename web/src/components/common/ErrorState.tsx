"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";

/**
 * Error state for server/client fetches. 403 renders as a ForbiddenState —
 * never a silent swallow (docs/07 §4.1); the API already decided.
 */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const apiError = error instanceof ApiError ? error : null;
  const isForbidden = apiError?.status === 403;

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-10 text-center">
      <AlertTriangle className="size-8 text-destructive" aria-hidden />
      <div>
        <p className="text-sm font-medium">
          {isForbidden ? "You don't have access to this" : "Something went wrong"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {apiError?.message ?? (error instanceof Error ? error.message : "Unexpected error")}
        </p>
      </div>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="mr-2 size-4" /> Try again
        </Button>
      ) : null}
    </div>
  );
}
