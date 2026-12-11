"use client";

import { useMemo } from "react";
import { CalendarClock, Globe, Info, RotateCcw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  COMMON_IANA_TIMEZONES,
  resolveSafeEventTimeZone,
  utcIsoToWallClock,
  wallClockToUtcIso,
} from "@/lib/events/validation";
import { isRegistrationWindowOpen } from "@/lib/tickets/capacity";
import { RegistrationWindowBadge } from "@/components/tickets/TicketAvailabilityBadge";
import type { EventLifecycleStatus } from "@/types/tickets";

interface RegistrationWindowCardProps {
  timezone: string;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  eventStartAt: string;
  eventEndAt: string;
  eventStatus: EventLifecycleStatus;
  registrationOpen: boolean;
  disabled?: boolean;
  onChange: (next: {
    timezone: string;
    registrationStartAt: string | null;
    registrationEndAt: string | null;
  }) => void;
}

function formatReadableInTimezone(iso: string | null, timeZone: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: resolveSafeEventTimeZone(timeZone),
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return date.toUTCString();
  }
}

export function RegistrationWindowCard({
  timezone,
  registrationStartAt,
  registrationEndAt,
  eventStartAt,
  eventEndAt,
  eventStatus,
  registrationOpen,
  disabled = false,
  onChange,
}: RegistrationWindowCardProps) {
  const safeTimezone = resolveSafeEventTimeZone(timezone);

  const timezoneOptions = useMemo(() => {
    const baseList = [...COMMON_IANA_TIMEZONES] as string[];
    if (baseList.includes(safeTimezone)) {
      return baseList;
    }
    return [safeTimezone, ...baseList];
  }, [safeTimezone]);

  const startLocal = useMemo(
    () =>
      registrationStartAt
        ? utcIsoToWallClock(registrationStartAt, safeTimezone)
        : "",
    [registrationStartAt, safeTimezone]
  );

  const endLocal = useMemo(
    () =>
      registrationEndAt
        ? utcIsoToWallClock(registrationEndAt, safeTimezone)
        : "",
    [registrationEndAt, safeTimezone]
  );

  const windowEval = useMemo(
    () =>
      isRegistrationWindowOpen({
        registrationStartAt,
        registrationEndAt,
      }),
    [registrationStartAt, registrationEndAt]
  );

  const windowOrderError = useMemo(() => {
    if (!registrationStartAt || !registrationEndAt) return null;
    const startMs = new Date(registrationStartAt).getTime();
    const endMs = new Date(registrationEndAt).getTime();
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
      return "Registration end date & time must be strictly after registration start.";
    }
    return null;
  }, [registrationStartAt, registrationEndAt]);

  const handleTimezoneChange = (nextTimezone: string) => {
    const resolved = resolveSafeEventTimeZone(nextTimezone);
    // Preserve exact UTC instants while adjusting wall-clock display automatically
    onChange({
      timezone: resolved,
      registrationStartAt,
      registrationEndAt,
    });
  };

  const handleStartLocalChange = (nextWallClock: string) => {
    if (!nextWallClock.trim()) {
      onChange({
        timezone: safeTimezone,
        registrationStartAt: null,
        registrationEndAt,
      });
      return;
    }
    const utcIso = wallClockToUtcIso(nextWallClock, safeTimezone);
    onChange({
      timezone: safeTimezone,
      registrationStartAt: utcIso ?? registrationStartAt,
      registrationEndAt,
    });
  };

  const handleEndLocalChange = (nextWallClock: string) => {
    if (!nextWallClock.trim()) {
      onChange({
        timezone: safeTimezone,
        registrationStartAt,
        registrationEndAt: null,
      });
      return;
    }
    const utcIso = wallClockToUtcIso(nextWallClock, safeTimezone);
    onChange({
      timezone: safeTimezone,
      registrationStartAt,
      registrationEndAt: utcIso ?? registrationEndAt,
    });
  };

  const eventWindowSummary = useMemo(() => {
    const startText = formatReadableInTimezone(eventStartAt, safeTimezone);
    const endText = formatReadableInTimezone(eventEndAt, safeTimezone);
    if (!startText || !endText) return null;
    return `${startText} — ${endText}`;
  }, [eventStartAt, eventEndAt, safeTimezone]);

  return (
    <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cobalt-50 text-cobalt-700 border border-cobalt-100">
              <CalendarClock className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-semibold text-ink-900">
              Event Registration Window &amp; Timezone
            </h2>
            <RegistrationWindowBadge status={windowEval.status} />
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Schedule when attendees can register once your event is published.
            Leave start or end empty for an open-ended window.
          </p>
        </div>

        {(registrationStartAt || registrationEndAt) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() =>
              onChange({
                timezone: safeTimezone,
                registrationStartAt: null,
                registrationEndAt: null,
              })
            }
            className="self-start text-xs text-[var(--text-secondary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Window
          </Button>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="space-y-1.5">
          <label
            htmlFor="tickets-event-timezone"
            className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
          >
            <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            Event Timezone
          </label>
          <select
            id="tickets-event-timezone"
            value={safeTimezone}
            disabled={disabled}
            onChange={(e) => handleTimezoneChange(e.target.value)}
            className="flex h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-surface px-3 py-2 text-sm text-ink-900 transition-colors focus:border-cobalt-600 focus:outline-none focus:ring-2 focus:ring-cobalt-600/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {timezoneOptions.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
          {eventWindowSummary && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Event schedule: {eventWindowSummary}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="tickets-reg-start"
            className="block text-xs font-semibold text-ink-900"
          >
            Registration Starts At
          </label>
          <input
            id="tickets-reg-start"
            type="datetime-local"
            value={startLocal}
            disabled={disabled}
            onChange={(e) => handleStartLocalChange(e.target.value)}
            className="flex h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-surface px-3 py-2 text-sm text-ink-900 transition-colors focus:border-cobalt-600 focus:outline-none focus:ring-2 focus:ring-cobalt-600/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <p className="text-[11px] text-[var(--text-muted)]">
            {registrationStartAt
              ? `${formatReadableInTimezone(registrationStartAt, safeTimezone)} (${safeTimezone})`
              : "Immediate once published & opened"}
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="tickets-reg-end"
            className="block text-xs font-semibold text-ink-900"
          >
            Registration Ends At
          </label>
          <input
            id="tickets-reg-end"
            type="datetime-local"
            value={endLocal}
            disabled={disabled}
            onChange={(e) => handleEndLocalChange(e.target.value)}
            className="flex h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-surface px-3 py-2 text-sm text-ink-900 transition-colors focus:border-cobalt-600 focus:outline-none focus:ring-2 focus:ring-cobalt-600/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <p className="text-[11px] text-[var(--text-muted)]">
            {registrationEndAt
              ? `${formatReadableInTimezone(registrationEndAt, safeTimezone)} (${safeTimezone})`
              : "No cutoff scheduled"}
          </p>
        </div>
      </div>

      {windowOrderError && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error-text)]"
        >
          {windowOrderError}
        </p>
      )}

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/80 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-700" />
        <p className="leading-relaxed">
          Current event status is{" "}
          <strong className="font-semibold capitalize text-ink-900">
            {eventStatus}
          </strong>{" "}
          and public registration toggle is{" "}
          <strong className="font-semibold text-ink-900">
            {registrationOpen ? "Open" : "Closed"}
          </strong>
          . Saving dates here updates your registration schedule without altering
          your publishing state.
        </p>
      </div>
    </Card>
  );
}
