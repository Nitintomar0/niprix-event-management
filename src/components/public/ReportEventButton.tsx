"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Flag, Loader2 } from "lucide-react";
import { reportPublicEventAction } from "@/app/event/[slug]/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const REPORT_REASONS = [
  "Spam or misleading event listing",
  "Fraudulent or impersonating organizer",
  "Inappropriate or unsafe content",
  "Privacy or personal data violation",
  "Harassment or abusive conduct",
  "Other policy concern",
] as const;

interface ReportEventButtonProps {
  eventSlug: string;
  eventName: string;
}

export function ReportEventButton({
  eventSlug,
  eventName,
}: ReportEventButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [description, setDescription] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
      if (submitted) {
        setSubmitted(false);
        setDescription("");
        setReason(REPORT_REASONS[0]);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await reportPublicEventAction({
        slug: eventSlug,
        reason,
        description,
        honeypot,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error while submitting report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpenChange(true)}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium opacity-75 transition-opacity hover:opacity-100 hover:underline cursor-pointer"
      >
        <Flag className="h-3 w-3" />
        Report Event
      </button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Flag className="h-4 w-4 text-coral-600" />
              Report Event Listing
            </DialogTitle>
            <DialogDescription>
              Flag{" "}
              <strong className="font-semibold text-ink-900">
                {eventName}
              </strong>{" "}
              for review by NIPRIX platform trust &amp; safety moderators.
            </DialogDescription>
          </DialogHeader>

          {submitted ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 text-xs text-[var(--status-success-text)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="leading-relaxed">
                  Thank you. Your report has been logged for platform
                  moderator review.
                </p>
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => handleOpenChange(false)}
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
              {/* Hidden spam trap */}
              <div aria-hidden="true" className="sr-only">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="report-event-reason"
                  className="block text-xs font-semibold text-ink-900"
                >
                  Reason <span className="text-coral-500">*</span>
                </label>
                <select
                  id="report-event-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={submitting}
                  className="h-9 w-full rounded-lg border border-input bg-surface px-3 text-xs font-medium text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {REPORT_REASONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="report-event-details"
                  className="block text-xs font-semibold text-ink-900"
                >
                  Additional Context{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    (Optional)
                  </span>
                </label>
                <textarea
                  id="report-event-details"
                  rows={3}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                  placeholder="Share any details that help moderators assess this listing..."
                  className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-xs text-ink-900 placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error-text)]"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => handleOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Submit Report"
                  )}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
