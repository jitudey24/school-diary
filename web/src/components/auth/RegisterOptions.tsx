"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { apiPost } from "@/lib/api";

type Mode = "student" | "parent";
const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";
const labelClass = "mb-1 block text-sm font-medium";

export function RegisterOptions() {
  const [mode, setMode] = useState<Mode>("student");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  async function submitStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "");
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const result = await authClient.signUp.email({ name, email, password });
    setBusy(false);
    if (result.error) { setError(result.error.message ?? "Could not create your account."); return; }
    setMessage("Student account created. You can now sign in.");
    router.push("/login");
  }

  async function submitParent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiPost<{ status: string; message: string }>("/parent-registration-requests", {
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        phone: String(form.get("phone") ?? ""),
        relation: String(form.get("relation") ?? "guardian"),
        studentId: String(form.get("studentId") ?? ""),
      });
      setMessage(result.data.message);
      (event.currentTarget as HTMLFormElement).reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your request.");
    } finally { setBusy(false); }
  }

  return (
    <section className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <p className="text-sm font-medium text-primary">SCHOOL DIARY</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-1 text-sm text-muted-foreground">Students can register directly. Parent access requires school approval.</p>
      </div>
      <div className="mb-6 grid grid-cols-2 rounded-lg bg-muted p-1">
        <button type="button" onClick={() => {setMode("student");setMessage("");setError("");}} className={`rounded-md px-3 py-2 text-sm font-medium ${mode === "student" ? "bg-background shadow" : "text-muted-foreground"}`}>Student</button>
        <button type="button" onClick={() => {setMode("parent");setMessage("");setError("");}} className={`rounded-md px-3 py-2 text-sm font-medium ${mode === "parent" ? "bg-background shadow" : "text-muted-foreground"}`}>Parent / Guardian</button>
      </div>
      {mode === "student" ? (
        <form onSubmit={submitStudent} className="space-y-4">
          <div><label className={labelClass} htmlFor="student-name">Full name</label><input className={fieldClass} id="student-name" name="name" required minLength={2} maxLength={120} /></div>
          <div><label className={labelClass} htmlFor="student-email">Email</label><input className={fieldClass} id="student-email" name="email" type="email" required autoComplete="email" /></div>
          <div><label className={labelClass} htmlFor="student-password">Password</label><input className={fieldClass} id="student-password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></div>
          <button disabled={busy} className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{busy ? "Creating account…" : "Create student account"}</button>
        </form>
      ) : (
        <form onSubmit={submitParent} className="space-y-4">
          <div><label className={labelClass} htmlFor="parent-name">Parent / guardian name</label><input className={fieldClass} id="parent-name" name="name" required minLength={2} maxLength={120} /></div>
          <div><label className={labelClass} htmlFor="parent-email">Email</label><input className={fieldClass} id="parent-email" name="email" type="email" required /></div>
          <div><label className={labelClass} htmlFor="parent-phone">Phone</label><input className={fieldClass} id="parent-phone" name="phone" type="tel" required minLength={7} maxLength={32} /></div>
          <div><label className={labelClass} htmlFor="parent-relation">Relationship</label><select className={fieldClass} id="parent-relation" name="relation"><option value="father">Father</option><option value="mother">Mother</option><option value="guardian">Guardian</option><option value="other">Other</option></select></div>
          <div><label className={labelClass} htmlFor="parent-student-id">Student ID / Admission No.</label><input className={fieldClass} id="parent-student-id" name="studentId" required /></div>
          <p className="text-xs text-muted-foreground">Your request stays pending until the school verifies your relationship. This form does not create a login account.</p>
          <button disabled={busy} className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{busy ? "Submitting…" : "Submit for school approval"}</button>
        </form>
      )}
      {error ? <p role="alert" className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
      {message ? <p role="status" className="mt-4 rounded-md bg-primary/10 p-3 text-sm">{message}</p> : null}
      <p className="mt-6 text-center text-sm text-muted-foreground">Already have an account? <Link className="font-medium text-primary hover:underline" href="/login">Sign in</Link></p>
    </section>
  );
}
