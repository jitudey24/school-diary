"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiPost } from "@/lib/api";

/**
 * FR-STU-02 soft delete — POST /students/:id/archive. The student leaves
 * active rosters but stays in history (server-side behaviour).
 */
export function StudentArchiveButton({ studentId, name }: { studentId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const archive = async () => {
    setBusy(true);
    try {
      await apiPost(`/students/${studentId}/archive`);
      toast.success(`${name} archived — removed from active rosters.`);
      setOpen(false);
      router.push("/admin/students");
      router.refresh();
    } catch {
      toast.error("Archive failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Archive className="mr-1 size-4" /> Archive
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Archive {name}?</DialogTitle>
            <DialogDescription>
              The student disappears from active rosters but remains in history. This can only be
              undone by an administrator reactivating the record.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={archive} disabled={busy}>
              Archive student
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
