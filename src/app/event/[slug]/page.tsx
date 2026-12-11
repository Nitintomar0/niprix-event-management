import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { getPublicEventBySlug } from "@/lib/public-events/queries";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EventLandingPageRenderer } from "@/components/page-builder/EventLandingPageRenderer";
import { PublicRegistrationSection } from "@/components/public/PublicRegistrationSection";
import { ReportEventButton } from "@/components/public/ReportEventButton";
import PublicEventLoading from "@/app/event/[slug]/loading";

export const instant = false;

interface PublicEventPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PublicEventPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;

  const result = await getPublicEventBySlug(slug);
  if (!result.ok) {
    return {
      title: "Event Not Available",
      description: "The requested event is unavailable or not currently published.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const { event, page, canonicalPath, siteOrigin } = result.data;
  const title =
    page.theme.heroHeading.trim() || page.heading.trim() || event.name;
  const rawDescription =
    page.theme.heroDescription.trim() ||
    page.description.trim() ||
    (event.description ?? "").trim() ||
    `${event.name} (${event.dateLabel}) hosted by ${event.organizationName} on NIPRIX Event Management.`;
  const description = rawDescription.slice(0, 180);
  const canonicalUrl = siteOrigin ? `${siteOrigin}${canonicalPath}` : canonicalPath;
  const ogImages = event.bannerUrl ? [{ url: event.bannerUrl, alt: event.name }] : undefined;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonicalUrl,
      siteName: "NIPRIX Event Management",
      images: ogImages,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

async function PublicEventContent({ params }: PublicEventPageProps) {
  await connection();
  const { slug } = await params;

  const result = await getPublicEventBySlug(slug);

  if (!result.ok) {
    if (result.kind === "not_found") {
      notFound();
    }

    return (
      <div className="flex min-h-dvh flex-col bg-canvas">
        <header className="border-b border-[var(--border-subtle)] bg-surface px-4 py-3.5 sm:px-6">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
            <Link href="/" className="rounded-md">
              <BrandLogo />
            </Link>
            <Button variant="outline" size="sm" asChild>
              <Link href="/">
                <ArrowLeft className="h-3.5 w-3.5" />
                NIPRIX Home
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
                    Unable to Load Event Right Now
                  </h1>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    We experienced a temporary connection issue loading this
                    event. Please refresh in a moment.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Button variant="primary" size="sm" asChild>
                    <Link href={`/event/${slug}`}>Retry</Link>
                  </Button>
                  <Button variant="secondary" size="sm" asChild>
                    <Link href="/">Return Home</Link>
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </main>
      </div>
    );
  }

  const {
    event,
    page,
    mediaUrlMap,
    registrationForm,
    capacitySnapshot,
    ticketAvailability,
    registrationGate,
    availabilityPendingMigration,
  } = result.data;

  const publicCtaLabel =
    registrationGate.status === "open"
      ? "Register for Free"
      : registrationGate.headline;

  return (
    <div className="min-h-dvh bg-canvas">
      {/* Minimal Public Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="shrink-0 rounded-md">
              <BrandLogo />
            </Link>
            <span className="hidden h-4 w-px bg-[var(--border-subtle)] sm:block" />
            <span className="hidden truncate text-xs font-medium text-[var(--text-secondary)] sm:block">
              {event.name}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <a
              href="#preview-registration"
              className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              {registrationGate.status === "open" ? "Get Pass" : "Details"}
            </a>
          </div>
        </div>
      </header>

      {/* Public Event Canvas */}
      <div className="mx-auto max-w-5xl px-3 py-5 sm:px-6 sm:py-8">
        <EventLandingPageRenderer
          event={event}
          page={page}
          mediaUrlMap={mediaUrlMap}
          registrationForm={registrationForm}
          ticketPreview={ticketAvailability}
          renderMode="public"
          publicStatusLabel={registrationGate.headline}
          publicCtaLabel={publicCtaLabel}
          registrationSlot={
            <PublicRegistrationSection
              organizationId={event.organizationId}
              eventId={event.id}
              eventSlug={event.slug}
              eventName={event.name}
              timezone={event.timezone}
              capacitySnapshot={capacitySnapshot}
              ticketAvailability={ticketAvailability}
              registrationForm={registrationForm}
              registrationGate={registrationGate}
              availabilityPendingMigration={availabilityPendingMigration}
              theme={page.theme}
            />
          }
          reportTriggerSlot={
            <ReportEventButton eventSlug={event.slug} eventName={event.name} />
          }
          viewportMode="desktop"
        />
      </div>
    </div>
  );
}

export default function PublicEventPage({ params }: PublicEventPageProps) {
  return (
    <Suspense fallback={<PublicEventLoading />}>
      <PublicEventContent params={params} />
    </Suspense>
  );
}
