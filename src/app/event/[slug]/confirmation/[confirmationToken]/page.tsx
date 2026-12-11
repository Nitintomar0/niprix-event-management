import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { getSanitizedRegistrationConfirmation } from "@/lib/registration/confirmation";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationPassCard } from "@/components/public/ConfirmationPassCard";
import ConfirmationLoading from "@/app/event/[slug]/confirmation/[confirmationToken]/loading";

export const instant = false;

interface ConfirmationPageProps {
  params: Promise<{ slug: string; confirmationToken: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Registration Confirmation",
    description: "Event pass confirmation summary on NIPRIX Event Management.",
    robots: {
      index: false,
      follow: false,
    },
    referrer: "no-referrer",
  };
}

async function ConfirmationContent({ params }: ConfirmationPageProps) {
  await connection();
  const { slug, confirmationToken } = await params;

  const result = await getSanitizedRegistrationConfirmation(
    slug,
    confirmationToken
  );

  if (!result.ok) {
    if (result.kind === "not_found") {
      notFound();
    }

    return (
      <div className="flex min-h-dvh flex-col bg-canvas">
        <header className="border-b border-[var(--border-subtle)] bg-surface px-4 py-3.5 sm:px-6">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
            <Link href="/" className="rounded-md" rel="noreferrer">
              <BrandLogo />
            </Link>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/event/${slug}`} rel="noreferrer">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Event
              </Link>
            </Button>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-5 py-16">
          <Card className="w-full p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-3">
                <div>
                  <h1 className="font-display text-lg font-semibold text-ink-900">
                    {result.kind === "migration_required"
                      ? "Confirmation Service Setup Pending"
                      : "Unable to Load Confirmation"}
                  </h1>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    {result.kind === "migration_required"
                      ? "Apply migration `20261210000600_atomic_registration_and_confirmation.sql` in your Supabase SQL Editor to activate confirmation lookup."
                      : "We experienced a temporary database connection issue while retrieving this pass. Please refresh in a moment."}
                  </p>
                </div>
                <Button variant="primary" size="sm" asChild>
                  <Link href={`/event/${slug}/confirmation/${confirmationToken}`}>
                    Retry
                  </Link>
                </Button>
              </div>
            </div>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-[var(--border-subtle)] bg-surface px-4 py-3.5 sm:px-6 print:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <Link href="/" className="rounded-md" rel="noreferrer">
            <BrandLogo />
          </Link>
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/event/${result.confirmation.eventSlug}`}
              rel="noreferrer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Event Details
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <ConfirmationPassCard
          confirmation={result.confirmation}
          confirmationPath={`/event/${result.confirmation.eventSlug}/confirmation/${confirmationToken}`}
        />
      </main>
    </div>
  );
}

export default function EventConfirmationPage({
  params,
}: ConfirmationPageProps) {
  return (
    <Suspense fallback={<ConfirmationLoading />}>
      <ConfirmationContent params={params} />
    </Suspense>
  );
}
