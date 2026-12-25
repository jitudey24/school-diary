"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link2, Loader2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ApiError, apiDelete, apiPost } from "@/lib/api";
import type { GuardianLinkDTO } from "@/lib/types";
import { linkGuardianSchema, type LinkGuardianValues } from "@/lib/schemas";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type ParentOption = { id: string; label: string };

/**
 * Guardian link manager (FR-STU-05/06). Linking/unlinking changes live
 * scope: the NEXT parent request re-resolves links server-side (AC-1A #5).
 */
export function GuardianManager({
  studentId,
  links,
  parents,
}: {
  studentId: string;
  links: GuardianLinkDTO[];
  parents: ParentOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busyLink, setBusyLink] = useState(false);
  const [unlinkingId, setUnlinkingId] = useState<string | null>(null);

  const {
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof linkGuardianSchema>, unknown, LinkGuardianValues>({
    resolver: zodResolver(linkGuardianSchema),
    defaultValues: { userId: "", relation: "mother", isPrimary: false },
  });

  const relation = watch("relation");
  const isPrimary = watch("isPrimary");

  const onLink = async (values: LinkGuardianValues) => {
    setBusyLink(true);
    try {
      await apiPost(`/students/${studentId}/guardians`, values);
      toast.success("Guardian linked — the parent can now see this child.");
      reset();
      setOpen(false);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast.error("This guardian is already linked to the student.");
      } else if (error instanceof ApiError) {
        const fields = error.fieldErrors();
        toast.error(Object.values(fields)[0] ?? error.message);
      } else {
        toast.error("Linking failed. Try again.");
      }
    } finally {
      setBusyLink(false);
    }
  };

  const onUnlink = async (linkId: string, name: string) => {
    setUnlinkingId(linkId);
    try {
      await apiDelete(`/students/${studentId}/guardians/${linkId}`);
      toast.success(`${name} unlinked — access removed on the next request.`);
      router.refresh();
    } catch {
      toast.error("Unlink failed. Try again.");
    } finally {
      setUnlinkingId(null);
    }
  };

  const activeLinks = links.filter((link) => link.status === "active");
  const revokedLinks = links.filter((link) => link.status !== "active");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Guardians</h2>
          <p className="text-sm text-muted-foreground">
            Parents linked here can only read this child&apos;s data (BR-01).
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Link2 className="mr-1 size-4" /> Link guardian
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Link a guardian</DialogTitle>
              <DialogDescription>
                Pick a user with the parent role and the relation.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit(onLink)} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label>Parent user *</Label>
                <Select
                  value={watch("userId") || undefined}
                  onValueChange={(value) => setValue("userId", value)}
                >
                  <SelectTrigger aria-label="Parent user">
                    <SelectValue placeholder="Choose a parent…" />
                  </SelectTrigger>
                  <SelectContent>
                    {parents.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.userId ? (
                  <p className="text-sm text-destructive">{errors.userId.message}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label>Relation *</Label>
                <Select
                  value={relation}
                  onValueChange={(value) =>
                    setValue("relation", value as LinkGuardianValues["relation"])
                  }
                >
                  <SelectTrigger aria-label="Relation">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="father">Father</SelectItem>
                    <SelectItem value="mother">Mother</SelectItem>
                    <SelectItem value="guardian">Guardian</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {errors.relation ? (
                  <p className="text-sm text-destructive">{errors.relation.message}</p>
                ) : null}
              </div>

              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={isPrimary}
                  onCheckedChange={(checked) => setValue("isPrimary", checked === true)}
                />
                Primary guardian
              </label>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busyLink}>
                  {busyLink ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                  Link
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {links.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          No guardians linked yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Relation</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeLinks.map((link) => (
                <TableRow key={link.linkId}>
                  <td className="font-medium">
                    {link.name || "—"}
                    {link.isPrimary ? (
                      <span className="ml-2 text-xs text-muted-foreground">(primary)</span>
                    ) : null}
                  </td>
                  <td className="text-muted-foreground">{link.email}</td>
                  <td className="capitalize">{link.relation}</td>
                  <td>
                    <StatusBadge status={link.status} />
                  </td>
                  <td className="text-right">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => onUnlink(link.linkId, link.name || "Guardian")}
                      disabled={unlinkingId === link.linkId}
                      aria-label={`Unlink ${link.name}`}
                    >
                      {unlinkingId === link.linkId ? (
                        <Loader2 className="mr-1 size-4 animate-spin" />
                      ) : (
                        <Unlink className="mr-1 size-4" />
                      )}
                      Unlink
                    </Button>
                  </td>
                </TableRow>
              ))}
              {revokedLinks.map((link) => (
                <TableRow key={link.linkId} className="opacity-60">
                  <td className="font-medium">{link.name || "—"}</td>
                  <td className="text-muted-foreground">{link.email}</td>
                  <td className="capitalize">{link.relation}</td>
                  <td>
                    <StatusBadge status={link.status} />
                  </td>
                  <td className="text-right text-xs text-muted-foreground">
                    revoked {link.revokedAt?.slice(0, 10)}
                  </td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
