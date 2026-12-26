"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Baby,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  School,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { hasCapability } from "@/lib/capabilities";
import { ROLE_HOME, type MeDTO, type Role } from "@/lib/types";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

type NavItem = { label: string; href: string; icon: LucideIcon; capability?: string };

/** Route map per role (docs/07 §2). `capability` gates are COSMETIC (BR-01). */
const NAV: Record<Role, NavItem[]> = {
  admin: [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    {
      label: "Students",
      href: "/admin/students",
      icon: GraduationCap,
      capability: "students:read:all",
    },
    { label: "Classes", href: "/admin/classes", icon: School, capability: "classes:read" },
    { label: "Teachers", href: "/admin/teachers", icon: UserCog, capability: "teachers:read" },
    { label: "Users", href: "/admin/users", icon: Users, capability: "users:manage" },
    { label: "Parent requests", href: "/admin/parent-requests", icon: Baby, capability: "users:manage" },
    { label: "Audit logs", href: "/admin/audit-logs", icon: ScrollText, capability: "audit:read" },
  ],
  teacher: [{ label: "Dashboard", href: "/teacher", icon: LayoutDashboard }],
  student: [{ label: "Dashboard", href: "/student", icon: LayoutDashboard }],
  parent: [
    { label: "Dashboard", href: "/parent", icon: LayoutDashboard },
    { label: "My children", href: "/parent/children", icon: Baby },
  ],
  coordinator: [
    { label: "Dashboard", href: "/coordinator", icon: LayoutDashboard },
    {
      label: "Roster",
      href: "/coordinator/students",
      icon: GraduationCap,
      capability: "students:read:roster",
    },
  ],
};

function NavLinks({ me, onNavigate }: { me: MeDTO; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = NAV[me.role as Role] ?? [];

  return (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {items
        .filter((item) => !item.capability || hasCapability(me.role, item.capability))
        .map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== ROLE_HOME[me.role as Role] && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {item.label}
            </Link>
          );
        })}
    </nav>
  );
}

function Brand() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 px-3 py-2 text-base font-semibold tracking-tight"
    >
      <span className="flex size-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
        SD
      </span>
      School Diary
    </Link>
  );
}

function UserMenu({ me }: { me: MeDTO }) {
  const router = useRouter();
  const initials = me.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const signOut = async () => {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2 pl-1" aria-label="Account menu">
          <Avatar className="size-7">
            <AvatarFallback className="text-xs">{initials || "?"}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-32 truncate text-sm md:inline">{me.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">{me.email}</DropdownMenuLabel>
        <DropdownMenuLabel className="text-xs font-normal capitalize text-muted-foreground">
          {me.role}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut}>
          <LogOut className="mr-2 size-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Sidebar + topbar frame (docs/07 §3 `AppShell`).
 * Responsive: fixed sidebar ≥ lg, drawer below.
 */
export function AppShell({ me, children }: { me: MeDTO; children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <AuthProvider me={me}>
      <div className="flex min-h-screen w-full">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-card lg:flex">
          <div className="border-b py-2">
            <Brand />
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <NavLinks me={me} />
          </div>
        </aside>

        {/* Mobile drawer */}
        {drawerOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setDrawerOpen(false)}
              aria-hidden
            />
            <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-card shadow-xl">
              <div className="flex items-center justify-between border-b py-2 pr-2">
                <Brand />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                >
                  <X className="size-4" />
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto p-3">
                <NavLinks me={me} onNavigate={() => setDrawerOpen(false)} />
              </div>
            </aside>
          </div>
        ) : null}

        {/* Main column */}
        <div className="flex w-full flex-col lg:pl-60">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="size-5" />
            </Button>
            <span className="text-sm text-muted-foreground capitalize">{me.role} workspace</span>
            <UserMenu me={me} />
          </header>
          <main className="flex-1 p-4 md:p-6">{children}</main>
        </div>
      </div>
    </AuthProvider>
  );
}
