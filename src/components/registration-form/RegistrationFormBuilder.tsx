"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Monitor,
  PenLine,
  Rocket,
  Save,
  Smartphone,
  Ticket,
  Users,
} from "lucide-react";
import { saveRegistrationFormAction } from "@/app/dashboard/events/[eventId]/form-builder/actions";
import {
  createClientFieldId,
  createFieldFromPreset,
  createFieldFromType,
  type PresetFieldTemplate,
} from "@/lib/registration-form/defaults";
import { ensureUniqueFieldKey } from "@/lib/registration-form/validation";
import type {
  RegistrationFieldConfig,
  RegistrationFieldType,
  RegistrationFormDefinition,
  RegistrationFormEventContext,
} from "@/types/registration-form";
import { FieldLibrary } from "@/components/registration-form/FieldLibrary";
import { FieldEditor } from "@/components/registration-form/FieldEditor";
import { RegistrationFormPreview } from "@/components/registration-form/RegistrationFormPreview";
import { DynamicRegistrationForm } from "@/components/registration-form/DynamicRegistrationForm";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface RegistrationFormBuilderProps {
  event: RegistrationFormEventContext;
  initialForm: RegistrationFormDefinition;
}

type MobileTab = "library" | "editor" | "preview";
type SaveStatus = "saved" | "unsaved" | "saving" | "error";

function serializeForm(form: RegistrationFormDefinition): string {
  return JSON.stringify(form);
}

export function RegistrationFormBuilder({
  event,
  initialForm,
}: RegistrationFormBuilderProps) {
  const router = useRouter();
  const [form, setForm] = useState<RegistrationFormDefinition>(initialForm);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    serializeForm(initialForm)
  );
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    initialForm.fields[0]?.id ?? null
  );
  const [mobileTab, setMobileTab] = useState<MobileTab>("editor");
  const [viewportMode, setViewportMode] = useState<"desktop" | "mobile">(
    "desktop"
  );
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [archivedNotice, setArchivedNotice] = useState<string | null>(null);
  const savingLockRef = useRef(false);

  const currentSnapshot = useMemo(() => serializeForm(form), [form]);
  const hasUnsavedChanges = currentSnapshot !== savedSnapshot;

  const saveStatus: SaveStatus = isSaving
    ? "saving"
    : saveError
      ? "error"
      : hasUnsavedChanges
        ? "unsaved"
        : "saved";

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const clearFeedback = () => {
    if (saveError) setSaveError(null);
    if (saveNotice) setSaveNotice(null);
    if (archivedNotice) setArchivedNotice(null);
  };

  const existingKeys = useMemo(
    () => form.fields.map((f) => f.fieldKey),
    [form.fields]
  );

  const handleAddFieldType = (fieldType: RegistrationFieldType) => {
    clearFeedback();
    const newField = createFieldFromType(
      fieldType,
      form.fields.length,
      existingKeys
    );
    setForm((prev) => ({
      ...prev,
      fields: [...prev.fields, newField],
    }));
    setSelectedFieldId(newField.id);
    setMobileTab("editor");
  };

  const handleAddPreset = (preset: PresetFieldTemplate) => {
    clearFeedback();
    const newField = createFieldFromPreset(
      preset,
      form.fields.length,
      existingKeys
    );
    setForm((prev) => ({
      ...prev,
      fields: [...prev.fields, newField],
    }));
    setSelectedFieldId(newField.id);
    setMobileTab("editor");
  };

  const handleUpdateFormMeta = (
    patch: Partial<
      Pick<RegistrationFormDefinition, "title" | "description" | "isActive">
    >
  ) => {
    clearFeedback();
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateField = (updated: RegistrationFieldConfig) => {
    clearFeedback();
    setForm((prev) => ({
      ...prev,
      fields: prev.fields.map((f) => (f.id === updated.id ? updated : f)),
    }));
  };

  const handleDuplicateField = (fieldId: string) => {
    clearFeedback();
    const sourceIndex = form.fields.findIndex((f) => f.id === fieldId);
    const source = form.fields[sourceIndex];
    if (!source) return;

    const duplicated: RegistrationFieldConfig = {
      ...source,
      id: createClientFieldId(),
      fieldKey: ensureUniqueFieldKey(`${source.fieldKey}_copy`, existingKeys),
      label: `${source.label} (Copy)`,
      options: [...source.options],
      validationRules: { ...source.validationRules },
      answerCount: 0,
    };

    const nextFields = [
      ...form.fields.slice(0, sourceIndex + 1),
      duplicated,
      ...form.fields.slice(sourceIndex + 1),
    ].map((f, idx) => ({ ...f, sortOrder: idx }));

    setForm((prev) => ({ ...prev, fields: nextFields }));
    setSelectedFieldId(duplicated.id);
  };

  const handleDeleteField = (fieldId: string) => {
    clearFeedback();
    const target = form.fields.find((f) => f.id === fieldId);
    if (!target) return;

    // If the field already has attendee answers, mark it disabled (archived)
    // locally or remove from active list and let server archive cleanly.
    setForm((prev) => {
      const remaining = prev.fields
        .filter((f) => f.id !== fieldId)
        .map((f, idx) => ({ ...f, sortOrder: idx }));
      return { ...prev, fields: remaining };
    });

    if (selectedFieldId === fieldId) {
      const nextSelected =
        form.fields.find((f) => f.id !== fieldId)?.id ?? null;
      setSelectedFieldId(nextSelected);
    }
  };

  const handleMoveField = (fieldId: string, direction: "up" | "down") => {
    clearFeedback();
    setForm((prev) => {
      const index = prev.fields.findIndex((f) => f.id === fieldId);
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || targetIndex < 0 || targetIndex >= prev.fields.length) {
        return prev;
      }

      const copy = [...prev.fields];
      const current = copy[index];
      const swap = copy[targetIndex];
      if (!current || !swap) return prev;
      copy[index] = swap;
      copy[targetIndex] = current;

      return {
        ...prev,
        fields: copy.map((f, idx) => ({ ...f, sortOrder: idx })),
      };
    });
  };

  const handleSave = async () => {
    if (savingLockRef.current || !hasUnsavedChanges) return;

    savingLockRef.current = true;
    setIsSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    setArchivedNotice(null);

    try {
      const normalizedFields = form.fields.map((field, idx) => ({
        ...field,
        sortOrder: idx,
      }));

      const res = await saveRegistrationFormAction({
        eventId: event.id,
        formId: form.id,
        title: form.title,
        description: form.description,
        isActive: form.isActive,
        fields: normalizedFields,
      });

      if (!res.ok) {
        setSaveError(res.error);
        return;
      }

      const remappedForm: RegistrationFormDefinition = {
        ...form,
        fields: normalizedFields.map((field) => {
          const serverId = res.idMap[field.id];
          return serverId ? { ...field, id: serverId } : field;
        }),
      };

      setForm(remappedForm);
      setSavedSnapshot(serializeForm(remappedForm));

      if (selectedFieldId && res.idMap[selectedFieldId]) {
        setSelectedFieldId(res.idMap[selectedFieldId]);
      }

      if (res.archivedNotice) {
        setArchivedNotice(res.archivedNotice);
      }

      setSaveNotice("Registration form saved successfully.");
      router.refresh();
    } catch {
      setSaveError(
        "A network or server error prevented saving the registration form. Your unsaved edits remain intact."
      );
    } finally {
      setIsSaving(false);
      savingLockRef.current = false;
    }
  };

  const saveDisabled = !hasUnsavedChanges || isSaving;

  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col bg-canvas">
      {/* Sticky Top Toolbar */}
      <div className="sticky top-[60px] z-20 border-b border-[var(--border-subtle)] bg-canvas/95 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${event.id}/edit`}>
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Back to Event</span>
                <span className="sm:hidden">Back</span>
              </Link>
            </Button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                  Registration Form Builder
                </span>
                <Badge
                  variant="outline"
                  className="hidden text-[10px] sm:inline-flex"
                >
                  {event.eventMode === "online" ? "Online" : "In-Person"}
                </Badge>
              </div>
              <h1 className="truncate font-display text-sm font-semibold text-ink-900 sm:text-base">
                {event.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
                saveStatus === "saved" &&
                  "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
                saveStatus === "unsaved" &&
                  "border-amber-300 bg-amber-50 text-amber-900",
                saveStatus === "saving" &&
                  "border-cobalt-200 bg-cobalt-50 text-cobalt-700",
                saveStatus === "error" &&
                  "border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]"
              )}
            >
              {saveStatus === "saved" && <CheckCircle2 className="h-3.5 w-3.5" />}
              {saveStatus === "saving" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              {saveStatus === "error" && <AlertCircle className="h-3.5 w-3.5" />}
              <span>
                {saveStatus === "saved"
                  ? "Saved"
                  : saveStatus === "unsaved"
                    ? "Unsaved changes"
                    : saveStatus === "saving"
                      ? "Saving..."
                      : "Save error"}
              </span>
            </div>

            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${event.id}/page-builder`}>
                <LayoutTemplate className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Page Builder</span>
              </Link>
            </Button>

            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${event.id}/tickets`}>
                <Ticket className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Tickets</span>
              </Link>
            </Button>

            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${event.id}/publish`}>
                <Rocket className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Publish</span>
              </Link>
            </Button>

            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${event.id}/participants`}>
                <Users className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Participants</span>
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewModalOpen(true)}
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Preview</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={saveDisabled}
              onClick={() => void handleSave()}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Changes</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Feedback Banners */}
      {(saveError || archivedNotice || saveNotice) && (
        <div className="mx-auto w-full max-w-[1600px] space-y-2 px-4 pt-4 sm:px-6">
          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-4 py-3 text-xs text-[var(--status-error-text)] sm:text-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="font-medium leading-relaxed">{saveError}</p>
            </div>
          )}

          {archivedNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:text-sm"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p className="leading-relaxed">{archivedNotice}</p>
            </div>
          )}

          {saveNotice && !saveError && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-success-text)] sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{saveNotice}</span>
            </div>
          )}
        </div>
      )}

      {/* Mobile / Tablet Workspace Tab Switcher (< xl) */}
      <div className="border-b border-[var(--border-subtle)] bg-surface px-4 py-2.5 xl:hidden">
        <div
          role="tablist"
          aria-label="Form builder workspace panels"
          className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-default)] bg-surface-muted/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "library"}
            onClick={() => setMobileTab("library")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer",
              mobileTab === "library"
                ? "bg-navy-900 text-white shadow-xs"
                : "text-[var(--text-secondary)]"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Library
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "editor"}
            onClick={() => setMobileTab("editor")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer",
              mobileTab === "editor"
                ? "bg-navy-900 text-white shadow-xs"
                : "text-[var(--text-secondary)]"
            )}
          >
            <PenLine className="h-3.5 w-3.5" />
            Fields
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "preview"}
            onClick={() => setMobileTab("preview")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer",
              mobileTab === "preview"
                ? "bg-navy-900 text-white shadow-xs"
                : "text-[var(--text-secondary)]"
            )}
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>
        </div>
      </div>

      {/* Main 3-Pane Desktop / Tabbed Mobile Workspace */}
      <div className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-5 xl:h-[calc(100dvh-160px)] xl:grid-cols-12">
          {/* Left Panel — Field Library */}
          <aside
            aria-label="Registration field library"
            className={cn(
              "min-h-0 xl:col-span-3 xl:block",
              mobileTab === "library" ? "block" : "hidden"
            )}
          >
            <FieldLibrary
              currentFieldCount={form.fields.length}
              existingFieldKeys={existingKeys}
              onAddFieldType={handleAddFieldType}
              onAddPreset={handleAddPreset}
            />
          </aside>

          {/* Center Panel — Form Editor */}
          <section
            aria-label="Registration form fields editor"
            data-lenis-prevent
            className={cn(
              "min-h-0 xl:col-span-5 xl:block xl:overflow-y-auto xl:pr-1",
              mobileTab === "editor" ? "block" : "hidden"
            )}
          >
            <FieldEditor
              form={form}
              selectedFieldId={selectedFieldId}
              onSelectField={setSelectedFieldId}
              onUpdateFormMeta={handleUpdateFormMeta}
              onUpdateField={handleUpdateField}
              onDuplicateField={handleDuplicateField}
              onDeleteField={handleDeleteField}
              onMoveField={handleMoveField}
            />
          </section>

          {/* Right Panel — Live Preview */}
          <section
            aria-label="Live registration form preview"
            className={cn(
              "min-h-0 xl:col-span-4 xl:block",
              mobileTab === "preview" ? "block min-h-[560px]" : "hidden"
            )}
          >
            <RegistrationFormPreview
              form={form}
              viewportMode={viewportMode}
              onViewportModeChange={setViewportMode}
            />
          </section>
        </div>
      </div>

      {/* Full Form Preview Modal */}
      <Dialog open={previewModalOpen} onOpenChange={setPreviewModalOpen}>
        <DialogContent className="flex max-h-[92dvh] max-w-3xl flex-col gap-4 overflow-hidden p-4 sm:p-6">
          <DialogHeader className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <DialogTitle className="text-lg">
                Attendee Registration Form Preview
              </DialogTitle>
              <DialogDescription>
                Interactive validation preview for &ldquo;{event.name}&rdquo;.
                No submissions are saved to the database.
              </DialogDescription>
            </div>

            <div
              role="group"
              aria-label="Full form preview viewport switch"
              className="inline-flex shrink-0 self-start rounded-lg border border-[var(--border-default)] bg-surface-muted/60 p-0.5 sm:mr-8"
            >
              <button
                type="button"
                onClick={() => setViewportMode("desktop")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer",
                  viewportMode === "desktop"
                    ? "bg-navy-900 text-white"
                    : "text-[var(--text-secondary)]"
                )}
              >
                <Monitor className="h-3.5 w-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setViewportMode("mobile")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer",
                  viewportMode === "mobile"
                    ? "bg-navy-900 text-white"
                    : "text-[var(--text-secondary)]"
                )}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Mobile
              </button>
            </div>
          </DialogHeader>

          <div
            data-lenis-prevent
            className="flex-1 overflow-y-auto rounded-xl bg-ivory-soft/80 p-3 sm:p-5"
          >
            <div
              className={cn(
                "mx-auto transition-all duration-200",
                viewportMode === "mobile" ? "max-w-[390px]" : "w-full"
              )}
            >
              <DynamicRegistrationForm
                form={form}
                mode="preview"
                viewportMode={viewportMode}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
