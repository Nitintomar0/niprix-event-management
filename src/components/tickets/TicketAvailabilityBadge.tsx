"use client";

import {
  CheckCircle2,
  Clock,
  Lock,
  PauseCircle,
  Ban,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  RegistrationWindowStatus,
  TicketAvailabilityStatus,
} from "@/types/tickets";

const TICKET_STATUS_META: Record<
  TicketAvailabilityStatus,
  {
    label: string;
    className: string;
    Icon: typeof CheckCircle2;
  }
> = {
  open: {
    label: "Available",
    className:
      "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
    Icon: CheckCircle2,
  },
  not_started: {
    label: "Not Started",
    className:
      "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]",
    Icon: Clock,
  },
  closed: {
    label: "Window Closed",
    className:
      "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-text)]",
    Icon: Lock,
  },
  sold_out: {
    label: "Sold Out",
    className:
      "border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]",
    Icon: Ban,
  },
  disabled: {
    label: "Disabled",
    className:
      "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-text)]",
    Icon: PauseCircle,
  },
  event_closed: {
    label: "Event Closed",
    className:
      "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]",
    Icon: Lock,
  },
};

const WINDOW_STATUS_META: Record<
  RegistrationWindowStatus,
  {
    label: string;
    className: string;
    Icon: typeof CheckCircle2;
  }
> = {
  open: {
    label: "Window Open",
    className:
      "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
    Icon: CheckCircle2,
  },
  not_started: {
    label: "Not Started",
    className:
      "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]",
    Icon: Clock,
  },
  closed: {
    label: "Window Closed",
    className:
      "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-text)]",
    Icon: Lock,
  },
};

export function TicketAvailabilityBadge({
  status,
  className,
}: {
  status: TicketAvailabilityStatus;
  className?: string;
}) {
  const meta = TICKET_STATUS_META[status];
  const Icon = meta.Icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        meta.className,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {meta.label}
    </span>
  );
}

export function RegistrationWindowBadge({
  status,
  className,
}: {
  status: RegistrationWindowStatus;
  className?: string;
}) {
  const meta = WINDOW_STATUS_META[status];
  const Icon = meta.Icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        meta.className,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {meta.label}
    </span>
  );
}
