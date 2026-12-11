import Link from "next/link";
import { AlertTriangle, Database, ShieldAlert } from "lucide-react";
import { adminLogoutAction } from "@/lib/admin/actions";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function AdminAccessFallback({
  kind,
  email,
}: {
  kind: "forbidden" | "migration_required" | "database_error";
  email?: string;
}) {
  return (
    <div className="min-h-dvh bg-canvas flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-xl space-y-5">
        <Link href="/" className="inline-flex">
          <BrandLogo tone="dark" size="md" />
        </Link>

        <Card className="border-[var(--border-subtle)] bg-surface p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-amber-50 text-amber-800">
              {kind === "migration_required" ? (
                <Database className="h-5 w-5" />
              ) : kind === "forbidden" ? (
                <ShieldAlert className="h-5 w-5 text-coral-600" />
              ) : (
                <AlertTriangle className="h-5 w-5" />
              )}
            </span>
            <div className="space-y-1">
              <h1 className="font-display text-xl font-semibold text-ink-900">
                {kind === "migration_required"
                  ? "Platform Admin Schema Migration Pending"
                  : kind === "forbidden"
                    ? "Platform Administrator Access Denied"
                    : "Unable to Verify Administrator Session"}
              </h1>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {kind === "migration_required"
                  ? "The connected Supabase database does not yet include the platform_admins and moderation tables from migration 20261211000900."
                  : kind === "forbidden"
                    ? `Your signed-in account${email ? ` (${email})` : ""} is not listed as an active operator in public.platform_admins.`
                    : "A database error interrupted verification of your administrator status."}
              </p>
            </div>
          </div>

          {kind === "migration_required" && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft p-4 space-y-2 text-xs text-[var(--text-secondary)]">
              <p className="font-semibold text-ink-900">
                To activate the Platform Admin Console:
              </p>
              <ol className="list-decimal space-y-1 pl-4">
                <li>
                  Run{" "}
                  <code>
                    supabase/migrations/20261211000900_platform_admin_moderation_audit.sql
                  </code>{" "}
                  in the Supabase SQL Editor.
                </li>
                <li>
                  Provision your admin user explicitly in{" "}
                  <code>public.platform_admins</code>:
                </li>
              </ol>
              <pre className="overflow-x-auto rounded-lg bg-navy-900 p-3 text-[11px] text-ivory">
{`INSERT INTO public.platform_admins (user_id, email, role)
SELECT id, email, 'super_admin'
FROM auth.users
WHERE email = 'your-admin@example.com'
ON CONFLICT (user_id) DO UPDATE SET is_active = true;`}
              </pre>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard">Return to Organizer Dashboard</Link>
            </Button>
            <form action={adminLogoutAction}>
              <Button type="submit" variant="primary" size="sm">
                Sign Out
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
