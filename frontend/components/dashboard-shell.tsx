"use client";

import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/store";
import { Logo } from "@/components/ui/logo";
import {
  History,
  LayoutDashboard,
  LogOut,
  Sparkles,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/editor", label: "New Swap", icon: Wand2 },
  { href: "/history", label: "History", icon: History },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen bg-ink-50/40">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-ink-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-ink-200 px-6">
          <Link href="/dashboard">
            <Logo />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {nav.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-ink-900 text-white"
                    : "text-ink-600 hover:bg-ink-100",
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-ink-200 p-4">
          <div className="mb-3 rounded-lg bg-ink-50 p-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-ink-700">
              <Sparkles className="h-3.5 w-3.5 text-accent-500" />
              {user?.plan === "free" ? "Free plan" : `${user?.plan} plan`}
            </div>
            <p className="mt-1 text-xs text-ink-400">
              GPU-accelerated rendering ready
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink-800">
                {user?.full_name || "Account"}
              </p>
              <p className="truncate text-xs text-ink-400">{user?.email}</p>
            </div>
            <button
              onClick={() => {
                logout();
                router.replace("/login");
              }}
              className="rounded-lg p-2 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 lg:pl-64">
        {/* Mobile top nav */}
        <header className="flex h-16 items-center justify-between border-b border-ink-200 bg-white px-6 lg:hidden">
          <Logo />
          <div className="flex gap-1">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg p-2 text-ink-500 hover:bg-ink-100"
              >
                <item.icon className="h-5 w-5" />
              </Link>
            ))}
          </div>
        </header>
        <main className="container-page py-8">{children}</main>
      </div>
    </div>
  );
}
