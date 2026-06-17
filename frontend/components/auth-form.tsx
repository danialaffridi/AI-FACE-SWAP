"use client";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { useAuth } from "@/lib/store";
import { ApiError } from "@/lib/api";
import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { login, register, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isRegister = mode === "register";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (isRegister) await register(email, password, fullName || undefined);
      else await login(email, password);
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Something went wrong",
      );
    }
  };

  return (
    <div className="flex min-h-screen">
      <div className="flex flex-1 flex-col justify-center px-6 py-12 lg:px-20">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/">
            <Logo />
          </Link>
          <h1 className="mt-10 text-2xl font-semibold tracking-tight text-ink-950">
            {isRegister ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            {isRegister
              ? "Start rendering realistic face swaps in minutes."
              : "Sign in to continue to your studio."}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {isRegister && (
              <div>
                <label className="label">Full name</label>
                <input
                  className="input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                />
              </div>
            )}
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                required
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
              />
            </div>
            <div>
              <label className="label">Password</label>
              <input
                type="password"
                required
                minLength={8}
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              {isRegister && (
                <p className="mt-1.5 text-xs text-ink-400">
                  At least 8 characters.
                </p>
              )}
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 flex-none" />
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="accent"
              loading={loading}
              className="w-full py-2.5"
            >
              {isRegister ? "Create account" : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-500">
            {isRegister ? "Already have an account?" : "New to FaceForge?"}{" "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-medium text-accent-600 hover:text-accent-700"
            >
              {isRegister ? "Sign in" : "Create one"}
            </Link>
          </p>
        </div>
      </div>

      {/* Side panel */}
      <div className="hidden flex-1 flex-col justify-between bg-ink-950 p-12 text-white lg:flex">
        <div />
        <div>
          <p className="text-2xl font-medium leading-relaxed text-ink-100">
            &ldquo;The most controllable face-swap pipeline we&apos;ve shipped —
            precise selection, real tracking, and quality you can actually
            measure.&rdquo;
          </p>
          <p className="mt-6 text-sm text-ink-400">
            FaceForge — AI Face Swap Studio
          </p>
        </div>
        <div className="flex gap-8 text-sm text-ink-400">
          <div>
            <p className="text-xl font-semibold text-white">4K</p>
            <p>HD export</p>
          </div>
          <div>
            <p className="text-xl font-semibold text-white">&lt;1px</p>
            <p>alignment</p>
          </div>
          <div>
            <p className="text-xl font-semibold text-white">0</p>
            <p>flicker</p>
          </div>
        </div>
      </div>
    </div>
  );
}
