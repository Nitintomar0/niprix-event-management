import { cn } from "@/lib/utils";
import type { EventStatus, RegistrationStatus } from "@/types/dashboard";

const EVENT_STATUS_STYLES: Record<
  EventStatus,
  { label: string; dot: string; classes: string }
> = {
  active: {
    label: "Active",
    dot: "bg-[var(--status-active-text)]",
    classes:
      "border-[var(--status-active-border)] bg-[var(--status-active-bg)] text-[var(--status-active-text)]",
  },
  published: {
    label: "Published",
    dot: "bg-[var(--status-active-text)]",
    classes:
      "border-[var(--status-active-border)] bg-[var(--status-active-bg)] text-[var(--status-active-text)]",
  },
  upcoming: {
    label: "Upcoming",
    dot: "bg-[var(--status-upcoming-text)]",
    classes:
      "border-[var(--status-upcoming-border)] bg-[var(--status-upcoming-bg)] text-[var(--status-upcoming-text)]",
  },
  draft: {
    label: "Draft",
    dot: "bg-[var(--text-muted)]",
    classes:
      "border-[var(--status-draft-border)] bg-[var(--status-draft-bg)] text-[var(--status-draft-text)]",
  },
  completed: {
    label: "Completed",
    dot: "bg-ink-900",
    classes:
      "border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] text-[var(--status-completed-text)]",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-[var(--status-error-text)]",
    classes:
      "border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]",
  },
};

const REGISTRATION_STATUS_STYLES: Record<
  RegistrationStatus,
  { label: string; dot: string; classes: string }
> = {
  pending: {
    label: "Pending",
    dot: "bg-[var(--text-secondary)]",
    classes:
      "border-[var(--status-draft-border)] bg-[var(--status-draft-bg)] text-[var(--status-draft-text)]",
  },
  confirmed: {
    label: "Confirmed",
    dot: "bg-[var(--status-info-text)]",
    classes:
      "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-text)]",
  },
  checked_in: {
    label: "Checked In",
    dot: "bg-[var(--status-success-text)]",
    classes:
      "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
  },
  waitlisted: {
    label: "Waitlisted",
    dot: "bg-[var(--status-warning-text)]",
    classes:
      "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-[var(--status-error-text)]",
    classes:
      "border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]",
  },
};

type EventStatusBadgeProps =
  | { kind?: "event"; status: EventStatus; className?: string }
  | { kind: "registration"; status: RegistrationStatus; className?: string };

export function EventStatusBadge(props: EventStatusBadgeProps) {
  const config =
    props.kind === "registration"
      ? REGISTRATION_STATUS_STYLES[props.status]
      : EVENT_STATUS_STYLES[props.status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        config.classes,
        props.className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 rounded-full", config.dot)}
      />
      {config.label}
    </span>
  );
}
