"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  Globe,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Ticket,
  User,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { getParticipantFileSignedUrlAction } from "@/app/dashboard/events/[eventId]/participants/actions";
import { formatRegistrationAnswerValue } from "@/lib/participants/export";
import { isUploadedFileAnswer } from "@/lib/registration-form/validation";
import { formatFileSize } from "@/lib/supabase/storage";
import type { ParticipantDetailRecord } from "@/types/participants";

interface ParticipantDetailDialogProps {
  open: boolean;
  isLoading: boolean;
  error: string | null;
  participant: ParticipantDetailRecord | null;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
}

const FIELD_TYPE_LABEL: Record<string, string> = {
  short_text: "Short Text",
  long_text: "Long Text",
  email: "Email",
  phone: "Phone",
  number: "Number",
  dropdown: "Dropdown",
  radio: "Radio",
  checkbox: "Checkbox",
  date: "Date",
  file: "File Upload",
};

export function ParticipantDetailDialog({
  open,
  isLoading,
  error,
  participant,
  onOpenChange,
  onRetry,
}: ParticipantDetailDialogProps) {
  const [downloadingAnswerId, setDownloadingAnswerId] = useState<string | null>(
    null
  );
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleDownloadAttachment = async (answerId: string) => {
    if (!participant || downloadingAnswerId) return;
    setDownloadingAnswerId(answerId);
    setDownloadError(null);
    try {
      const res = await getParticipantFileSignedUrlAction({
        registrationId: participant.id,
        answerId,
        scopedEventId: participant.eventId,
      });
      if (!res.ok) {
        setDownloadError(res.error);
        return;
      }
      window.open(res.signedUrl, "_blank", "noopener,noreferrer");
    } catch {
      setDownloadError("Unable to open attachment right now. Please retry.");
    } finally {
      setDownloadingAnswerId(null);
    }
  };

  const emailSentLabel = (() => {
    if (!participant?.emailSentAt) return null;
    const d = new Date(participant.emailSentAt);
    if (Number.isNaN(d.getTime())) return null;
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone: participant.eventTimezone,
        dateStyle: "medium",
        timeStyle: "short",
      }).format(d);
    } catch {
      return d.toUTCString();
    }
  })();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-6 max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cobalt-100 bg-cobalt-50 text-cobalt-700">
              <User className="h-4 w-4" />
            </span>
            Participant Registration Details
          </DialogTitle>
          <DialogDescription>
            Complete attendee record, pass allocation, email delivery status,
            and immutable form answer snapshots.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="mt-6 flex flex-col items-center justify-center gap-3 py-12 text-sm text-[var(--text-secondary)]">
            <Loader2 className="h-6 w-6 animate-spin text-cobalt-600" />
            <span>Loading participant record and historical answers...</span>
          </div>
        ) : error ? (
          <div className="mt-5 space-y-4 rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] p-4 text-xs sm:text-sm text-[var(--status-error-text)]">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : participant ? (
          <div className="mt-5 space-y-6">
            {/* Identity Header */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/80 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-ink-900">
                    {participant.participantName}
                  </h3>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-cobalt-700">
                    {participant.registrationCode}
                  </p>
                </div>
                <EventStatusBadge
                  kind="registration"
                  status={participant.status}
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-3 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2 text-ink-900">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span className="truncate">{participant.email}</span>
                </div>
                <div className="flex items-center gap-2 text-ink-900">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span>{participant.phone || "No phone provided"}</span>
                </div>
                <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span>
                    Registered {participant.registeredAtLabel} (
                    {participant.eventTimezone})
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <Ticket className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span>
                    {participant.ticketCategoryName} (
                    {participant.ticketQuantity.toLocaleString()} tier cap)
                  </span>
                </div>
              </div>
            </div>

            {/* Event Information */}
            <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Event Context
              </p>
              <p className="font-semibold text-sm text-ink-900">
                {participant.eventName}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-cobalt-600" />
                  {participant.eventDateLabel} · {participant.eventTimeLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {participant.eventMode === "online" ? (
                    <Globe className="h-3.5 w-3.5 text-cobalt-600" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5 text-cobalt-600" />
                  )}
                  {participant.eventMode === "online"
                    ? "Online Event"
                    : participant.venueName || "Venue Confirmed"}
                </span>
              </div>
            </div>

            {/* Confirmation Email Delivery Status (Sanitized) */}
            <div className="rounded-xl border border-[var(--border-subtle)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Confirmation Email Status
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {participant.emailDeliveryStatus === "sent" ? (
                    <CheckCircle2 className="h-4 w-4 text-[var(--status-success-text)]" />
                  ) : (
                    <Mail className="h-4 w-4 text-[var(--text-muted)]" />
                  )}
                  <span className="font-medium text-ink-900">
                    {participant.emailDeliveryStatus === "sent"
                      ? `Delivered via Resend${emailSentLabel ? ` on ${emailSentLabel}` : ""}`
                      : participant.emailDeliveryStatus === "failed"
                        ? "Automated email delivery failed (seat remains valid)"
                        : participant.emailDeliveryStatus === "not_configured"
                          ? "Email provider was not configured when registered"
                          : "Dispatch pending"}
                  </span>
                </div>
                {participant.emailAttempts > 0 && (
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    Attempts: {participant.emailAttempts}
                  </span>
                )}
              </div>
            </div>

            {/* Submitted Registration Answers (Historical Snapshots) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <ClipboardList className="h-4 w-4 text-cobalt-600" />
                  <h4 className="font-display text-sm font-semibold text-ink-900">
                    Submitted Registration Answers ({participant.answers.length})
                  </h4>
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Historical snapshots preserved
                </span>
              </div>

              {participant.answers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-5 text-center text-xs text-[var(--text-muted)]">
                  No custom form answers recorded for this registration.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-surface">
                  {participant.answers.map((ans) => {
                    const formatted = formatRegistrationAnswerValue(
                      ans.answer,
                      ans.fieldType
                    );
                    const isArray = Array.isArray(ans.answer);

                    const fileAnswer =
                      ans.fieldType === "file" &&
                      isUploadedFileAnswer(ans.answer)
                        ? ans.answer
                        : null;

                    return (
                      <div key={ans.id} className="p-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-ink-900">
                              {ans.fieldLabel}
                            </span>
                            {ans.registrationFieldId === null && (
                              <Badge variant="muted" className="text-[10px]">
                                Archived field
                              </Badge>
                            )}
                          </div>
                          <span className="rounded bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                            {FIELD_TYPE_LABEL[ans.fieldType] ?? ans.fieldType}
                          </span>
                        </div>

                        {fileAnswer ? (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-ivory-soft/70 px-3 py-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText className="h-4 w-4 shrink-0 text-cobalt-700" />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-ink-900">
                                  {fileAnswer.fileName}
                                </p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                                  <Lock className="h-3 w-3" />
                                  <span>
                                    {fileAnswer.mimeType
                                      .split("/")[1]
                                      ?.toUpperCase() ?? "FILE"}
                                  </span>
                                  <span>·</span>
                                  <span>
                                    {formatFileSize(fileAnswer.sizeBytes)}
                                  </span>
                                </p>
                              </div>
                            </div>

                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={downloadingAnswerId === ans.id}
                              onClick={() =>
                                void handleDownloadAttachment(ans.id)
                              }
                            >
                              {downloadingAnswerId === ans.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                              Download File
                            </Button>
                          </div>
                        ) : isArray && Array.isArray(ans.answer) ? (
                          ans.answer.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {ans.answer.map((choice, idx) => (
                                <Badge
                                  key={`${ans.id}-${idx}`}
                                  variant="outline"
                                  className="text-xs font-normal"
                                >
                                  {String(choice)}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs italic text-[var(--text-muted)]">
                              No options selected
                            </p>
                          )
                        ) : formatted ? (
                          <p className="whitespace-pre-line break-words text-sm text-ink-900">
                            {formatted}
                          </p>
                        ) : (
                          <p className="text-xs italic text-[var(--text-muted)]">
                            Left blank
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {downloadError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error-text)]"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{downloadError}</span>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
