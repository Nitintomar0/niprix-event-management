"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, RotateCcw, Ticket } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MAX_PG_INTEGER,
  resolveSafeEventTimeZone,
  utcIsoToWallClock,
  wallClockToUtcIso,
} from "@/lib/events/validation";
import {
  MAX_TICKET_DESCRIPTION_LENGTH,
  MAX_TICKET_NAME_LENGTH,
  normalizeTicketCategoryName,
} from "@/lib/tickets/validation";
import type { TicketCategoryRecord } from "@/types/tickets";

export interface TicketCategoryDraftValues {
  id: string;
  name: string;
  description: string;
  quantity: number;
  isActive: boolean;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
}

interface TicketCategoryFormDialogProps {
  open: boolean;
  mode: "create" | "edit";
  initialCategory: TicketCategoryRecord | null;
  existingCategories: TicketCategoryRecord[];
  eventMaxCapacity: number;
  eventTimezone: string;
  suggestedDefaultQuantity: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: (values: TicketCategoryDraftValues) => void;
}

function TicketCategoryFormBody({
  mode,
  initialCategory,
  existingCategories,
  eventMaxCapacity,
  eventTimezone,
  suggestedDefaultQuantity,
  onOpenChange,
  onConfirm,
}: Omit<TicketCategoryFormDialogProps, "open">) {
  const safeTimezone = resolveSafeEventTimeZone(eventTimezone);

  const [name, setName] = useState(() =>
    mode === "edit" && initialCategory ? initialCategory.name : ""
  );
  const [description, setDescription] = useState(() =>
    mode === "edit" && initialCategory ? initialCategory.description : ""
  );
  const [quantityInput, setQuantityInput] = useState(() =>
    mode === "edit" && initialCategory
      ? String(initialCategory.quantity)
      : String(Math.max(1, suggestedDefaultQuantity))
  );
  const [isActive, setIsActive] = useState(() =>
    mode === "edit" && initialCategory ? initialCategory.isActive : true
  );
  const [startLocal, setStartLocal] = useState(() =>
    mode === "edit" && initialCategory?.registrationStartAt
      ? utcIsoToWallClock(initialCategory.registrationStartAt, safeTimezone)
      : ""
  );
  const [endLocal, setEndLocal] = useState(() =>
    mode === "edit" && initialCategory?.registrationEndAt
      ? utcIsoToWallClock(initialCategory.registrationEndAt, safeTimezone)
      : ""
  );
  const [error, setError] = useState<string | null>(null);

  const activeRegistrations = initialCategory?.activeRegistrations ?? 0;
  const totalRegistrations = initialCategory?.totalRegistrations ?? 0;

  const otherActiveAllocated = useMemo(() => {
    return existingCategories
      .filter((cat) => cat.id !== initialCategory?.id && cat.isActive)
      .reduce((sum, cat) => sum + cat.quantity, 0);
  }, [existingCategories, initialCategory?.id]);

  const remainingAllocatable = Math.max(0, eventMaxCapacity - otherActiveAllocated);

  const parsedQuantity = Number(quantityInput);
  const projectedTotalActive =
    otherActiveAllocated +
    (isActive && Number.isInteger(parsedQuantity) && parsedQuantity > 0
      ? parsedQuantity
      : 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Ticket category name is required.");
      return;
    }
    if (trimmedName.length > MAX_TICKET_NAME_LENGTH) {
      setError(
        `Ticket category name cannot exceed ${MAX_TICKET_NAME_LENGTH} characters.`
      );
      return;
    }

    const normalizedName = normalizeTicketCategoryName(trimmedName);
    const duplicate = existingCategories.find(
      (cat) =>
        cat.id !== initialCategory?.id &&
        normalizeTicketCategoryName(cat.name) === normalizedName
    );
    if (duplicate) {
      setError(
        `Another ticket category named "${duplicate.name}" already exists for this event.`
      );
      return;
    }

    const trimmedDescription = description.trim();
    if (trimmedDescription.length > MAX_TICKET_DESCRIPTION_LENGTH) {
      setError(
        `Description cannot exceed ${MAX_TICKET_DESCRIPTION_LENGTH} characters.`
      );
      return;
    }

    const qty = Number(quantityInput);
    if (!Number.isInteger(qty) || qty < 1) {
      setError("Quantity must be a positive whole number (at least 1).");
      return;
    }
    if (qty > MAX_PG_INTEGER) {
      setError(`Quantity cannot exceed ${MAX_PG_INTEGER.toLocaleString()}.`);
      return;
    }
    if (qty < activeRegistrations) {
      setError(
        `Quantity cannot be reduced below ${activeRegistrations.toLocaleString()} occupied registration(s).`
      );
      return;
    }
    if (isActive && otherActiveAllocated + qty > eventMaxCapacity) {
      setError(
        `Active ticket allocations (${(otherActiveAllocated + qty).toLocaleString()}) would exceed maximum event capacity (${eventMaxCapacity.toLocaleString()}). Maximum available allocation for this active category is ${remainingAllocatable.toLocaleString()}.`
      );
      return;
    }

    const regStartIso = startLocal.trim()
      ? wallClockToUtcIso(startLocal.trim(), safeTimezone)
      : null;
    if (startLocal.trim() && !regStartIso) {
      setError("Invalid override start date/time.");
      return;
    }

    const regEndIso = endLocal.trim()
      ? wallClockToUtcIso(endLocal.trim(), safeTimezone)
      : null;
    if (endLocal.trim() && !regEndIso) {
      setError("Invalid override end date/time.");
      return;
    }

    if (regStartIso && regEndIso) {
      if (new Date(regEndIso).getTime() <= new Date(regStartIso).getTime()) {
        setError(
          "Override registration end date/time must be after the override start date/time."
        );
        return;
      }
    }

    onConfirm({
      id: initialCategory?.id ?? "",
      name: trimmedName,
      description: trimmedDescription,
      quantity: qty,
      isActive,
      registrationStartAt: regStartIso,
      registrationEndAt: regEndIso,
    });
    onOpenChange(false);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="ticket-category-name"
          className="block text-xs font-semibold text-ink-900"
        >
          Pass / Category Name <span className="text-coral-500">*</span>
        </label>
        <Input
          id="ticket-category-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_TICKET_NAME_LENGTH}
          placeholder="e.g. General Admission, Student Pass, VIP"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="ticket-category-description"
            className="block text-xs font-semibold text-ink-900"
          >
            Description{" "}
            <span className="font-normal text-[var(--text-muted)]">
              (Optional)
            </span>
          </label>
          <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {description.length}/{MAX_TICKET_DESCRIPTION_LENGTH}
          </span>
        </div>
        <textarea
          id="ticket-category-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={MAX_TICKET_DESCRIPTION_LENGTH}
          rows={2}
          placeholder="Brief pass perks or eligibility note shown to attendees"
          className="flex min-h-[74px] w-full rounded-[10px] border border-[var(--border-default)] bg-surface px-3 py-2 text-sm text-ink-900 placeholder:text-[var(--text-muted)] transition-colors focus:border-cobalt-600 focus:outline-none focus:ring-2 focus:ring-cobalt-600/20"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="ticket-category-quantity"
            className="block text-xs font-semibold text-ink-900"
          >
            Allocated Quantity <span className="text-coral-500">*</span>
          </label>
          <Input
            id="ticket-category-quantity"
            type="number"
            min={Math.max(1, activeRegistrations)}
            step={1}
            value={quantityInput}
            onChange={(e) => setQuantityInput(e.target.value)}
            className="tabular-nums"
          />
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {activeRegistrations > 0
              ? `Occupied floor: ${activeRegistrations.toLocaleString()} · `
              : ""}
            Max active headroom: {remainingAllocatable.toLocaleString()}
          </p>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-ink-900">
            Category Status
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            onClick={() => setIsActive((prev) => !prev)}
            className={`flex h-10 w-full items-center justify-between rounded-[10px] border px-3 text-xs font-medium transition-colors cursor-pointer ${
              isActive
                ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
                : "border-[var(--border-default)] bg-surface-muted text-[var(--text-secondary)]"
            }`}
          >
            <span>{isActive ? "Active & Claimable" : "Disabled / Hidden"}</span>
            <span
              className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                isActive ? "bg-[var(--status-success-text)]" : "bg-ink-900/20"
              }`}
            >
              <span
                className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  isActive ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </span>
          </button>
          {totalRegistrations > 0 && !isActive && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Disabling hides this pass from new attendees while preserving{" "}
              {totalRegistrations.toLocaleString()} historical record(s).
            </p>
          )}
        </div>
      </div>

      {projectedTotalActive > eventMaxCapacity && (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-text)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Active allocations would reach{" "}
            <strong className="tabular-nums">
              {projectedTotalActive.toLocaleString()}
            </strong>{" "}
            of{" "}
            <strong className="tabular-nums">
              {eventMaxCapacity.toLocaleString()}
            </strong>{" "}
            event seats.
          </span>
        </div>
      )}

      {/* Optional Per-Category Registration Window Overrides */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/70 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 text-cobalt-700" />
            <span className="text-xs font-semibold text-ink-900">
              Optional Registration Window Override
            </span>
          </div>
          {(startLocal || endLocal) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setStartLocal("");
                setEndLocal("");
              }}
              className="h-7 px-2 text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              Use Event Window
            </Button>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
          Leave blank to inherit your event&apos;s main registration window.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="ticket-cat-start"
              className="block text-[11px] font-medium text-ink-900"
            >
              Category Start ({safeTimezone})
            </label>
            <input
              id="ticket-cat-start"
              type="datetime-local"
              value={startLocal}
              onChange={(e) => setStartLocal(e.target.value)}
              className="flex h-9 w-full rounded-lg border border-[var(--border-default)] bg-surface px-2.5 text-xs text-ink-900 focus:border-cobalt-600 focus:outline-none focus:ring-2 focus:ring-cobalt-600/20"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="ticket-cat-end"
              className="block text-[11px] font-medium text-ink-900"
            >
              Category End ({safeTimezone})
            </label>
            <input
              id="ticket-cat-end"
              type="datetime-local"
              value={endLocal}
              onChange={(e) => setEndLocal(e.target.value)}
              className="flex h-9 w-full rounded-lg border border-[var(--border-default)] bg-surface px-2.5 text-xs text-ink-900 focus:border-cobalt-600 focus:outline-none focus:ring-2 focus:ring-cobalt-600/20"
            />
          </div>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error-text)]"
        >
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm">
          {mode === "create" ? "Add Ticket Category" : "Apply Changes"}
        </Button>
      </div>
    </form>
  );
}

export function TicketCategoryFormDialog({
  open,
  mode,
  initialCategory,
  existingCategories,
  eventMaxCapacity,
  eventTimezone,
  suggestedDefaultQuantity,
  onOpenChange,
  onConfirm,
}: TicketCategoryFormDialogProps) {
  const safeTimezone = resolveSafeEventTimeZone(eventTimezone);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6 max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cobalt-50 text-cobalt-700 border border-cobalt-100">
              <Ticket className="h-4 w-4" />
            </span>
            {mode === "create"
              ? "Add Free Ticket Category"
              : "Edit Ticket Category"}
          </DialogTitle>
          <DialogDescription>
            All NIPRIX passes are free to claim. Configure seat quantity and
            optional registration window overrides in {safeTimezone}.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <TicketCategoryFormBody
            key={`${mode}:${initialCategory?.id ?? "new"}`}
            mode={mode}
            initialCategory={initialCategory}
            existingCategories={existingCategories}
            eventMaxCapacity={eventMaxCapacity}
            eventTimezone={eventTimezone}
            suggestedDefaultQuantity={suggestedDefaultQuantity}
            onOpenChange={onOpenChange}
            onConfirm={onConfirm}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
