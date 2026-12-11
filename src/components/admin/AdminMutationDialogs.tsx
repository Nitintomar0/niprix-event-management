"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Loader2,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import {
  adminModerateEventAction,
  adminReviewReportAction,
  adminUpdateOrganizationStatusAction,
} from "@/lib/admin/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function OrganizationStatusControl({
  organizationId,
  organizationName,
  currentStatus,
}: {
  organizationId: string;
  organizationName: string;
  currentStatus: "active" | "inactive" | "suspended";
}) {
  const router = useRouter();
  const [targetStatus, setTargetStatus] = useState<
    "active" | "inactive" | "suspended" | null
  >(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!targetStatus || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminUpdateOrganizationStatusAction({
        organizationId,
        status: targetStatus,
        reason,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setTargetStatus(null);
      setReason("");
      router.refresh();
    } catch {
      setError("Network error updating organization status.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {currentStatus !== "active" && (
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => {
              setError(null);
              setReason("");
              setTargetStatus("active");
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Activate Organization
          </Button>
        )}
        {currentStatus !== "inactive" && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setError(null);
              setReason("");
              setTargetStatus("inactive");
            }}
          >
            Set Inactive
          </Button>
        )}
        {currentStatus !== "suspended" && (
          <Button
            type="button"
            size="sm"
            variant="ink"
            className="bg-[#B42318] hover:bg-[#911C13]"
            onClick={() => {
              setError(null);
              setReason("");
              setTargetStatus("suspended");
            }}
          >
            <Ban className="h-3.5 w-3.5" />
            Suspend Organization
          </Button>
        )}
      </div>

      <Dialog
        open={Boolean(targetStatus)}
        onOpenChange={(open) => {
          if (!open && !busy) setTargetStatus(null);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-base">
              Change Organization Status to &ldquo;{targetStatus}&rdquo;
            </DialogTitle>
            <DialogDescription>
              Update{" "}
              <strong className="font-semibold text-ink-900">
                {organizationName}
              </strong>
              . Inactive or suspended organizations immediately lose dashboard
              access and their public events are hidden under RLS.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleConfirm(e)} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-org-reason"
                className="block text-xs font-semibold text-ink-900"
              >
                Administrative Reason <span className="text-coral-500">*</span>
              </label>
              <textarea
                id="admin-org-reason"
                rows={3}
                required
                minLength={3}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={busy}
                placeholder="Document why this status change is being applied..."
                className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-xs text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setTargetStatus(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Confirm Status Change"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EventModerationButton({
  eventId,
  eventName,
  moderationStatus,
}: {
  eventId: string;
  eventName: string;
  moderationStatus: "approved" | "taken_down";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const action = moderationStatus === "taken_down" ? "restore" : "take_down";

  const handleConfirm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminModerateEventAction({ eventId, action, reason });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      setReason("");
      router.refresh();
    } catch {
      setError("Network error updating event moderation state.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={action === "take_down" ? "outline" : "primary"}
        onClick={() => {
          setError(null);
          setReason("");
          setOpen(true);
        }}
        className={
          action === "take_down"
            ? "border-[var(--status-error-border)] text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)]"
            : undefined
        }
      >
        {action === "take_down" ? (
          <>
            <ShieldAlert className="h-3.5 w-3.5" />
            Take Down
          </>
        ) : (
          <>
            <RotateCcw className="h-3.5 w-3.5" />
            Restore
          </>
        )}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !busy) setOpen(false);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-base">
              {action === "take_down"
                ? "Take Down Public Event"
                : "Restore Event Visibility"}
            </DialogTitle>
            <DialogDescription>
              {action === "take_down" ? (
                <>
                  Taking down{" "}
                  <strong className="font-semibold text-ink-900">
                    {eventName}
                  </strong>{" "}
                  immediately hides its public page and closes new
                  registrations. Organizers cannot self-restore moderated events.
                </>
              ) : (
                <>
                  Restoring{" "}
                  <strong className="font-semibold text-ink-900">
                    {eventName}
                  </strong>{" "}
                  returns moderation status to approved.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleConfirm(e)} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor={`mod-reason-${eventId}`}
                className="block text-xs font-semibold text-ink-900"
              >
                Moderation Reason <span className="text-coral-500">*</span>
              </label>
              <textarea
                id={`mod-reason-${eventId}`}
                rows={3}
                required
                minLength={3}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={busy}
                placeholder="Explain the policy basis for this moderation decision..."
                className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-xs text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Applying...
                  </>
                ) : action === "take_down" ? (
                  "Confirm Take Down"
                ) : (
                  "Confirm Restore"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ReportReviewControls({
  reportId,
  eventName,
  currentStatus,
  eventModerationStatus,
}: {
  reportId: string;
  eventName: string;
  currentStatus: "open" | "reviewed" | "resolved" | "dismissed";
  eventModerationStatus: "approved" | "taken_down";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"reviewed" | "resolved" | "dismissed">(
    currentStatus === "open" ? "resolved" : currentStatus
  );
  const [notes, setNotes] = useState("");
  const [takeDownEvent, setTakeDownEvent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminReviewReportAction({
        reportId,
        status,
        notes,
        takeDownEvent: status === "resolved" && takeDownEvent,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error saving report decision.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={currentStatus === "open" ? "primary" : "outline"}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {currentStatus === "open" ? "Review Report" : "Update Decision"}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !busy) setOpen(false);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-base">
              Review Report for {eventName}
            </DialogTitle>
            <DialogDescription>
              Record moderator outcome and optionally take down the reported
              event in a single audited action.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor={`rep-status-${reportId}`}
                className="block text-xs font-semibold text-ink-900"
              >
                Resolution Status
              </label>
              <select
                id={`rep-status-${reportId}`}
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value as "reviewed" | "resolved" | "dismissed"
                  )
                }
                disabled={busy}
                className="h-9 w-full rounded-lg border border-input bg-surface px-3 text-xs font-medium text-ink-900"
              >
                <option value="reviewed">Reviewed (Monitoring)</option>
                <option value="resolved">Resolved (Action Taken)</option>
                <option value="dismissed">Dismissed (No Violation)</option>
              </select>
            </div>

            {status === "resolved" && eventModerationStatus !== "taken_down" && (
              <label className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={takeDownEvent}
                  onChange={(e) => setTakeDownEvent(e.target.checked)}
                  disabled={busy}
                  className="mt-0.5 h-4 w-4 rounded accent-coral-600"
                />
                <span>
                  Also <strong>take down this event publicly</strong>{" "}
                  immediately and close registration.
                </span>
              </label>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor={`rep-notes-${reportId}`}
                className="block text-xs font-semibold text-ink-900"
              >
                Moderator Notes
              </label>
              <textarea
                id={`rep-notes-${reportId}`}
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={busy}
                placeholder="Summary of review findings..."
                className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-xs text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Decision"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
