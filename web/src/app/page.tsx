import Link from "next/link";
import { ArrowRight, BookOpenCheck, CalendarCheck, GraduationCap, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "School Diary | Your school, connected",
  description: "A simple digital diary connecting schools, teachers, students, and parents.",
};

/** Public landing page. Protected dashboards remain under their role routes. */
export default function Home() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3 font-semibold tracking-tight">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">SD</span>
            <span className="text-lg">School Diary</span>
          </Link>
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost"><Link href="/login">Sign in</Link></Button>
            <Button asChild><Link href="/register">Get started</Link></Button>
          </div>
        </nav>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 md:grid-cols-2 md:py-28">
        <div className="space-y-7">
          <p className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm text-muted-foreground">
            <span className="size-2 rounded-full bg-emerald-500" />
            One connected school community
          </p>
          <div className="space-y-5">
            <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Every school day, <span className="text-primary">in one place.</span>
            </h1>
            <p className="max-w-xl text-lg leading-8 text-muted-foreground">
              Keep daily diaries, attendance, and school updates connected.
              Give teachers, students, and parents a clearer view of the school day.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/login">Sign in to your account <ArrowRight className="ml-2 size-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/register">How to get access</Link>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">Accounts are securely created by your school administrator.</p>
        </div>

        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -inset-5 rounded-[2rem] bg-primary/5 blur-2xl" />
          <div className="relative space-y-4 rounded-3xl border bg-card p-6 shadow-xl sm:p-8">
            <div className="flex items-center justify-between border-b pb-5">
              <div>
                <p className="text-sm text-muted-foreground">Your school overview</p>
                <h2 className="mt-1 text-xl font-semibold">A better school day</h2>
              </div>
              <span className="rounded-xl bg-primary/10 p-3 text-primary"><GraduationCap className="size-6" /></span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-muted/60 p-5">
                <BookOpenCheck className="mb-4 size-6 text-primary" />
                <h3 className="font-semibold">Daily diary</h3>
                <p className="mt-1 text-sm text-muted-foreground">Lessons and class updates in one place.</p>
              </div>
              <div className="rounded-2xl bg-muted/60 p-5">
                <CalendarCheck className="mb-4 size-6 text-primary" />
                <h3 className="font-semibold">Attendance</h3>
                <p className="mt-1 text-sm text-muted-foreground">Clear attendance records for each day.</p>
              </div>
              <div className="rounded-2xl bg-muted/60 p-5 sm:col-span-2">
                <ShieldCheck className="mb-3 size-6 text-primary" />
                <h3 className="font-semibold">Privacy comes first</h3>
                <p className="mt-1 text-sm text-muted-foreground">Role-based access keeps school information available only to authorized accounts.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} School Diary</span>
          <span>Making school communication simpler.</span>
        </div>
      </footer>
    </main>
  );
}
