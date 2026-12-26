import Link from "next/link";
import {
  ArrowRight, BookOpenCheck, CalendarCheck, CheckCircle2, GraduationCap,
  HeartHandshake, LayoutDashboard, ShieldCheck, UsersRound, ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "School Diary | A clearer view of every school day",
  description: "A connected school diary for administrators, teachers, students, and parents.",
};

// This route is public and intentionally does not read a session or redirect.
export const instant = false;

const features = [
  { icon: BookOpenCheck, title: "Daily class diary", description: "Keep lessons, class notes, and important updates together so everyone stays informed." },
  { icon: CalendarCheck, title: "Attendance tracking", description: "Make daily attendance easier to record, review, and follow up." },
  { icon: ClipboardList, title: "Leave management", description: "Submit and review leave requests through a clear, organized process." },
  { icon: UsersRound, title: "Student records", description: "Keep student, class, and guardian information organized in one place." },
];

const audiences = [
  { icon: LayoutDashboard, role: "Administrators", detail: "Manage school records, people, classes, and daily operations." },
  { icon: GraduationCap, role: "Teachers", detail: "Record attendance and share useful updates with your classes." },
  { icon: BookOpenCheck, role: "Students", detail: "Stay up to date with class diaries and school information." },
  { icon: HeartHandshake, role: "Parents & guardians", detail: "Follow your own child's school updates with confidence." },
];

const steps = [
  { number: "01", title: "Your school sets up access", detail: "An administrator creates accounts and assigns the right role." },
  { number: "02", title: "Sign in securely", detail: "Each person signs in with the account provided by the school." },
  { number: "03", title: "See what matters", detail: "Your dashboard and information are based on your role and access." },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#142B3B]/95 text-white backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#20B8A5] text-sm font-black text-[#142B3B]">SD</span>
            <span className="text-lg font-semibold tracking-tight">School Diary</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Button asChild variant="ghost" className="text-white hover:bg-white/10 hover:text-white">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild className="bg-[#20B8A5] font-semibold text-[#142B3B] hover:bg-[#42cbbb]">
              <Link href="/register">Get access <ArrowRight className="ml-1 size-4" /></Link>
            </Button>
          </div>
        </nav>
      </header>

      <section className="relative isolate bg-[#142B3B] text-white">
        <div className="pointer-events-none absolute -right-32 -top-32 size-[30rem] rounded-full bg-[#20B8A5]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 left-1/4 size-[24rem] rounded-full bg-[#E9A66B]/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 md:grid-cols-[1.05fr_.95fr] md:py-28">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#20B8A5]/30 bg-[#20B8A5]/10 px-4 py-2 text-sm text-[#9be8dd]">
              <span className="size-2 rounded-full bg-[#20B8A5]" />
              One connected school community
            </div>
            <div className="space-y-5">
              <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                A clearer view of <span className="text-[#55D4C3]">every school day.</span>
              </h1>
              <p className="max-w-xl text-base leading-8 text-slate-300 sm:text-lg">
                Bring school updates, class diaries, attendance, and people together in one calm, organized space.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 bg-[#20B8A5] px-6 font-semibold text-[#142B3B] hover:bg-[#42cbbb]">
                <Link href="/login">Sign in to your account <ArrowRight className="ml-2 size-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 border-white/25 bg-white/5 px-6 text-white hover:bg-white/10 hover:text-white">
                <Link href="#features">Explore features</Link>
              </Button>
            </div>
            <p className="flex items-center gap-2 text-sm text-slate-400">
              <ShieldCheck className="size-4 text-[#55D4C3]" />
              Secure, role-based access for your school community.
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-5 rounded-[2rem] bg-[#20B8A5]/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-[1.7rem] border border-white/15 bg-[#F5F2E9] p-4 text-[#142B3B] shadow-2xl sm:p-6">
              <div className="flex items-center justify-between border-b border-[#142B3B]/10 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#527080]">School overview</p>
                  <h2 className="mt-1 text-xl font-bold">Good morning!</h2>
                </div>
                <span className="rounded-xl bg-[#D9F3EC] p-3 text-[#168f82]"><GraduationCap className="size-6" /></span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white p-4 shadow-sm">
                  <span className="mb-3 inline-flex rounded-lg bg-[#D9F3EC] p-2 text-[#168f82]"><CalendarCheck className="size-5" /></span>
                  <p className="text-sm text-[#527080]">Attendance</p>
                  <p className="mt-1 text-lg font-bold">Daily records</p>
                </div>
                <div className="rounded-2xl bg-white p-4 shadow-sm">
                  <span className="mb-3 inline-flex rounded-lg bg-[#FCEBDD] p-2 text-[#B8733F]"><BookOpenCheck className="size-5" /></span>
                  <p className="text-sm text-[#527080]">Class diary</p>
                  <p className="mt-1 text-lg font-bold">Lesson updates</p>
                </div>
              </div>
              <div className="mt-3 rounded-2xl bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-semibold">A more connected day</p>
                  <span className="rounded-full bg-[#D9F3EC] px-2.5 py-1 text-xs font-semibold text-[#168f82]">Organized</span>
                </div>
                {["School updates in one place", "Information by user role", "A simpler daily routine"].map((item) => (
                  <p key={item} className="flex items-center gap-2 py-2 text-sm text-[#527080]">
                    <CheckCircle2 className="size-4 text-[#20A995]" /> {item}
                  </p>
                ))}
              </div>
              <p className="mt-4 text-center text-xs text-[#71838A]">A simple workspace for the whole school</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-24 bg-[#F5F2E9] px-5 py-20 sm:px-8 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[.2em] text-[#168f82]">What you can do</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#142B3B] sm:text-4xl">The essentials, all in one place.</h2>
            <p className="mt-4 leading-7 text-[#627780]">Less time chasing updates. More time focused on learning and the school day.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, description }, index) => (
              <article key={title} className="group rounded-2xl border border-[#142B3B]/8 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg">
                <span className={`mb-5 inline-flex rounded-xl p-3 ${index % 2 === 0 ? "bg-[#D9F3EC] text-[#168f82]" : "bg-[#FCEBDD] text-[#B8733F]"}`}>
                  <Icon className="size-6" />
                </span>
                <h3 className="text-lg font-bold text-[#142B3B]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#627780]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-20 sm:px-8 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[.2em] text-[#168f82]">Made for your community</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#142B3B] sm:text-4xl">Everyone has a place here.</h2>
            <p className="mt-4 leading-7 text-[#627780]">Each role gets the tools and information relevant to them, with access managed securely.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {audiences.map(({ icon: Icon, role, detail }) => (
              <article key={role} className="rounded-2xl border border-[#142B3B]/10 bg-[#FBFAF6] p-6">
                <span className="mb-5 inline-flex rounded-xl bg-[#142B3B] p-3 text-[#55D4C3]"><Icon className="size-6" /></span>
                <h3 className="font-bold text-[#142B3B]">{role}</h3>
                <p className="mt-2 text-sm leading-6 text-[#627780]">{detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#D9F3EC] px-5 py-20 sm:px-8 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[.2em] text-[#168f82]">Simple by design</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#142B3B] sm:text-4xl">Get started in three steps.</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {steps.map((step) => (
              <article key={step.number} className="rounded-2xl border border-[#168f82]/15 bg-white/80 p-7">
                <p className="text-sm font-black tracking-[.2em] text-[#20A995]">{step.number}</p>
                <h3 className="mt-4 text-xl font-bold text-[#142B3B]">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#627780]">{step.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#142B3B] px-5 py-16 text-white sm:px-8 md:py-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-3xl border border-white/10 bg-white/[.04] p-8 sm:p-10 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[.2em] text-[#55D4C3]">Your school, more connected</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Ready to make each school day clearer?</h2>
            <p className="mt-4 leading-7 text-slate-300">Ask your school administrator for an account, then sign in to your personal workspace.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Button asChild size="lg" className="bg-[#20B8A5] px-6 font-semibold text-[#142B3B] hover:bg-[#42cbbb]">
              <Link href="/register">Get account access <ArrowRight className="ml-2 size-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/25 bg-white/5 text-white hover:bg-white/10 hover:text-white">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="bg-[#102330] px-5 py-8 text-slate-300 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" className="flex items-center gap-3 font-semibold text-white">
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#20B8A5] text-xs font-black text-[#142B3B]">SD</span>
            School Diary
          </Link>
          <p className="text-sm text-slate-400">A simpler way to stay connected to the school day.</p>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} School Diary</p>
        </div>
      </footer>
    </main>
  );
}
