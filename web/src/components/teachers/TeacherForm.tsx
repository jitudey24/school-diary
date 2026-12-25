"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ApiError, apiPost } from "@/lib/api";
import { createTeacherSchema, type CreateTeacherValues } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Create teacher + linked login user in one step (docs/06 §5). */
export function TeacherForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof createTeacherSchema>, unknown, CreateTeacherValues>({
    resolver: zodResolver(createTeacherSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      employeeId: "",
      phone: "",
      subjects: "",
      joiningDate: "",
    },
  });

  const onSubmit = async (values: CreateTeacherValues) => {
    try {
      await apiPost("/teachers", values);
      toast.success(`Teacher "${values.firstName} ${values.lastName}" created`);
      reset();
      setOpen(false);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast.error("A teacher with this employee ID or email already exists.");
      } else if (error instanceof ApiError) {
        toast.error(Object.values(error.fieldErrors())[0] ?? error.message);
      } else {
        toast.error("Creating the teacher failed.");
      }
    }
  };

  const fieldError = (name: keyof CreateTeacherValues) =>
    errors[name] ? <p className="text-sm text-destructive">{errors[name]?.message}</p> : null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 size-4" /> New teacher
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create teacher</DialogTitle>
          <DialogDescription>
            Creates the teacher record and the linked login account together.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="t-first">First name *</Label>
              <Input id="t-first" {...register("firstName")} />
              {fieldError("firstName")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-last">Last name *</Label>
              <Input id="t-last" {...register("lastName")} />
              {fieldError("lastName")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-email">Email *</Label>
              <Input id="t-email" type="email" {...register("email")} />
              {fieldError("email")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-employee">Employee ID *</Label>
              <Input id="t-employee" placeholder="SD-T003" {...register("employeeId")} />
              {fieldError("employeeId")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-password">Initial password *</Label>
              <Input
                id="t-password"
                type="password"
                autoComplete="new-password"
                {...register("password")}
              />
              {fieldError("password")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-phone">Phone</Label>
              <Input id="t-phone" {...register("phone")} />
              {fieldError("phone")}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="t-subjects">Subjects * (comma separated)</Label>
              <Input id="t-subjects" placeholder="Mathematics, Science" {...register("subjects")} />
              {fieldError("subjects")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-joining">Joining date</Label>
              <Input id="t-joining" type="date" {...register("joiningDate")} />
              {fieldError("joiningDate")}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Create
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
