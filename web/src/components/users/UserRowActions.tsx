"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiDelete, apiPost } from "@/lib/api";

/**
 * Deactivate (ban) / reactivate a user — session revocation + sign-in block
 * happen server-side; this only triggers and refreshes (docs/06 §3).
 */
export function UserRowActions({ userId, banned }: { userId: string; banned: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      if (banned) {
        await apiPost(`/users/${userId}/activate`);
        toast.success("Account reactivated — sign-in restored.");
      } else {
        await apiDelete(`/users/${userId}`);
        toast.success("Account deactivated — sessions revoked.");
      }
      router.refresh();
    } catch {
      toast.error("Action failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      variant={banned ? "outline" : "destructive"}
      size="sm"
      onClick={toggle}
      disabled={busy}
      aria-label={banned ? "Reactivate account" : "Deactivate account"}
    >
      {busy ? <Loader2 className="mr-1 size-4 animate-spin" /> : null}
      {banned ? "Reactivate" : "Deactivate"}
    </Button>
  );
}
