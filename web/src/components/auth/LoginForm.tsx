"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { apiGet } from "@/lib/api";
import { ROLE_HOME, type MeDTO } from "@/lib/types";
import { loginSchema, type LoginValues } from "@/lib/schemas";

/**
 * Email + password sign-in (FR-AUTH-01). Posts to the REAL Better Auth
 * endpoint; on success routes by the role OUR API reports (`GET /me`) —
 * the role check is cosmetic, Express remains authoritative.
 */
export function LoginForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    const { error } = await authClient.signIn.email({
      email: values.email,
      password: values.password,
    });

    if (error) {
      const message =
        error.status === 429
          ? "Too many attempts — please wait a few minutes and try again."
          : (error.message ?? "Sign-in failed. Check your email and password.");
      setFormError(message);
      return;
    }

    try {
      const me = (await apiGet<MeDTO>("/me")).data;
      router.push(ROLE_HOME[me.role as keyof typeof ROLE_HOME] ?? "/");
    } catch {
      setFormError("Signed in, but loading your profile failed. Refresh and try again.");
    }
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@school.edu"
          {...register("email")}
        />
        {errors.email ? <p className="text-sm text-destructive">{errors.email.message}</p> : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          {...register("password")}
        />
        {errors.password ? (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        ) : null}
      </div>

      {formError ? (
        <p
          className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {formError}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
        Sign in
      </Button>
    </form>
  );
}
