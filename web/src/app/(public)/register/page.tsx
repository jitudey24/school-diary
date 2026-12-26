import { RegisterOptions } from "@/components/auth/RegisterOptions";

export const metadata = { title: "Register · School Diary" };

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <RegisterOptions />
    </main>
  );
}
