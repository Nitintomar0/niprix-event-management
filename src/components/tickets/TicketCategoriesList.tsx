"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  Edit3,
  Plus,
  Sparkles,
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
import { EmptyState } from "@/components/common/EmptyState";
import { TicketAvailabilityBadge } from "@/components/tickets/TicketAvailabilityBadge";
import { QUICK_ADD_TICKET_TEMPLATES } from "@/lib/tickets/defaults";
import { normalizeTicketCategoryName } from "@/lib/tickets/validation";
import { getTicketCategoryAvailability } from "@/lib/tickets/capacity";
import { resolveSafeEventTimeZone } from "@/lib/events/validation";
import type {
  EventCapacitySnapshot,
  TicketCategoryRecord,
} from "@/types/tickets";

interface TicketCategoriesListProps {
  categories: TicketCategoryRecord[];
  snapshot: EventCapacitySnapshot;
  eventTimezone: string;
  eventMaxCapacity: number;
  disabled?: boolean;
  onQuickAdd: (templateKey: string) => void;
  onOpenCreate: () => void;
  onOpenEdit: (category: TicketCategoryRecord) => void;
  onToggleActive: (categoryId: string) => void;
  onMove: (categoryId: string, direction: "up" | "down") => void;
  onRemoveOrArchive: (categoryId: string) => void;
}

function formatShortWindow(
  startAt: string | null,
  endAt: string | null,
  timezone: string
): string {
  if (!startAt && !endAt) {
    return "Inherits event window";
  }

  const fmt = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone: resolveSafeEventTimeZone(timezone),
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(d);
    } catch {
      return d.toISOString();
    }
  };

  if (startAt && endAt) return `${fmt(startAt)} – ${fmt(endAt)}`;
  if (startAt) return `From ${fmt(startAt)}`;
  return `Until ${fmt(endAt!)}`;
}

export function TicketCategoriesList({
  categories,
  snapshot,
  eventTimezone,
  eventMaxCapacity,
  disabled = false,
  onQuickAdd,
  onOpenCreate,
  onOpenEdit,
  onToggleActive,
  onMove,
  onRemoveOrArchive,
}: TicketCategoriesListProps) {
  const [confirmTarget, setConfirmTarget] =
    useState<TicketCategoryRecord | null>(null);

  const existingNormalizedNames = new Set(
    categories.map((cat) => normalizeTicketCategoryName(cat.name))
  );

  const remainingCapacityHeadroom = Math.max(
    0,
    eventMaxCapacity - snapshot.totalAllocatedActive
  );

  return (
    <>
      <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
        {/* Header + Quick-Add Templates */}
        <div className="border-b border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">
                Free Ticket Categories
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Create free pass tiers, allocate seats within{" "}
                <strong className="font-semibold text-ink-900 tabular-nums">
                  {eventMaxCapacity.toLocaleString()}
                </strong>{" "}
                capacity, and reorder how passes appear to visitors.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={disabled}
              onClick={onOpenCreate}
              className="self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              Add Custom Category
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)] mr-1">
              <Sparkles className="h-3.5 w-3.5 text-cobalt-600" />
              Quick Add:
            </span>
            {QUICK_ADD_TICKET_TEMPLATES.map((tpl) => {
              const alreadyExists = existingNormalizedNames.has(
                normalizeTicketCategoryName(tpl.name)
              );
              return (
                <Button
                  key={tpl.key}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled || alreadyExists}
                  onClick={() => onQuickAdd(tpl.key)}
                  title={
                    alreadyExists
                      ? `${tpl.name} already exists in this event`
                      : `Add ${tpl.name}`
                  }
                  className="h-8 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {tpl.name}
                  {alreadyExists && (
                    <span className="text-[10px] text-[var(--text-muted)]">
                      (Added)
                    </span>
                  )}
                </Button>
              );
            })}
            <span className="ml-auto text-[11px] text-[var(--text-muted)] tabular-nums">
              {remainingCapacityHeadroom.toLocaleString()} unallocated seats left
            </span>
          </div>
        </div>

        {/* Empty State */}
        {categories.length === 0 ? (
          <div className="p-6 sm:p-10">
            <EmptyState
              icon={Ticket}
              title="No ticket categories configured yet"
              description="Add at least one free pass category — such as General, Student Pass, or VIP — to allocate your event seats before opening registration."
              actionLabel={disabled ? undefined : "Quick Add General Pass"}
              onAction={disabled ? undefined : () => onQuickAdd("general")}
            />
          </div>
        ) : (
          <>
            {/* Desktop Structured Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-ivory-soft/60 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    <th className="py-3 pl-6 pr-3">Order</th>
                    <th className="py-3 px-3">Ticket Category</th>
                    <th className="py-3 px-3">Allocated / Occupied</th>
                    <th className="py-3 px-3">Remaining</th>
                    <th className="py-3 px-3">Registration Window</th>
                    <th className="py-3 px-3">Availability</th>
                    <th className="py-3 pl-3 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {categories.map((category, index) => {
                    const availability = getTicketCategoryAvailability(
                      category,
                      snapshot,
                      { requirePublishedAndOpen: false }
                    );
                    const hasHistory = category.totalRegistrations > 0;
                    const occupancyPercent =
                      category.quantity > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (category.activeRegistrations /
                                category.quantity) *
                                100
                            )
                          )
                        : 0;

                    return (
                      <tr
                        key={category.id}
                        className={`transition-colors hover:bg-ivory-soft/50 ${
                          !category.isActive ? "bg-surface-muted/40" : ""
                        }`}
                      >
                        <td className="py-4 pl-6 pr-3 align-top">
                          <div className="flex items-center gap-1">
                            <span className="w-5 text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                              {index + 1}
                            </span>
                            <div className="flex flex-col">
                              <button
                                type="button"
                                disabled={disabled || index === 0}
                                onClick={() => onMove(category.id, "up")}
                                aria-label={`Move ${category.name} up`}
                                className="rounded p-0.5 text-[var(--text-muted)] hover:bg-surface-muted hover:text-ink-900 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  disabled || index === categories.length - 1
                                }
                                onClick={() => onMove(category.id, "down")}
                                aria-label={`Move ${category.name} down`}
                                className="rounded p-0.5 text-[var(--text-muted)] hover:bg-surface-muted hover:text-ink-900 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-3 align-top max-w-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-ink-900">
                              {category.name}
                            </span>
                            <Badge variant="blue" className="text-[10px] px-2 py-0">
                              Free
                            </Badge>
                          </div>
                          {category.description && (
                            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                              {category.description}
                            </p>
                          )}
                          {hasHistory && (
                            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                              {category.totalRegistrations.toLocaleString()}{" "}
                              historical registration record(s)
                            </p>
                          )}
                        </td>

                        <td className="py-4 px-3 align-top min-w-[150px]">
                          <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                            <span className="font-semibold text-ink-900">
                              {category.activeRegistrations.toLocaleString()} /{" "}
                              {category.quantity.toLocaleString()}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {occupancyPercent}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className="h-full rounded-full bg-cobalt-600 transition-all"
                              style={{ width: `${occupancyPercent}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-4 px-3 align-top text-xs font-semibold text-ink-900 tabular-nums whitespace-nowrap">
                          {availability.remainingSeats.toLocaleString()} seats
                        </td>

                        <td className="py-4 px-3 align-top text-xs text-[var(--text-secondary)] max-w-[180px]">
                          {formatShortWindow(
                            category.registrationStartAt,
                            category.registrationEndAt,
                            eventTimezone
                          )}
                        </td>

                        <td className="py-4 px-3 align-top">
                          <TicketAvailabilityBadge
                            status={availability.status}
                          />
                        </td>

                        <td className="py-4 pl-3 pr-6 align-top">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={disabled}
                              onClick={() => onToggleActive(category.id)}
                              className="h-8 px-2.5 text-xs"
                            >
                              {category.isActive ? "Disable" : "Enable"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={disabled}
                              onClick={() => onOpenEdit(category)}
                              aria-label={`Edit ${category.name}`}
                              className="h-8 px-2.5 text-xs"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={disabled}
                              onClick={() => setConfirmTarget(category)}
                              aria-label={
                                hasHistory
                                  ? `Archive ${category.name}`
                                  : `Delete ${category.name}`
                              }
                              title={
                                hasHistory
                                  ? "Has registration history — will archive (disable) safely"
                                  : "Delete ticket category"
                              }
                              className="h-8 px-2 text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)]"
                            >
                              {hasHistory ? (
                                <Archive className="h-3.5 w-3.5" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Card Stack */}
            <div className="divide-y divide-[var(--border-subtle)] lg:hidden">
              {categories.map((category, index) => {
                const availability = getTicketCategoryAvailability(
                  category,
                  snapshot,
                  { requirePublishedAndOpen: false }
                );
                const hasHistory = category.totalRegistrations > 0;

                return (
                  <div
                    key={category.id}
                    className={`p-4 sm:p-5 space-y-3 ${
                      !category.isActive ? "bg-surface-muted/40" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                            #{index + 1}
                          </span>
                          <h3 className="font-semibold text-sm text-ink-900">
                            {category.name}
                          </h3>
                          <Badge variant="blue" className="text-[10px] px-2 py-0">
                            Free
                          </Badge>
                        </div>
                        {category.description && (
                          <p className="text-xs text-[var(--text-secondary)]">
                            {category.description}
                          </p>
                        )}
                      </div>
                      <TicketAvailabilityBadge
                        status={availability.status}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/60 p-3 text-xs">
                      <div>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Occupied / Capacity
                        </span>
                        <p className="mt-0.5 font-semibold text-ink-900 tabular-nums">
                          {category.activeRegistrations.toLocaleString()} /{" "}
                          {category.quantity.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Remaining
                        </span>
                        <p className="mt-0.5 font-semibold text-ink-900 tabular-nums">
                          {availability.remainingSeats.toLocaleString()} seats
                        </p>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Registration Window
                        </span>
                        <p className="mt-0.5 text-[var(--text-secondary)]">
                          {formatShortWindow(
                            category.registrationStartAt,
                            category.registrationEndAt,
                            eventTimezone
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={disabled || index === 0}
                          onClick={() => onMove(category.id, "up")}
                          aria-label={`Move ${category.name} up`}
                          className="h-8 px-2"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={
                            disabled || index === categories.length - 1
                          }
                          onClick={() => onMove(category.id, "down")}
                          aria-label={`Move ${category.name} down`}
                          className="h-8 px-2"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={disabled}
                          onClick={() => onToggleActive(category.id)}
                          className="h-8 px-2.5 text-xs"
                        >
                          {category.isActive ? "Disable" : "Enable"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={disabled}
                          onClick={() => onOpenEdit(category)}
                          className="h-8 px-2.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={disabled}
                          onClick={() => setConfirmTarget(category)}
                          className="h-8 px-2 text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)]"
                        >
                          {hasHistory ? (
                            <Archive className="h-3.5 w-3.5" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* Safe Delete / Historical Archive Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setConfirmTarget(null);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-coral-500" />
              {confirmTarget && confirmTarget.totalRegistrations > 0
                ? "Archive ticket category?"
                : "Delete ticket category?"}
            </DialogTitle>
            <DialogDescription>
              {confirmTarget && confirmTarget.totalRegistrations > 0 ? (
                <>
                  <strong className="font-semibold text-ink-900">
                    {confirmTarget.name}
                  </strong>{" "}
                  is referenced by{" "}
                  <strong className="font-semibold text-ink-900 tabular-nums">
                    {confirmTarget.totalRegistrations.toLocaleString()}
                  </strong>{" "}
                  historical registration(s). To protect participant history, it
                  will be disabled (archived) rather than permanently deleted.
                </>
              ) : (
                <>
                  Remove{" "}
                  <strong className="font-semibold text-ink-900">
                    {confirmTarget?.name}
                  </strong>{" "}
                  from your event&apos;s ticket categories? Save changes afterward
                  to persist this removal.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmTarget(null)}
            >
              Keep Category
            </Button>
            <Button
              type="button"
              variant="ink"
              size="sm"
              onClick={() => {
                if (confirmTarget) {
                  onRemoveOrArchive(confirmTarget.id);
                  setConfirmTarget(null);
                }
              }}
            >
              {confirmTarget && confirmTarget.totalRegistrations > 0
                ? "Archive (Disable)"
                : "Remove Category"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
