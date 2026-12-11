"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Edit3,
  LayoutTemplate,
  Loader2,
  Plus,
  Rocket,
  Save,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CapacityOverviewCards } from "@/components/tickets/CapacityOverviewCards";
import { RegistrationWindowCard } from "@/components/tickets/RegistrationWindowCard";
import { TicketCategoriesList } from "@/components/tickets/TicketCategoriesList";
import {
  TicketCategoryFormDialog,
  type TicketCategoryDraftValues,
} from "@/components/tickets/TicketCategoryFormDialog";
import { saveTicketsWorkspaceAction } from "@/app/dashboard/events/[eventId]/tickets/actions";
import {
  getEventCapacitySnapshot,
  validateTicketAllocation,
} from "@/lib/tickets/capacity";
import {
  QUICK_ADD_TICKET_TEMPLATES,
  createBlankTicketCategory,
  createTicketCategoryFromTemplate,
} from "@/lib/tickets/defaults";
import {
  normalizeTicketCategoryName,
  saveTicketsWorkspaceSchema,
} from "@/lib/tickets/validation";
import type { TicketCategoryRecord, TicketEventContext } from "@/types/tickets";

interface TicketsWorkspaceProps {
  event: TicketEventContext;
  initialCategories: TicketCategoryRecord[];
}

export function TicketsWorkspace({
  event,
  initialCategories,
}: TicketsWorkspaceProps) {
  const router = useRouter();

  const [timezone, setTimezone] = useState(event.timezone);
  const [registrationStartAt, setRegistrationStartAt] = useState<string | null>(
    event.registrationStartAt
  );
  const [registrationEndAt, setRegistrationEndAt] = useState<string | null>(
    event.registrationEndAt
  );
  const [categories, setCategories] = useState<TicketCategoryRecord[]>(() =>
    [...initialCategories]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((cat, idx) => ({ ...cat, sortOrder: idx }))
  );

  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [archivedNotice, setArchivedNotice] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [editingCategory, setEditingCategory] =
    useState<TicketCategoryRecord | null>(null);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const liveEventContext = useMemo<TicketEventContext>(
    () => ({
      ...event,
      timezone,
      registrationStartAt,
      registrationEndAt,
    }),
    [event, timezone, registrationStartAt, registrationEndAt]
  );

  const snapshot = useMemo(
    () => getEventCapacitySnapshot(liveEventContext, categories),
    [liveEventContext, categories]
  );

  const suggestedDefaultQuantity = useMemo(() => {
    const remaining = Math.max(
      1,
      event.maxCapacity - snapshot.totalAllocatedActive
    );
    return Math.min(25, remaining);
  }, [event.maxCapacity, snapshot.totalAllocatedActive]);

  const markModified = () => {
    setIsDirty(true);
    setSaveError(null);
    setSaveNotice(null);
    setArchivedNotice(null);
  };

  const handleWindowChange = (next: {
    timezone: string;
    registrationStartAt: string | null;
    registrationEndAt: string | null;
  }) => {
    setTimezone(next.timezone);
    setRegistrationStartAt(next.registrationStartAt);
    setRegistrationEndAt(next.registrationEndAt);
    markModified();
  };

  const handleQuickAdd = (templateKey: string) => {
    const template = QUICK_ADD_TICKET_TEMPLATES.find(
      (item) => item.key === templateKey
    );
    if (!template) return;

    const duplicate = categories.some(
      (cat) =>
        normalizeTicketCategoryName(cat.name) ===
        normalizeTicketCategoryName(template.name)
    );
    if (duplicate) {
      setSaveError(`"${template.name}" already exists for this event.`);
      return;
    }

    const headroom = Math.max(
      0,
      event.maxCapacity - snapshot.totalAllocatedActive
    );
    if (headroom < 1) {
      setSaveError(
        `No unallocated seats left within ${event.maxCapacity.toLocaleString()} max capacity. Reduce another category or raise Event Max Capacity first.`
      );
      return;
    }

    const suggestedQty = Math.min(template.defaultQuantity, headroom);
    const created = createTicketCategoryFromTemplate(
      template,
      event.id,
      categories.length,
      suggestedQty
    );

    setCategories((prev) =>
      [...prev, created].map((cat, idx) => ({ ...cat, sortOrder: idx }))
    );
    markModified();
  };

  const handleOpenCreate = () => {
    setDialogMode("create");
    setEditingCategory(null);
    setDialogOpen(true);
  };

  const handleOpenEdit = (category: TicketCategoryRecord) => {
    setDialogMode("edit");
    setEditingCategory(category);
    setDialogOpen(true);
  };

  const handleDialogConfirm = (values: TicketCategoryDraftValues) => {
    if (dialogMode === "create") {
      const base = createBlankTicketCategory(
        event.id,
        categories.length,
        values.quantity
      );
      const nextCat: TicketCategoryRecord = {
        ...base,
        name: values.name,
        description: values.description,
        quantity: values.quantity,
        isActive: values.isActive,
        registrationStartAt: values.registrationStartAt,
        registrationEndAt: values.registrationEndAt,
      };
      setCategories((prev) =>
        [...prev, nextCat].map((cat, idx) => ({ ...cat, sortOrder: idx }))
      );
    } else if (editingCategory) {
      setCategories((prev) =>
        prev.map((cat) =>
          cat.id === editingCategory.id
            ? {
                ...cat,
                name: values.name,
                description: values.description,
                quantity: values.quantity,
                isActive: values.isActive,
                registrationStartAt: values.registrationStartAt,
                registrationEndAt: values.registrationEndAt,
              }
            : cat
        )
      );
    }
    markModified();
  };

  const handleToggleActive = (categoryId: string) => {
    const target = categories.find((cat) => cat.id === categoryId);
    if (!target) return;

    if (!target.isActive) {
      if (snapshot.totalAllocatedActive + target.quantity > event.maxCapacity) {
        setSaveError(
          `Cannot enable "${target.name}" (${target.quantity.toLocaleString()} seats): total active allocations would exceed event max capacity (${event.maxCapacity.toLocaleString()}).`
        );
        return;
      }
    }

    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === categoryId ? { ...cat, isActive: !cat.isActive } : cat
      )
    );
    markModified();
  };

  const handleMove = (categoryId: string, direction: "up" | "down") => {
    const idx = categories.findIndex((cat) => cat.id === categoryId);
    if (idx === -1) return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= categories.length) return;

    const next = [...categories];
    const [moved] = next.splice(idx, 1);
    if (!moved) return;
    next.splice(targetIdx, 0, moved);
    setCategories(next.map((cat, i) => ({ ...cat, sortOrder: i })));
    markModified();
  };

  const handleRemoveOrArchive = (categoryId: string) => {
    const target = categories.find((cat) => cat.id === categoryId);
    if (!target) return;

    if (target.totalRegistrations > 0) {
      setCategories((prev) =>
        prev.map((cat) =>
          cat.id === categoryId ? { ...cat, isActive: false } : cat
        )
      );
      markModified();
      return;
    }

    setCategories((prev) =>
      prev
        .filter((cat) => cat.id !== categoryId)
        .map((cat, idx) => ({ ...cat, sortOrder: idx }))
    );
    markModified();
  };

  const handleSaveChanges = async () => {
    if (isSaving) return;
    setSaveError(null);
    setSaveNotice(null);
    setArchivedNotice(null);

    const payload = {
      eventId: event.id,
      timezone,
      registrationStartAt,
      registrationEndAt,
      categories: categories.map((cat, index) => ({
        id: cat.id,
        name: cat.name.trim(),
        description: cat.description.trim(),
        quantity: cat.quantity,
        sortOrder: index,
        isActive: cat.isActive,
        registrationStartAt: cat.registrationStartAt,
        registrationEndAt: cat.registrationEndAt,
      })),
    };

    const parsed = saveTicketsWorkspaceSchema.safeParse(payload);
    if (!parsed.success) {
      setSaveError(
        parsed.error.issues[0]?.message ??
          "Please fix validation errors before saving."
      );
      return;
    }

    const allocationCheck = validateTicketAllocation({
      maxCapacity: event.maxCapacity,
      nonCancelledEventRegistrations: event.nonCancelledRegistrations,
      categories,
    });
    if (!allocationCheck.valid) {
      setSaveError(
        allocationCheck.errors[0] ?? "Ticket allocations exceed capacity limits."
      );
      return;
    }

    setIsSaving(true);
    try {
      const res = await saveTicketsWorkspaceAction(parsed.data);
      if (!res.ok) {
        setSaveError(res.error);
        setIsSaving(false);
        return;
      }

      setCategories((prev) =>
        prev.map((cat, index) => ({
          ...cat,
          id: res.idMap[cat.id] ?? cat.id,
          sortOrder: index,
          ...(res.archivedCategoryIds.includes(res.idMap[cat.id] ?? cat.id)
            ? { isActive: false }
            : {}),
        }))
      );
      setIsDirty(false);
      setLastSavedAt(res.savedAt);
      setSaveNotice("Ticket categories and registration window saved.");
      if (res.archivedNotice) {
        setArchivedNotice(res.archivedNotice);
      }
      setIsSaving(false);
      router.refresh();
    } catch {
      setSaveError(
        "A network or server error prevented saving ticket changes. Please retry."
      );
      setIsSaving(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col bg-canvas">
      {/* Sticky Workspace Toolbar */}
      <header className="sticky top-[60px] z-20 border-b border-[var(--border-subtle)] bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="sm" asChild className="shrink-0">
              <Link href={`/dashboard/events/${event.id}/edit`}>
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Back to Event</span>
              </Link>
            </Button>

            <div className="h-5 w-px bg-[var(--border-subtle)] hidden sm:block" />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-base font-semibold text-ink-900 sm:text-lg">
                  {event.name}
                </h1>
                <Badge
                  variant={
                    event.status === "published"
                      ? "blue"
                      : event.status === "cancelled"
                      ? "orange"
                      : "muted"
                  }
                  className="hidden sm:inline-flex capitalize text-[11px]"
                >
                  {event.status}
                </Badge>
              </div>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                Ticket Categories &amp; Capacity Management
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Save State Pill */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                saveError
                  ? "border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]"
                  : isDirty
                  ? "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]"
                  : "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </>
              ) : saveError ? (
                <>
                  <AlertCircle className="h-3 w-3" />
                  Needs Attention
                </>
              ) : isDirty ? (
                <>
                  <AlertTriangle className="h-3 w-3" />
                  Unsaved Changes
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  {lastSavedAt ? "Saved" : "Synced"}
                </>
              )}
            </span>

            <div className="hidden xl:flex items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/edit`}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Event Details
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/page-builder`}>
                  <LayoutTemplate className="h-3.5 w-3.5" />
                  Page Builder
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/form-builder`}>
                  <ClipboardList className="h-3.5 w-3.5" />
                  Form Builder
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/publish`}>
                  <Rocket className="h-3.5 w-3.5" />
                  Publish
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/events/${event.id}/participants`}>
                  <Users className="h-3.5 w-3.5" />
                  Participants
                </Link>
              </Button>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSaving}
              onClick={handleOpenCreate}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add Category</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isSaving || !isDirty || snapshot.isOverAllocated}
              onClick={() => void handleSaveChanges()}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-4 sm:p-6">
        {saveError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--status-error-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {saveNotice && !saveError && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--status-success-text)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}

        {archivedNotice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--status-warning-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{archivedNotice}</span>
          </div>
        )}

        <CapacityOverviewCards eventId={event.id} snapshot={snapshot} />

        <RegistrationWindowCard
          timezone={timezone}
          registrationStartAt={registrationStartAt}
          registrationEndAt={registrationEndAt}
          eventStartAt={event.startAt}
          eventEndAt={event.endAt}
          eventStatus={event.status}
          registrationOpen={event.registrationOpen}
          disabled={isSaving}
          onChange={handleWindowChange}
        />

        <TicketCategoriesList
          categories={categories}
          snapshot={snapshot}
          eventTimezone={timezone}
          eventMaxCapacity={event.maxCapacity}
          disabled={isSaving}
          onQuickAdd={handleQuickAdd}
          onOpenCreate={handleOpenCreate}
          onOpenEdit={handleOpenEdit}
          onToggleActive={handleToggleActive}
          onMove={handleMove}
          onRemoveOrArchive={handleRemoveOrArchive}
        />

        {/* Quick Mobile/Tablet Sibling Navigation */}
        <div className="flex flex-wrap items-center gap-2 pt-2 xl:hidden">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${event.id}/edit`}>
              <Edit3 className="h-3.5 w-3.5" />
              Event Details
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${event.id}/page-builder`}>
              <LayoutTemplate className="h-3.5 w-3.5" />
              Page Builder
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${event.id}/form-builder`}>
              <ClipboardList className="h-3.5 w-3.5" />
              Form Builder
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${event.id}/publish`}>
              <Rocket className="h-3.5 w-3.5" />
              Publish
            </Link>
          </Button>
        </div>
      </main>

      <TicketCategoryFormDialog
        open={dialogOpen}
        mode={dialogMode}
        initialCategory={editingCategory}
        existingCategories={categories}
        eventMaxCapacity={event.maxCapacity}
        eventTimezone={timezone}
        suggestedDefaultQuantity={suggestedDefaultQuantity}
        onOpenChange={setDialogOpen}
        onConfirm={handleDialogConfirm}
      />
    </div>
  );
}
