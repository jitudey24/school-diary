"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loader2, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiPost } from "@/lib/api";
import type { ClassTreeDTO } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export type TeacherOption = { id: string; label: string };

/**
 * Class → section tree with inline creation dialogs (FR-CLS-01…07) and
 * teacher assignment (AC-1A duplicate tuple → friendly 409).
 */
export function ClassTreeManager({
  classes,
  teachers,
}: {
  classes: ClassTreeDTO[];
  teachers: TeacherOption[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const [classOpen, setClassOpen] = useState(false);
  const [sectionFor, setSectionFor] = useState<ClassTreeDTO | null>(null);
  const [assignFor, setAssignFor] = useState<{
    classId: ClassTreeDTO;
    sectionId: string;
    sectionName: string;
  } | null>(null);

  const [classForm, setClassForm] = useState({ name: "", academicYear: "2026-2027", order: "" });
  const [sectionForm, setSectionForm] = useState({ name: "", academicYear: "" });
  const [assignForm, setAssignForm] = useState({
    teacherId: "",
    subject: "",
    role: "subjectTeacher",
  });

  const showError = (error: unknown, fallback: string) => {
    if (error instanceof ApiError && error.status === 409)
      toast.error("That already exists (duplicate).");
    else if (error instanceof ApiError)
      toast.error(Object.values(error.fieldErrors())[0] ?? error.message);
    else toast.error(fallback);
  };

  const createClass = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await apiPost("/classes", {
        name: classForm.name,
        academicYear: classForm.academicYear,
        ...(classForm.order ? { order: Number(classForm.order) } : {}),
      });
      toast.success(`Class "${classForm.name}" created`);
      setClassOpen(false);
      setClassForm({ name: "", academicYear: "2026-2027", order: "" });
      router.refresh();
    } catch (error) {
      showError(error, "Creating the class failed.");
    } finally {
      setBusy(false);
    }
  };

  const createSection = async (event: FormEvent) => {
    if (!sectionFor) return;
    event.preventDefault();
    setBusy(true);
    try {
      await apiPost("/sections", {
        classId: sectionFor.id,
        name: sectionForm.name,
        ...(sectionForm.academicYear ? { academicYear: sectionForm.academicYear } : {}),
      });
      toast.success(`Section "${sectionForm.name}" created`);
      setSectionFor(null);
      setSectionForm({ name: "", academicYear: "" });
      router.refresh();
    } catch (error) {
      showError(error, "Creating the section failed.");
    } finally {
      setBusy(false);
    }
  };

  const createAssignment = async (event: FormEvent) => {
    if (!assignFor) return;
    event.preventDefault();
    setBusy(true);
    try {
      await apiPost("/teacher-assignments", {
        teacherId: assignForm.teacherId,
        sectionId: assignFor.sectionId,
        subject: assignForm.subject,
        role: assignForm.role,
      });
      toast.success("Teacher assigned");
      setAssignFor(null);
      setAssignForm({ teacherId: "", subject: "", role: "subjectTeacher" });
      router.refresh();
    } catch (error) {
      showError(error, "Assigning the teacher failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Classes & sections</h1>
          <p className="text-sm text-muted-foreground">Structure for the current academic year.</p>
        </div>
        <Button onClick={() => setClassOpen(true)}>
          <Plus className="mr-2 size-4" /> New class
        </Button>
      </div>

      {classes.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          No classes yet — create the first one.
        </p>
      ) : (
        <div className="space-y-4">
          {classes.map((cls) => (
            <div key={cls.id} className="rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold">{cls.name}</h2>
                  <Badge variant="outline">{cls.academicYear}</Badge>
                  <span className="text-xs text-muted-foreground">order {cls.order}</span>
                </div>
                <Button variant="outline" size="sm" onClick={() => setSectionFor(cls)}>
                  <Plus className="mr-1 size-4" /> Add section
                </Button>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {cls.sections.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No sections yet.</p>
                ) : (
                  cls.sections.map((section) => (
                    <div key={section.id} className="rounded-md border p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">Section {section.name}</span>
                        <Badge variant="secondary">{section.studentCount} students</Badge>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        Class teacher:{" "}
                        {section.classTeacher
                          ? `${section.classTeacher.firstName} ${section.classTeacher.lastName}`
                          : "—"}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2 h-7 px-2"
                        onClick={() =>
                          setAssignFor({
                            classId: cls,
                            sectionId: section.id,
                            sectionName: section.name,
                          })
                        }
                      >
                        <UserPlus className="mr-1 size-3.5" /> Assign teacher
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New class */}
      <Dialog open={classOpen} onOpenChange={setClassOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New class</DialogTitle>
            <DialogDescription>e.g. Grade 6 for the 2026-2027 year.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createClass} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="class-name">Name *</Label>
              <Input
                id="class-name"
                value={classForm.name}
                onChange={(e) => setClassForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="class-year">Academic year *</Label>
                <Input
                  id="class-year"
                  value={classForm.academicYear}
                  onChange={(e) => setClassForm((f) => ({ ...f, academicYear: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="class-order">Order</Label>
                <Input
                  id="class-order"
                  type="number"
                  min={0}
                  value={classForm.order}
                  onChange={(e) => setClassForm((f) => ({ ...f, order: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setClassOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                Create
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* New section */}
      <Dialog open={sectionFor !== null} onOpenChange={(open) => !open && setSectionFor(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New section</DialogTitle>
            <DialogDescription>Under {sectionFor?.name}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createSection} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="section-name">Section name *</Label>
              <Input
                id="section-name"
                placeholder="A"
                value={sectionForm.name}
                onChange={(e) => setSectionForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="section-year">Academic year (defaults to class year)</Label>
              <Input
                id="section-year"
                placeholder="2026-2027"
                value={sectionForm.academicYear}
                onChange={(e) => setSectionForm((f) => ({ ...f, academicYear: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSectionFor(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                Create
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign teacher */}
      <Dialog open={assignFor !== null} onOpenChange={(open) => !open && setAssignFor(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign teacher</DialogTitle>
            <DialogDescription>
              {assignFor ? `${assignFor.classId.name} · Section ${assignFor.sectionName}` : ""}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createAssignment} className="space-y-4">
            <div className="space-y-2">
              <Label>Teacher *</Label>
              <Select
                value={assignForm.teacherId || undefined}
                onValueChange={(v) => setAssignForm((f) => ({ ...f, teacherId: v }))}
              >
                <SelectTrigger aria-label="Teacher">
                  <SelectValue placeholder="Choose a teacher…" />
                </SelectTrigger>
                <SelectContent>
                  {teachers.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="assign-subject">Subject *</Label>
              <Input
                id="assign-subject"
                placeholder="Mathematics"
                value={assignForm.subject}
                onChange={(e) => setAssignForm((f) => ({ ...f, subject: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select
                value={assignForm.role}
                onValueChange={(v) => setAssignForm((f) => ({ ...f, role: v }))}
              >
                <SelectTrigger aria-label="Assignment role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="subjectTeacher">Subject teacher</SelectItem>
                  <SelectItem value="classTeacher">Class teacher</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAssignFor(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || !assignForm.teacherId}>
                {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                Assign
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
