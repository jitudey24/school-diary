import Link from "next/link";
import { ArrowLeft, ShieldCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Get access · School Diary" };

/**
 * Self-signup is intentionally disabled (FR-AUTH-01 / Q-01).
 * School administrators provision accounts to protect student information.
 */
export default function RegisterPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 p-4">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">SD</span>
        <span className="text-lg font-semibold">School Diary</span>
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <UserPlus className="size-6" />
          </div>
          <CardTitle>Get your School Diary account</CardTitle>
          <CardDescription>
            Accounts are created by your school administrator. Public self-registration is not available.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-lg border bg-muted/40 p-4">
            <div className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
              <div className="space-y-1">
                <p className="text-sm font-medium">Why is registration managed by the school?</p>
                <p className="text-sm text-muted-foreground">
                  This helps protect student records and ensures each account receives the correct role and access.
                </p>
              </div>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Contact your school office or administrator to request an account. They will provide your sign-in details.
          </p>
          <Button asChild className="w-full">
            <Link href="/login">Go to sign in</Link>
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link href="/"><ArrowLeft className="mr-2 size-4" /> Back to home</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
