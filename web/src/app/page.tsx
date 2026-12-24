import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">School Diary</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Phase 0 foundation — documentation and project setup only.
        </p>
      </div>
      <div className="flex gap-3">
        <Button>shadcn/ui is ready</Button>
        <Button variant="outline">Next.js + Tailwind</Button>
      </div>
    </main>
  );
}
