"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Lock,
  Unlock,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toggleEventRegistrationAction } from "@/app/dashboard/events/[eventId]/publish/actions";
import { RegistrationWindowBadge } from "@/components/tickets/TicketAvailabilityBadge";
import type { EventCapacitySnapshot } from "@/types/tickets";

interface RegistrationControlCardProps {
  eventId: string;
  eventStatus: "draft" | "published" | "cancelled";
  registrationOpen: boolean;
  capacitySnapshot: EventCapacitySnapshot;
  canOpenRegistration: boolean;
  activePassCount: number;
  enabledFieldCount: number;
  onRegistrationToggled: (nextOpen: boolean) => void;
}

export function RegistrationControlCard({
  eventId,
  eventStatus,
  registrationOpen,
  capacitySnapshot,
  canOpenRegistration,
  activePassCount,
  enabledFieldCount,
  onRegistrationToggled,
}: RegistrationControlCardProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isCancelled = eventStatus === "cancelled";
  const isDraft = eventStatus === "draft";

  const handleToggle = async (nextOpen: boolean) => {
    if (isUpdating || isCancelled) return;
    setError(null);
    setNotice(null);
    setIsUpdating(true);

    try {
      const res = await toggleEventRegistrationAction({
        eventId,
        registrationOpen: nextOpen,
      });
      if (!res.ok) {
        setError(res.error);
        setIsUpdating(false);
        return;
      }
      onRegistrationToggled(res.registrationOpen);
      setNotice(
        res.registrationOpen
          ? "Attendee registrations are now enabled on your published page."
          : "Attendee registrations are now closed. Event content remains visible."
      );
      setIsUpdating(false);
    } catch {
      setError("Unable to change registration state right now.");
      setIsUpdating(false);
    }
  };

  return (
    <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6 space-y-4">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ivory-soft text-ink-900 border border-[var(--border-subtle)]">
              <CalendarClock className="h-4 w-4 text-cobalt-700" />
            </span>
            <h2 className="font-display text-base font-semibold text-ink-900">
              Registration Availability Control
            </h2>
            <RegistrationWindowBadge status={capacitySnapshot.windowStatus} />
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Independent of publishing status. Close registrations anytime while
            keeping your public event details visible.
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
            registrationOpen
              ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
              : "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-text)]"
          }`}
        >
          {registrationOpen ? (
            <>
              <Unlock className="h-3.5 w-3.5" />
              Registrations Open
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" />
              Registrations Closed
            </>
          )}
        </span>
      </div>

      {/* Operational Facts Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/70 p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Remaining Seats</p>
          <p className="mt-0.5 font-display text-xl font-semibold text-ink-900 tabular-nums">
            {capacitySnapshot.remainingCapacity.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/70 p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Active Passes</p>
          <p className="mt-0.5 font-display text-xl font-semibold text-ink-900 tabular-nums">
            {activePassCount}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/70 p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Form Fields</p>
          <p className="mt-0.5 font-display text-xl font-semibold text-ink-900 tabular-nums">
            {enabledFieldCount}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/70 p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Timezone</p>
          <p className="mt-1 truncate text-xs font-semibold text-ink-900">
            {capacitySnapshot.timezone}
          </p>
        </div>
      </div>

      {/* Explanatory Guards */}
      {isDraft && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warning-text)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Publish your event first before opening attendee registrations. Once
            published, you can open or close registrations here anytime.
          </span>
        </div>
      )}

      {!isDraft && !isCancelled && !registrationOpen && !canOpenRegistration && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warning-text)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Opening registrations requires an unexpired registration window,
            remaining capacity, at least one available active pass, and an
            active form with enabled fields.
          </span>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error-text)]"
        >
          {error}
        </p>
      )}

      {notice && !error && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs font-medium text-[var(--status-success-text)]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-[var(--text-secondary)]">
          {capacitySnapshot.windowStatus === "not_started" && registrationOpen
            ? "Registration is toggled Open; visitors will be allowed to submit automatically once the scheduled opening timestamp arrives."
            : "Toggling registration leaves your publishing status intact."}
        </p>

        {registrationOpen ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUpdating || isCancelled}
            onClick={() => void handleToggle(false)}
          >
            {isUpdating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Closing...
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                Close Registrations
              </>
            )}
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isUpdating || isCancelled || isDraft}
            onClick={() => void handleToggle(true)}
          >
            {isUpdating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Opening...
              </>
            ) : (
              <>
                <Unlock className="h-3.5 w-3.5" />
                Open Registrations
              </>
            )}
          </Button>
        )}
      </div>
    </Card>
  );
}
