"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutTemplate,
  Loader2,
  Rocket,
  Ticket,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { PublicUrlCard } from "@/components/publishing/PublicUrlCard";
import { PublishReadinessChecklist } from "@/components/publishing/PublishReadinessChecklist";
import { RegistrationControlCard } from "@/components/publishing/RegistrationControlCard";
import {
  publishEventAction,
  unpublishEventAction,
} from "@/app/dashboard/events/[eventId]/publish/actions";
import { formatEventDateRange } from "@/lib/events/formatting";
import type { PublishWorkspaceData } from "@/types/publishing";

interface PublishWorkspaceProps {
  initialData: PublishWorkspaceData;
}

export function PublishWorkspace({ initialData }: PublishWorkspaceProps) {
  const router = useRouter();
  const [slug, setSlug] = useState(initialData.event.slug);
  const [status, setStatus] = useState(initialData.event.status);
  const [registrationOpen, setRegistrationOpen] = useState(
    initialData.event.registrationOpen
  );
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [unpublishDialogOpen, setUnpublishDialogOpen] = useState(false);

  const { event, capacitySnapshot, readiness, siteOrigin } = initialData;
  const { dateLabel, timeLabel } = formatEventDateRange(
    event.startAt,
    event.endAt,
    event.timezone
  );

  const handlePublish = async () => {
    if (isMutating || status === "cancelled") return;
    setActionError(null);
    setActionNotice(null);
    setIsMutating(true);

    try {
      const res = await publishEventAction(event.id);
      if (!res.ok) {
        setActionError(res.error);
        setIsMutating(false);
        return;
      }
      setStatus("published");
      setRegistrationOpen(res.registrationOpen);
      setSlug(res.slug);
      setActionNotice(
        `Event published! Your public event page is now live at ${res.publicPath}.`
      );
      setIsMutating(false);
      router.refresh();
    } catch {
      setActionError("Network or server error prevented publishing. Please retry.");
      setIsMutating(false);
    }
  };

  const handleConfirmUnpublish = async () => {
    if (isMutating || status !== "published") return;
    setActionError(null);
    setActionNotice(null);
    setIsMutating(true);

    try {
      const res = await unpublishEventAction(event.id);
      if (!res.ok) {
        setActionError(res.error);
        setIsMutating(false);
        setUnpublishDialogOpen(false);
        return;
      }
      setStatus("draft");
      setRegistrationOpen(res.registrationOpen);
      setUnpublishDialogOpen(false);
      setActionNotice(
        "Event unpublished and returned to draft. All sections, form fields, ticket categories, media, and registrations are preserved."
      );
      setIsMutating(false);
      router.refresh();
    } catch {
      setActionError("Unable to unpublish event right now.");
      setIsMutating(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col bg-canvas">
      {/* Sticky Workspace Toolbar */}
      <header className="sticky top-[60px] z-20 border-b border-[var(--border-subtle)] bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="sm" asChild className="shrink-0">
              <Link href={`/dashboard/events/${event.id}/edit`}>
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Back to Event</span>
              </Link>
            </Button>

            <div className="h-5 w-px bg-[var(--border-subtle)] hidden sm:block" />

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-display text-base font-semibold text-ink-900 sm:text-lg">
                  {event.name}
                </h1>
                <EventStatusBadge status={status} />
                <Badge
                  variant={registrationOpen ? "blue" : "muted"}
                  className="hidden sm:inline-flex text-[11px]"
                >
                  {registrationOpen ? "Reg Open" : "Reg Closed"}
                </Badge>
              </div>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                Publishing &amp; Public Link · {dateLabel} ({timeLabel})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden xl:flex items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/edit`}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Event Details
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/page-builder`}>
                  <LayoutTemplate className="h-3.5 w-3.5" />
                  Page Builder
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/form-builder`}>
                  <ClipboardList className="h-3.5 w-3.5" />
                  Form Builder
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/tickets`}>
                  <Ticket className="h-3.5 w-3.5" />
                  Tickets
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/participants`}>
                  <Users className="h-3.5 w-3.5" />
                  Participants
                </Link>
              </Button>
            </div>

            {status === "published" ? (
              <Button variant="outline" size="sm" asChild>
                <a
                  href={`/event/${slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">View Public Page</span>
                </a>
              </Button>
            ) : (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/page-builder`}>
                  <Eye className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Preview in Builder</span>
                </Link>
              </Button>
            )}

            {status === "published" ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isMutating}
                onClick={() => setUnpublishDialogOpen(true)}
              >
                <EyeOff className="h-3.5 w-3.5" />
                Unpublish
              </Button>
            ) : status === "draft" ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isMutating || !readiness.canPublish}
                onClick={() => void handlePublish()}
              >
                {isMutating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <Rocket className="h-3.5 w-3.5" />
                    Publish Event
                  </>
                )}
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-4 sm:p-6">
        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--status-error-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {actionNotice && !actionError && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--status-success-text)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}

        {status === "cancelled" && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--status-error-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              This event is cancelled. Cancelled events remain permanently
              unpublished and closed to new registrations to protect attendee
              records.
            </span>
          </div>
        )}

        <PublicUrlCard
          eventId={event.id}
          currentSlug={slug}
          eventStatus={status}
          initialSiteOrigin={siteOrigin}
          onSlugSaved={(nextSlug) => {
            setSlug(nextSlug);
            router.refresh();
          }}
        />

        <RegistrationControlCard
          eventId={event.id}
          eventStatus={status}
          registrationOpen={registrationOpen}
          capacitySnapshot={capacitySnapshot}
          canOpenRegistration={readiness.canOpenRegistration}
          activePassCount={initialData.ticketAvailability.length}
          enabledFieldCount={initialData.activeFormEnabledFieldCount}
          onRegistrationToggled={(nextOpen) => {
            setRegistrationOpen(nextOpen);
            router.refresh();
          }}
        />

        <PublishReadinessChecklist readiness={readiness} />

        {/* Mobile/Tablet Sibling Navigation */}
        <div className="flex flex-wrap items-center gap-2 pt-2 xl:hidden">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${event.id}/edit`}>
              <Edit3 className="h-3.5 w-3.5" />
              Event Details
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${event.id}/page-builder`}>
              <LayoutTemplate className="h-3.5 w-3.5" />
              Page Builder
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${event.id}/form-builder`}>
              <ClipboardList className="h-3.5 w-3.5" />
              Form Builder
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${event.id}/tickets`}>
              <Ticket className="h-3.5 w-3.5" />
              Tickets
            </Link>
          </Button>
        </div>
      </main>

      {/* Unpublish Confirmation Dialog */}
      <Dialog open={unpublishDialogOpen} onOpenChange={setUnpublishDialogOpen}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <EyeOff className="h-5 w-5 text-coral-500" />
              Unpublish event back to draft?
            </DialogTitle>
            <DialogDescription>
              Returning{" "}
              <strong className="font-semibold text-ink-900">
                {event.name}
              </strong>{" "}
              to draft immediately takes <code className="font-mono">/event/{slug}</code>{" "}
              offline for public visitors. All landing page sections, registration
              form fields, ticket categories, uploaded media, and existing
              registrations remain safely preserved.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isMutating}
              onClick={() => setUnpublishDialogOpen(false)}
            >
              Keep Published
            </Button>
            <Button
              type="button"
              variant="ink"
              size="sm"
              disabled={isMutating}
              onClick={() => void handleConfirmUnpublish()}
            >
              {isMutating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Unpublishing...
                </>
              ) : (
                "Confirm Unpublish"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
