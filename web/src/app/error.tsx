"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/common/ErrorState";

/**
 * Route error boundary (app/error.tsx). Catches rethrown API failures
 * (e.g. 503 while the backend boots) so users get a retry instead of a
 * redirect loop. Production digests hide server messages; retry re-runs
 * the failed segment.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/40 p-4">
      <div className="w-full max-w-md">
        <ErrorState error={error} onRetry={reset} />
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => router.refresh()}>
          Refresh
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/login">Go to sign-in</Link>
        </Button>
      </div>
    </main>
  );
}
