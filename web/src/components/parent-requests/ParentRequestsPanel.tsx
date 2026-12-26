"use client";

import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";

type ParentRequest = {
  id: string; name: string; email: string; phone: string; relation: string;
  studentName: string; admissionNo: string; createdAt: string;
};

export function ParentRequestsPanel() {
  const [rows, setRows] = useState<ParentRequest[]>([]);
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try { setRows((await apiGet<ParentRequest[]>("/admin/parent-registration-requests")).data); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load requests."); }
  }
  useEffect(() => { void load(); }, []);

  async function approve(id: string) {
    const password = passwords[id] ?? "";
    if (password.length < 8) { setError("Set a password with at least 8 characters."); return; }
    setBusy(id); setError(""); setNotice("");
    try {
      await apiPost(`/admin/parent-registration-requests/${id}/approve`, { password });
      setNotice("Parent account created and linked. Share the password only with the verified guardian through a secure channel.");
      setPasswords((old) => ({ ...old, [id]: "" }));
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Approval failed."); }
    finally { setBusy(""); }
  }
  async function reject(id: string) {
    if (!window.confirm("Reject this parent registration request?")) return;
    setBusy(id); setError(""); setNotice("");
    try { await apiPost(`/admin/parent-registration-requests/${id}/reject`, {}); setNotice("Request rejected."); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Rejection failed."); }
    finally { setBusy(""); }
  }

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="rounded-md bg-primary/10 p-3 text-sm">{notice}</p> : null}
      {rows.length === 0 ? <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">No pending parent requests.</div> : rows.map((row) => (
        <article key={row.id} className="rounded-lg border bg-card p-4">
          <div className="flex flex-wrap justify-between gap-2">
            <div><h2 className="font-semibold">{row.name}</h2><p className="text-sm text-muted-foreground">{row.email} · {row.phone}</p></div>
            <span className="text-xs text-muted-foreground">{new Date(row.createdAt).toLocaleDateString()}</span>
          </div>
          <p className="mt-3 text-sm">Relationship: <strong className="capitalize">{row.relation}</strong></p>
          <p className="text-sm">Student: <strong>{row.studentName || "Student record unavailable"}</strong> ({row.admissionNo || "No admission number"})</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input type="password" minLength={8} autoComplete="new-password" aria-label={`Initial password for ${row.name}`} placeholder="Set initial password (8+ chars)" value={passwords[row.id] ?? ""} onChange={(e) => setPasswords((old) => ({ ...old, [row.id]: e.target.value }))} className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm" />
            <button disabled={busy === row.id} onClick={() => void approve(row.id)} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Approve & create account</button>
            <button disabled={busy === row.id} onClick={() => void reject(row.id)} className="rounded-md border px-4 py-2 text-sm disabled:opacity-50">Reject</button>
          </div>
        </article>
      ))}
    </div>
  );
}
