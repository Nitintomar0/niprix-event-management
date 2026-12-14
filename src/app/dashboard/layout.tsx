import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPublicMediaUrl } from "@/lib/supabase/storage";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";
import type {
  DashboardAuthContext,
  LiveOrganizerNotification,
  OrganizationStatus,
} from "@/types/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Organizer Workspace",
  description:
    "NIPRIX Event Management organizer workspace for managing flagship events, registration pipelines, and attendee rosters.",
};

async function AuthenticatedDashboardGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: orgRow, error: orgError } = await supabase
    .from("organizations")
    .select(
      "id, organization_name, email, phone, description, logo_path, status"
    )
    .eq("owner_user_id", user.id)
    .maybeSingle();

  // Distinguish database/network errors from genuinely missing organization records
  if (orgError) {
    return (
      <WorkspaceGuardState
        mode="error"
        accountEmail={user.email ?? "Authenticated Account"}
      />
    );
  }

  if (!orgRow) {
    redirect("/onboarding/complete");
  }

  const status = orgRow.status as OrganizationStatus;

  // Enforce organization status on the server: never render DashboardShell or
  // dashboard children for inactive or suspended organizations.
  if (status !== "active") {
    return (
      <WorkspaceGuardState
        mode="restricted"
        accountEmail={user.email ?? orgRow.email}
        organizationName={orgRow.organization_name}
        organizationStatus={status}
      />
    );
  }

  // Enforce mandatory organization logo before permitting dashboard access.
  if (!orgRow.logo_path || !orgRow.logo_path.trim()) {
    redirect("/onboarding/complete");
  }

  const displayName =
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    orgRow.organization_name ||
    user.email ||
    "Organizer";

  // Load real organization-scoped workspace alerts (zero fabricated data)
  const notifications: LiveOrganizerNotification[] = [];
  const { data: orgEvents } = await supabase
    .from("events")
    .select("id, name, status, registration_open")
    .eq("organization_id", orgRow.id)
    .order("created_at", { ascending: false })
    .limit(5);

  if (orgEvents && orgEvents.length > 0) {
    const draftCount = orgEvents.filter((e) => e.status === "draft").length;
    const publishedOpenCount = orgEvents.filter(
      (e) => e.status === "published" && e.registration_open
    ).length;
    if (draftCount > 0) {
      notifications.push({
        id: "workspace-drafts",
        title: `${draftCount} draft ${draftCount === 1 ? "event" : "events"} ready to configure`,
        detail: "Complete landing pages, forms, and ticket tiers to publish.",
        timestamp: "Workspace",
        href: "/dashboard/events?status=draft",
        unread: true,
      });
    }
    if (publishedOpenCount > 0) {
      notifications.push({
        id: "workspace-open-reg",
        title: `${publishedOpenCount} live ${publishedOpenCount === 1 ? "event accepting" : "events accepting"} registrations`,
        detail: "Track participant sign-ups, form answers, and CSV rosters.",
        timestamp: "Live",
        href: "/dashboard/participants",
        unread: false,
      });
    }
  }

  const authContext: DashboardAuthContext = {
    user: {
      id: user.id,
      email: user.email ?? orgRow.email,
      displayName,
    },
    organization: {
      id: orgRow.id,
      organizationName: orgRow.organization_name,
      email: orgRow.email,
      phone: orgRow.phone,
      description: orgRow.description,
      logoPath: orgRow.logo_path,
      logoUrl: getPublicMediaUrl(supabase, orgRow.logo_path),
      status,
    },
    notifications,
  };

  return <DashboardShell authContext={authContext}>{children}</DashboardShell>;
}

function DashboardAuthFallback() {
  return (
    <div className="flex min-h-dvh bg-[var(--workspace-bg)]">
      <div className="hidden w-[328px] shrink-0 p-3 lg:block">
        <div className="h-[calc(100dvh-24px)] rounded-[24px] border border-[rgba(255,246,229,0.14)] bg-[#141311] p-5">
          <div className="h-9 w-36 animate-pulse rounded-lg bg-white/10" />
          <div className="mt-5 h-14 w-full animate-pulse rounded-xl bg-white/10" />
          <div className="mt-7 space-y-2.5">
            <div className="h-11 w-full animate-pulse rounded-xl bg-white/10" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-white/5" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-white/5" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-white/5" />
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col">
        <div className="h-[60px] border-b border-[var(--border-subtle)] bg-canvas/90 px-6" />
        <div className="space-y-5 p-6">
          <div className="h-10 w-64 animate-pulse rounded-lg bg-surface-muted" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="h-28 animate-pulse rounded-xl bg-surface" />
            <div className="h-28 animate-pulse rounded-xl bg-surface" />
            <div className="h-28 animate-pulse rounded-xl bg-surface" />
            <div className="h-28 animate-pulse rounded-xl bg-surface" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense fallback={<DashboardAuthFallback />}>
      <AuthenticatedDashboardGuard>{children}</AuthenticatedDashboardGuard>
    </Suspense>
  );
}
