"use client";

import { useAuth } from "@/lib/store";
import { getToken } from "@/lib/api";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, initialized, init } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!initialized) {
      if (getToken()) void init();
      else router.replace("/login");
    }
  }, [initialized, init, router]);

  useEffect(() => {
    if (initialized && !user) router.replace("/login");
  }, [initialized, user, router]);

  if (!initialized || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-ink-300" />
      </div>
    );
  }

  return <>{children}</>;
}
