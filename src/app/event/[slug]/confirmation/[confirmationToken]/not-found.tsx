import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";

export default function ConfirmationNotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-[var(--border-subtle)] bg-surface px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <Link href="/" className="rounded-md" rel="noreferrer">
            <BrandLogo />
          </Link>
          <Button variant="outline" size="sm" asChild>
            <Link href="/" rel="noreferrer">
              <ArrowLeft className="h-3.5 w-3.5" />
              NIPRIX Home
            </Link>
          </Button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-16 text-center">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-surface p-8 shadow-[var(--shadow-md)] space-y-4">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-surface-muted text-navy-900">
            <ShieldAlert className="h-6 w-6" />
          </span>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cobalt-700">
              Pass Not Found
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-900">
              Invalid or unavailable confirmation link
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              This confirmation token does not match an active registration for
              this event.
            </p>
          </div>

          <div className="pt-2">
            <Button variant="primary" size="md" asChild>
              <Link href="/" rel="noreferrer">
                Return to NIPRIX Home
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
