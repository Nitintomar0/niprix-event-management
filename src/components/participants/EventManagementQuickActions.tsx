"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Calendar,
  Check,
  ClipboardList,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  LayoutTemplate,
  Loader2,
  Lock,
  LockOpen,
  MapPin,
  Rocket,
  Ticket,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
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
import {
  cancelEventAction,
  deleteEventAction,
} from "@/app/dashboard/events/actions";
import {
  publishEventAction,
  toggleEventRegistrationAction,
  unpublishEventAction,
} from "@/app/dashboard/events/[eventId]/publish/actions";
import { buildPublicEventPath } from "@/lib/publishing/slug";
import type { EventSummaryHeaderContext } from "@/types/participants";

interface EventManagementQuickActionsProps {
  event: EventSummaryHeaderContext;
}

export function EventManagementQuickActions({
  event,
}: EventManagementQuickActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"cancel" | "delete" | null>(
    null
  );

  const publicPath = buildPublicEventPath(event.slug);
  const canDeleteDraft =
    event.status === "draft" && event.totalRegistrations === 0;

  const handleCopyPublicUrl = async () => {
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      await navigator.clipboard.writeText(`${origin}${publicPath}`);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setActionError("Unable to copy the public event link to clipboard.");
    }
  };

  const runLifecycleMutation = (
    task: () => Promise<{ ok: boolean; error?: string }>,
    successMessage: string,
    redirectAfterDelete?: boolean
  ) => {
    setActionError(null);
    setActionSuccess(null);
    startTransition(async () => {
      const res = await task();
      if (!res.ok) {
        setActionError(res.error ?? "Operation failed. Please try again.");
        return;
      }
      setConfirmMode(null);
      if (redirectAfterDelete) {
        router.push("/dashboard/events");
        router.refresh();
        return;
      }
      setActionSuccess(successMessage);
      router.refresh();
    });
  };

  return (
    <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6 space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <EventStatusBadge kind="event" status={event.status} />
            <Badge
              variant={event.registrationOpen ? "blue" : "muted"}
              className="gap-1"
            >
              {event.registrationOpen ? (
                <>
                  <LockOpen className="h-3 w-3" />
                  Registrations Open
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" />
                  Registrations Closed
                </>
              )}
            </Badge>
            <Badge variant="muted">{event.category}</Badge>
          </div>

          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink-900">
            {event.name}
          </h2>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-cobalt-600" />
              {event.dateLabel} · {event.timeLabel} ({event.timezone})
            </span>
            <span className="inline-flex items-center gap-1.5">
              {event.eventMode === "online" ? (
                <Globe className="h-3.5 w-3.5 text-cobalt-600" />
              ) : (
                <MapPin className="h-3.5 w-3.5 text-cobalt-600" />
              )}
              {event.venueLabel}
            </span>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {publicPath}
            </span>
          </div>
        </div>

        {/* Lifecycle Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {event.status === "published" && (
            <>
              <Button variant="outline" size="sm" asChild>
                <a href={publicPath} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  View Public Page
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyPublicUrl()}
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied URL
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Public Link
                  </>
                )}
              </Button>
            </>
          )}

          {event.status === "draft" && (
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={() =>
                runLifecycleMutation(
                  () => publishEventAction(event.id),
                  "Event published cleanly."
                )
              }
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Rocket className="h-3.5 w-3.5" />
              )}
              Publish Event
            </Button>
          )}

          {event.status === "published" && (
            <>
              <Button
                type="button"
                variant={event.registrationOpen ? "outline" : "primary"}
                size="sm"
                disabled={isPending}
                onClick={() =>
                  runLifecycleMutation(
                    () =>
                      toggleEventRegistrationAction({
                        eventId: event.id,
                        registrationOpen: !event.registrationOpen,
                      }),
                    event.registrationOpen
                      ? "Registrations closed for this event."
                      : "Registrations opened for this event."
                  )
                }
              >
                {event.registrationOpen ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Close Registrations
                  </>
                ) : (
                  <>
                    <LockOpen className="h-3.5 w-3.5" />
                    Open Registrations
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  runLifecycleMutation(
                    () => unpublishEventAction(event.id),
                    "Event returned to draft status."
                  )
                }
              >
                Move to Draft
              </Button>
            </>
          )}

          {event.status !== "cancelled" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              className="border-amber-200 text-amber-800 hover:bg-amber-50"
              onClick={() => setConfirmMode("cancel")}
            >
              <Ban className="h-3.5 w-3.5" />
              Cancel Event
            </Button>
          )}

          {canDeleteDraft && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              className="border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 hover:text-rose-800"
              onClick={() => setConfirmMode("delete")}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Draft
            </Button>
          )}
        </div>
      </div>

      {/* Quick Builder & Management Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
          Workspaces
        </span>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/events/${event.id}/edit`}>
            <Edit3 className="h-3.5 w-3.5 text-cobalt-600" />
            Edit Details
          </Link>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/events/${event.id}/page-builder`}>
            <LayoutTemplate className="h-3.5 w-3.5 text-cobalt-600" />
            Landing Page
          </Link>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/events/${event.id}/registration-form`}>
            <ClipboardList className="h-3.5 w-3.5 text-cobalt-600" />
            Registration Form
          </Link>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/events/${event.id}/tickets`}>
            <Ticket className="h-3.5 w-3.5 text-cobalt-600" />
            Ticket Categories
          </Link>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/events/${event.id}/publish`}>
            <Rocket className="h-3.5 w-3.5 text-cobalt-600" />
            Publishing Console
          </Link>
        </Button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--status-error-text)]"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3.5 py-2.5 text-xs text-[var(--status-success-text)]"
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Cancel / Delete Confirmation Dialog */}
      <Dialog
        open={confirmMode !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isPending) setConfirmMode(null);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle>
              {confirmMode === "delete"
                ? "Delete Draft Event?"
                : "Cancel This Event?"}
            </DialogTitle>
            <DialogDescription>
              {confirmMode === "delete"
                ? "This draft event has zero registrations and will be permanently removed along with any uploaded banner or logo files."
                : "Cancelling closes public registrations immediately and marks the event as Cancelled while preserving all existing participant records and historical form answers."}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-6 flex flex-wrap justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setConfirmMode(null)}
            >
              Keep Event
            </Button>
            {confirmMode === "delete" ? (
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                className="border-rose-300 bg-rose-600 text-white hover:bg-rose-700 hover:text-white"
                onClick={() =>
                  runLifecycleMutation(
                    () => deleteEventAction(event.id),
                    "Draft event deleted.",
                    true
                  )
                }
              >
                {isPending ? "Deleting..." : "Confirm Delete"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                className="border-rose-300 bg-rose-600 text-white hover:bg-rose-700 hover:text-white"
                onClick={() =>
                  runLifecycleMutation(
                    () => cancelEventAction(event.id),
                    "Event cancelled. Existing registration records are preserved."
                  )
                }
              >
                {isPending ? "Cancelling..." : "Confirm Cancel Event"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
