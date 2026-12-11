"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Lock,
  Ticket,
} from "lucide-react";
import { getBuilderFontCss } from "@/lib/page-builder/defaults";
import { getReadableForeground } from "@/lib/page-builder/validation";
import { DynamicRegistrationForm } from "@/components/registration-form/DynamicRegistrationForm";
import { detectCoreFormContactFields } from "@/lib/registration/validation";
import { submitPublicRegistrationAction } from "@/app/event/[slug]/actions";
import type { BuilderThemeConfig } from "@/types/page-builder";
import type {
  DynamicAnswerValue,
  RegistrationFormDefinition,
} from "@/types/registration-form";
import type {
  EventCapacitySnapshot,
  TicketAvailabilityStatus,
  TicketCategoryAvailability,
} from "@/types/tickets";
import type { PublicEventData } from "@/types/publishing";
import { cn } from "@/lib/utils";

export interface PublicRegistrationSubmissionPayload {
  eventId: string;
  ticketCategoryId: string;
  idempotencyKey: string;
  answers: Record<string, DynamicAnswerValue>;
  fallbackName?: string;
  fallbackEmail?: string;
}

interface PublicRegistrationSectionProps {
  organizationId: string;
  eventId: string;
  eventSlug: string;
  eventName: string;
  timezone: string;
  capacitySnapshot: EventCapacitySnapshot;
  ticketAvailability: TicketCategoryAvailability[];
  registrationForm: RegistrationFormDefinition | null;
  registrationGate: PublicEventData["registrationGate"];
  availabilityPendingMigration: boolean;
  theme: BuilderThemeConfig;
  /**
   * Optional injection seam for testing or custom wrappers.
   * Defaults to calling `submitPublicRegistrationAction` directly.
   */
  onSubmitRegistration?: (
    payload: PublicRegistrationSubmissionPayload
  ) => Promise<void> | void;
}

const PASS_STATUS_LABEL: Record<TicketAvailabilityStatus, string> = {
  open: "Available",
  not_started: "Not Started",
  closed: "Window Closed",
  sold_out: "Sold Out",
  disabled: "Disabled",
  event_closed: "Closed",
};

function generateClientIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `reg-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

export function PublicRegistrationSection({
  organizationId,
  eventId,
  eventSlug,
  capacitySnapshot,
  ticketAvailability,
  registrationForm,
  registrationGate,
  availabilityPendingMigration,
  theme,
  onSubmitRegistration,
}: PublicRegistrationSectionProps) {
  const router = useRouter();
  const firstOpenTicketId =
    ticketAvailability.find((t) => t.status === "open")?.categoryId ?? null;

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    firstOpenTicketId
  );
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateClientIdempotencyKey()
  );
  const [honeypot, setHoneypot] = useState("");
  const [fallbackName, setFallbackName] = useState("");
  const [fallbackEmail, setFallbackEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<
    Record<string, string>
  >({});
  const submissionLockRef = useRef(false);

  const primaryFg = getReadableForeground(theme.primaryColor);
  const accentFg = getReadableForeground(theme.accentColor);
  const isDarkCanvas = getReadableForeground(theme.backgroundColor) === "#FAF8F4";
  const headingFontCss = getBuilderFontCss(theme.fontFamily);

  const cardSurfaceStyle = {
    backgroundColor: isDarkCanvas
      ? "rgba(255, 255, 255, 0.08)"
      : "rgba(255, 255, 255, 0.92)",
    borderColor: isDarkCanvas
      ? "rgba(255, 255, 255, 0.16)"
      : "rgba(16, 25, 42, 0.12)",
  };

  const subtleSurfaceStyle = {
    backgroundColor: isDarkCanvas
      ? "rgba(255, 255, 255, 0.05)"
      : "rgba(16, 25, 42, 0.03)",
    borderColor: isDarkCanvas
      ? "rgba(255, 255, 255, 0.14)"
      : "rgba(16, 25, 42, 0.10)",
  };

  const inputBaseClass = cn(
    "w-full rounded-lg border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2",
    isDarkCanvas
      ? "border-white/20 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/40"
      : "border-[var(--border-default)] bg-white text-ink-900 placeholder:text-[var(--text-muted)] focus-visible:ring-cobalt-600/35"
  );

  const coreContactNeeds = useMemo(() => {
    if (!registrationForm) {
      return { needsName: false, needsEmail: false };
    }
    const { nameField, emailField } = detectCoreFormContactFields(
      registrationForm.fields
    );
    return {
      needsName: !nameField,
      needsEmail: !emailField,
    };
  }, [registrationForm]);

  const selectedTicket =
    ticketAvailability.find((t) => t.categoryId === selectedTicketId) ?? null;

  const submitDisabledReason =
    !selectedTicket || selectedTicket.status !== "open"
      ? "Select an available free ticket category above before completing registration."
      : null;

  const handleClearExternalFieldError = (fieldKey: string) => {
    setSubmitError(null);
    setServerFieldErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const copy = { ...prev };
      delete copy[fieldKey];
      return copy;
    });
  };

  const handleFormSubmit = async (
    answers: Record<string, DynamicAnswerValue>
  ) => {
    if (submissionLockRef.current || isSubmitting) {
      return;
    }

    if (!selectedTicket || selectedTicket.status !== "open") {
      setSubmitError("Please select an available ticket category first.");
      return;
    }

    // Validate fallback core attendee contact fields if organizer removed them
    const nextFallbackErrors: Record<string, string> = {};
    if (coreContactNeeds.needsName && fallbackName.trim().length < 2) {
      nextFallbackErrors.__core_name = "Full name is required (at least 2 characters).";
    }
    if (
      coreContactNeeds.needsEmail &&
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fallbackEmail.trim())
    ) {
      nextFallbackErrors.__core_email = "A valid email address is required.";
    }
    if (Object.keys(nextFallbackErrors).length > 0) {
      setServerFieldErrors(nextFallbackErrors);
      setSubmitError(Object.values(nextFallbackErrors)[0] ?? null);
      return;
    }

    submissionLockRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setServerFieldErrors({});

    try {
      if (onSubmitRegistration) {
        await onSubmitRegistration({
          eventId,
          ticketCategoryId: selectedTicket.categoryId,
          idempotencyKey,
          answers,
          fallbackName: coreContactNeeds.needsName
            ? fallbackName.trim()
            : undefined,
          fallbackEmail: coreContactNeeds.needsEmail
            ? fallbackEmail.trim()
            : undefined,
        });
        return;
      }

      const res = await submitPublicRegistrationAction({
        slug: eventSlug,
        ticketCategoryId: selectedTicket.categoryId,
        idempotencyKey,
        honeypot,
        fallbackName: coreContactNeeds.needsName
          ? fallbackName.trim()
          : undefined,
        fallbackEmail: coreContactNeeds.needsEmail
          ? fallbackEmail.trim()
          : undefined,
        answers,
      });

      if (!res.ok) {
        setSubmitError(res.error);
        if (res.fieldErrors) {
          setServerFieldErrors(res.fieldErrors);
        }
        // Rotate idempotency key for clean new attempts after explicit validation
        // or capacity rejection, while keeping same key on transient network throws.
        setIdempotencyKey(generateClientIdempotencyKey());
        setIsSubmitting(false);
        submissionLockRef.current = false;
        return;
      }

      // Keep lock active across navigation so impatient clicks cannot re-submit
      router.push(res.confirmationPath);
    } catch {
      setSubmitError(
        "A temporary network error interrupted your submission. Your entered answers are preserved—please click Complete Registration to retry safely."
      );
      setIsSubmitting(false);
      submissionLockRef.current = false;
    }
  };

  return (
    <div className="space-y-6">
      {/* Availability Gate Callout */}
      <div
        role="status"
        className="flex flex-col gap-2 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
        style={cardSurfaceStyle}
      >
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor:
                registrationGate.status === "open"
                  ? `${theme.accentColor}22`
                  : "rgba(180, 35, 24, 0.12)",
              color:
                registrationGate.status === "open"
                  ? theme.accentColor
                  : "#B42318",
            }}
          >
            {registrationGate.status === "open" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : registrationGate.status === "not_started" ? (
              <Clock className="h-4 w-4" />
            ) : registrationGate.status === "sold_out" ? (
              <AlertCircle className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
          </span>
          <div>
            <p className="text-sm font-semibold">{registrationGate.headline}</p>
            <p className="mt-0.5 text-xs leading-relaxed opacity-75">
              {registrationGate.message}
            </p>
          </div>
        </div>

        <div className="shrink-0 rounded-lg border border-current/10 px-3 py-1.5 text-xs font-medium tabular-nums opacity-85">
          {capacitySnapshot.remainingCapacity.toLocaleString()} of{" "}
          {capacitySnapshot.maxCapacity.toLocaleString()} event seats left
        </div>
      </div>

      {availabilityPendingMigration && (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed opacity-85"
          style={subtleSurfaceStyle}
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Live aggregate seat counters await database migration{" "}
            <code>20261210000500</code>. Configured pass capacities are shown
            below.
          </span>
        </div>
      )}

      {/* Free Ticket Pass Tiers */}
      {ticketAvailability.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              className="text-base font-semibold tracking-tight sm:text-lg"
              style={{ fontFamily: headingFontCss }}
            >
              Select a Free Pass
            </h3>
            <span className="text-xs opacity-70">
              All passes are complimentary
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Event ticket categories"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {ticketAvailability.map((ticket) => {
              const isOpen =
                ticket.status === "open" && registrationGate.canSelectTickets;
              const isSelected = isOpen && selectedTicketId === ticket.categoryId;

              return (
                <button
                  key={ticket.categoryId}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={!isOpen || isSubmitting}
                  onClick={() => {
                    if (isOpen && !isSubmitting) {
                      setSelectedTicketId(ticket.categoryId);
                      setSubmitError(null);
                      setIdempotencyKey(generateClientIdempotencyKey());
                    }
                  }}
                  className={cn(
                    "flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition-all",
                    isOpen
                      ? "cursor-pointer hover:shadow-sm"
                      : "cursor-not-allowed opacity-65"
                  )}
                  style={{
                    ...cardSurfaceStyle,
                    ...(isSelected
                      ? {
                          borderColor: theme.accentColor,
                          boxShadow: `0 0 0 2px ${theme.accentColor}33`,
                        }
                      : {}),
                  }}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <Ticket className="h-4 w-4 shrink-0 opacity-75" />
                        <span className="truncate text-sm font-semibold">
                          {ticket.name}
                        </span>
                      </div>
                      {ticket.description && (
                        <p className="text-xs leading-relaxed opacity-75">
                          {ticket.description}
                        </p>
                      )}
                    </div>

                    <span
                      className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: isSelected
                          ? theme.accentColor
                          : theme.primaryColor,
                        color: isSelected ? accentFg : primaryFg,
                      }}
                    >
                      Free
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-current/10 pt-2.5 text-[11px] opacity-85">
                    <span className="tabular-nums">
                      {ticket.isSoldOut
                        ? "0 seats remaining"
                        : `${ticket.remainingSeats.toLocaleString()} of ${ticket.quantity.toLocaleString()} seats left`}
                    </span>
                    <span
                      className={cn(
                        "font-semibold",
                        ticket.status === "sold_out" && "text-[#B42318]"
                      )}
                    >
                      {isSelected ? "Selected" : PASS_STATUS_LABEL[ticket.status]}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Global Submission Error */}
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-4 py-3 text-xs font-medium text-[var(--status-error-text)] sm:text-sm"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Dynamic Registration Form */}
      {registrationGate.canSelectTickets && registrationForm ? (
        <DynamicRegistrationForm
          form={registrationForm}
          mode="interactive"
          submitLabel="Complete Free Registration"
          submitDisabledReason={submitDisabledReason}
          onSubmitAnswers={handleFormSubmit}
          isSubmitting={isSubmitting}
          externalFieldErrors={serverFieldErrors}
          onClearExternalFieldError={handleClearExternalFieldError}
          uploadContext={
            organizationId
              ? { organizationId, eventId, eventSlug }
              : undefined
          }
          themeColors={theme}
          headingFontCss={headingFontCss}
          beforeSubmitSlot={
            <>
              {/* Anti-spam honeypot hidden from human users & screen readers */}
              <div
                aria-hidden="true"
                className="sr-only pointer-events-none h-0 overflow-hidden opacity-0"
              >
                <label htmlFor="niprix-website-hp">Leave this field empty</label>
                <input
                  id="niprix-website-hp"
                  name="website_url_confirm"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {(coreContactNeeds.needsName || coreContactNeeds.needsEmail) && (
                <div className="space-y-4 border-t border-current/10 pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-70">
                    Attendee Pass Details
                  </p>
                  {coreContactNeeds.needsName && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="niprix-core-name"
                        className="text-xs font-semibold sm:text-[13px]"
                      >
                        Full Name <span className="text-coral-500">*</span>
                      </label>
                      <input
                        id="niprix-core-name"
                        type="text"
                        required
                        value={fallbackName}
                        onChange={(e) => {
                          setFallbackName(e.target.value);
                          handleClearExternalFieldError("__core_name");
                        }}
                        placeholder="Enter your full name"
                        className={inputBaseClass}
                      />
                      {serverFieldErrors.__core_name && (
                        <p className="text-xs font-medium text-[#B42318]">
                          {serverFieldErrors.__core_name}
                        </p>
                      )}
                    </div>
                  )}

                  {coreContactNeeds.needsEmail && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="niprix-core-email"
                        className="text-xs font-semibold sm:text-[13px]"
                      >
                        Email Address <span className="text-coral-500">*</span>
                      </label>
                      <input
                        id="niprix-core-email"
                        type="email"
                        required
                        value={fallbackEmail}
                        onChange={(e) => {
                          setFallbackEmail(e.target.value);
                          handleClearExternalFieldError("__core_email");
                        }}
                        placeholder="you@example.com"
                        className={inputBaseClass}
                      />
                      {serverFieldErrors.__core_email && (
                        <p className="text-xs font-medium text-[#B42318]">
                          {serverFieldErrors.__core_email}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          }
        />
      ) : (
        <div
          className="rounded-2xl border p-6 text-center space-y-2"
          style={subtleSurfaceStyle}
        >
          <Lock className="mx-auto h-6 w-6 opacity-50" />
          <p className="text-sm font-semibold opacity-90">
            {registrationGate.headline}
          </p>
          <p className="mx-auto max-w-md text-xs leading-relaxed opacity-75">
            {registrationGate.message}
          </p>
        </div>
      )}
    </div>
  );
}
