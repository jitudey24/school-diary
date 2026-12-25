"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { z } from "zod";
import { ApiError, apiPost } from "@/lib/api";
import { createStudentSchema, type CreateStudentValues } from "@/lib/schemas";

export type SectionOption = { id: string; label: string };
export type UserOption = { id: string; label: string };

/**
 * Create-student form (FR-STU-01) — POST /students. Server errors
 * (409 admissionNo, 422 section) map into the fields / error box.
 */
export function StudentForm({
  sections,
  users,
}: {
  sections: SectionOption[];
  users: UserOption[];
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof createStudentSchema>, unknown, CreateStudentValues>({
    resolver: zodResolver(createStudentSchema),
    defaultValues: {
      admissionNo: "",
      firstName: "",
      lastName: "",
      dob: "",
      gender: "",
      currentSectionId: "",
      academicYear: "",
      phone: "",
      address: "",
      userId: "",
    },
  });

  const sectionId = watch("currentSectionId");
  const gender = watch("gender");
  const userId = watch("userId");

  const onSubmit = async (values: CreateStudentValues) => {
    try {
      await apiPost("/students", values);
      toast.success(`Student "${values.firstName} ${values.lastName}" created`);
      router.push("/admin/students");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast.error("A student with this admission number already exists.");
      } else if (error instanceof ApiError) {
        const fields = error.fieldErrors();
        toast.error(Object.values(fields)[0] ?? error.message);
      } else {
        toast.error("Something went wrong. Try again.");
      }
    }
  };

  const fieldError = (name: keyof CreateStudentValues) =>
    errors[name] ? <p className="text-sm text-destructive">{errors[name]?.message}</p> : null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="admissionNo">Admission number *</Label>
          <Input id="admissionNo" placeholder="2026-0001" {...register("admissionNo")} />
          {fieldError("admissionNo")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="academicYear">Academic year</Label>
          <Input id="academicYear" placeholder="2026-2027" {...register("academicYear")} />
          {fieldError("academicYear")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="firstName">First name *</Label>
          <Input id="firstName" {...register("firstName")} />
          {fieldError("firstName")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastName">Last name *</Label>
          <Input id="lastName" {...register("lastName")} />
          {fieldError("lastName")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="dob">Date of birth</Label>
          <Input id="dob" type="date" {...register("dob")} />
          {fieldError("dob")}
        </div>
        <div className="space-y-2">
          <Label>Gender</Label>
          <Select
            value={String(gender ?? "") || "__none__"}
            onValueChange={(value) =>
              setValue(
                "gender",
                value === "__none__" ? "" : (value as CreateStudentValues["gender"]),
              )
            }
          >
            <SelectTrigger aria-label="Gender">
              <SelectValue placeholder="Not specified" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Not specified</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          {fieldError("gender")}
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label>Class section *</Label>
          <Select value={sectionId} onValueChange={(value) => setValue("currentSectionId", value)}>
            <SelectTrigger aria-label="Class section">
              <SelectValue placeholder="Pick a section…" />
            </SelectTrigger>
            <SelectContent>
              {sections.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldError("currentSectionId")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" placeholder="+91…" {...register("phone")} />
          {fieldError("phone")}
        </div>
        <div className="space-y-2">
          <Label>Linked login account (optional)</Label>
          <Select
            value={String(userId ?? "") || "__none__"}
            onValueChange={(value) => setValue("userId", value === "__none__" ? "" : value)}
          >
            <SelectTrigger aria-label="Linked login account">
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">None</SelectItem>
              {users.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldError("userId")}
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="address">Address</Label>
          <Input id="address" {...register("address")} />
          {fieldError("address")}
        </div>
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
          Create student
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
