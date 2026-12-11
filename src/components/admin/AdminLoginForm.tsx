"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isMissingRelationOrFunctionError } from "@/lib/supabase/schema-compat";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError("Enter both your administrator email and password.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInError || !data.user) {
        setError(
          signInError?.message === "Invalid login credentials"
            ? "Invalid administrator email or password."
            : signInError?.message ?? "Unable to sign in. Check your credentials."
        );
        return;
      }

      const { data: adminRow, error: adminErr } = await supabase
        .from("platform_admins")
        .select("user_id, is_active")
        .eq("user_id", data.user.id)
        .eq("is_active", true)
        .maybeSingle();

      if (adminErr) {
        if (isMissingRelationOrFunctionError(adminErr)) {
          router.replace("/admin");
          router.refresh();
          return;
        }
        await supabase.auth.signOut();
        setError("Unable to verify administrator privileges right now.");
        return;
      }

      if (!adminRow) {
        await supabase.auth.signOut();
        setError(
          "This account is not provisioned in platform_admins. Access denied."
        );
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex">
            <BrandLogo tone="dark" size="md" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-ink-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Platform Home
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-surface shadow-[var(--shadow-md)]">
          <div
            className="px-6 py-5 text-white"
            style={{ backgroundImage: "var(--gradient-navy-panel)" }}
          >
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Restricted Console
            </div>
            <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">
              Platform Administration
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-ivory/80">
              Sign in with an operator account explicitly registered in{" "}
              <code className="rounded bg-white/15 px-1 py-0.5 text-[11px]">
                public.platform_admins
              </code>
              .
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-email"
                className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
              >
                <Mail className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                Administrator Email
              </label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="admin@niprix.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
              >
                <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                Password
              </label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-ink-900 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2.5 text-xs text-[var(--status-error-text)]"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={loading}
              className="w-full"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying Access...
                </>
              ) : (
                "Sign In to Admin Console"
              )}
            </Button>

            <p className="border-t border-[var(--border-subtle)] pt-3 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
              No public registration exists for platform admins. Looking for
              your organizer workspace?{" "}
              <Link
                href="/login"
                className="font-semibold text-cobalt-700 hover:underline"
              >
                Organization Sign In
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
