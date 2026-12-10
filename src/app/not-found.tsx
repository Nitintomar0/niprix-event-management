import Link from "next/link";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-5 py-16 text-center">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-surface p-8 shadow-[var(--shadow-md)]">
        <div className="mb-6 flex justify-center">
          <Link href="/" className="rounded-md">
            <BrandLogo />
          </Link>
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cobalt-700">
          404 · Route Not Found
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink-900">
          This page isn&apos;t part of NIPRIX Event Management yet.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          The URL you requested does not match an active route. Return to the
          public homepage or open the organizer workspace.
        </p>

        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button variant="outline" size="md" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Return Home
            </Link>
          </Button>
          <Button variant="primary" size="md" asChild>
            <Link href="/dashboard">
              <LayoutDashboard className="h-4 w-4" />
              Open Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
