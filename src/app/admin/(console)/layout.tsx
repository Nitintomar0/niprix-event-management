import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requirePlatformAdminContext } from "@/lib/admin/queries";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminAccessFallback } from "@/components/admin/AdminAccessFallback";

async function AdminGuard({ children }: { children: React.ReactNode }) {
  const res = await requirePlatformAdminContext();

  if (!res.ok) {
    if (res.kind === "unauthenticated") {
      redirect("/admin/login");
    }
    return <AdminAccessFallback kind={res.kind} email={res.email} />;
  }

  return <AdminShell admin={res.admin}>{children}</AdminShell>;
}

function AdminLoadingFallback() {
  return (
    <div className="min-h-dvh bg-canvas flex items-center justify-center p-6">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-cobalt-600 border-t-transparent" />
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          Loading Platform Admin Console...
        </p>
      </div>
    </div>
  );
}

export default function AdminConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  );
}
