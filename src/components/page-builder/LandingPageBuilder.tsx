"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { arrayMove } from "@dnd-kit/sortable";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Layers,
  Monitor,
  PenLine,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import {
  cleanupPageMediaAction,
  saveLandingPageAction,
} from "@/app/dashboard/events/[eventId]/page-builder/actions";
import { createDefaultSection } from "@/lib/page-builder/defaults";
import {
  extractMediaPathsFromPageData,
  normalizeBuilderTemplateKey,
} from "@/lib/page-builder/validation";
import {
  type BuilderEventContext,
  type BuilderPageState,
  type BuilderSection,
  type BuilderSectionType,
  type BuilderSelectionTarget,
  type BuilderTemplateKey,
} from "@/types/page-builder";
import {
  LandingPageToolbar,
  type BuilderSaveStatus,
} from "@/components/page-builder/LandingPageToolbar";
import { LandingPageSectionSidebar } from "@/components/page-builder/LandingPageSectionSidebar";
import { PageSectionEditor } from "@/components/page-builder/PageSectionEditor";
import { LandingPageLivePreview } from "@/components/page-builder/LandingPageLivePreview";
import { EventLandingPageRenderer } from "@/components/page-builder/EventLandingPageRenderer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RegistrationFormDefinition } from "@/types/registration-form";
import type { TicketCategoryAvailability } from "@/types/tickets";

interface LandingPageBuilderProps {
  event: BuilderEventContext;
  initialPage: BuilderPageState;
  initialMediaUrlMap: Record<string, string>;
  initialRegistrationForm?: RegistrationFormDefinition | null;
  initialTicketPreview?: TicketCategoryAvailability[];
}

type MobileTab = "sections" | "editor" | "preview";

function serializePageState(state: BuilderPageState): string {
  return JSON.stringify(state);
}

export function LandingPageBuilder({
  event,
  initialPage,
  initialMediaUrlMap,
  initialRegistrationForm = null,
  initialTicketPreview = [],
}: LandingPageBuilderProps) {
  const router = useRouter();
  const [page, setPage] = useState<BuilderPageState>(initialPage);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    serializePageState(initialPage)
  );
  const [mediaUrlMap, setMediaUrlMap] =
    useState<Record<string, string>>(initialMediaUrlMap);

  const [selection, setSelection] = useState<BuilderSelectionTarget>({
    kind: "page",
  });
  const [mobileTab, setMobileTab] = useState<MobileTab>("editor");
  const [viewportMode, setViewportMode] = useState<"desktop" | "mobile">(
    "desktop"
  );
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [cleanupWarning, setCleanupWarning] = useState<string | null>(null);
  const [failedCleanupPaths, setFailedCleanupPaths] = useState<string[]>([]);
  const [retryingCleanup, setRetryingCleanup] = useState(false);

  const [activeUploadCount, setActiveUploadCount] = useState(0);
  const sessionRemovedPathsRef = useRef<Set<string>>(new Set());
  const sessionUploadedPathsRef = useRef<Set<string>>(new Set());
  const savingLockRef = useRef(false);

  const currentSnapshot = useMemo(() => serializePageState(page), [page]);
  const hasUnsavedChanges = currentSnapshot !== savedSnapshot;
  const isUploading = activeUploadCount > 0;

  const saveStatus: BuilderSaveStatus = isSaving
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

  const handleUploadingChange = useCallback((uploading: boolean) => {
    setActiveUploadCount((prev) =>
      uploading ? prev + 1 : Math.max(0, prev - 1)
    );
  }, []);

  const handleMediaUploaded = useCallback((path: string, publicUrl: string) => {
    sessionUploadedPathsRef.current.add(path);
    setMediaUrlMap((prev) => ({ ...prev, [path]: publicUrl }));
  }, []);

  const handleTrackRemovedPath = useCallback((path: string) => {
    if (path) {
      sessionRemovedPathsRef.current.add(path);
    }
  }, []);

  const clearFeedbackOnEdit = () => {
    if (saveError) setSaveError(null);
    if (saveNotice) setSaveNotice(null);
  };

  const handleUpdatePage = (
    patch: Partial<
      Pick<BuilderPageState, "heading" | "description" | "highlights">
    >
  ) => {
    clearFeedbackOnEdit();
    setPage((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateTheme = (patch: Partial<BuilderPageState["theme"]>) => {
    clearFeedbackOnEdit();
    setPage((prev) => ({
      ...prev,
      theme: { ...prev.theme, ...patch },
    }));
  };

  const handleSelectTemplate = (templateKey: BuilderTemplateKey) => {
    clearFeedbackOnEdit();
    setPage((prev) => ({
      ...prev,
      templateKey,
    }));
  };

  const handleUpdateSection = (updated: BuilderSection) => {
    clearFeedbackOnEdit();
    setPage((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === updated.id ? updated : sec
      ),
    }));
  };

  const handleSelectTarget = (target: BuilderSelectionTarget) => {
    setSelection(target);
    setMobileTab("editor");
  };

  const handleAddSection = (sectionType: BuilderSectionType) => {
    clearFeedbackOnEdit();
    const newSection = createDefaultSection(
      sectionType,
      page.sections.length,
      event
    );
    setPage((prev) => ({
      ...prev,
      sections: [...prev.sections, newSection],
    }));
    setSelection({ kind: "section", sectionId: newSection.id });
    setMobileTab("editor");
  };

  const handleRemoveSection = (sectionId: string) => {
    clearFeedbackOnEdit();
    const removedSection = page.sections.find((s) => s.id === sectionId);
    if (removedSection) {
      for (const path of extractMediaPathsFromPageData(
        { bannerPath: null },
        [removedSection]
      )) {
        sessionRemovedPathsRef.current.add(path);
      }
    }

    setPage((prev) => {
      const remaining = prev.sections
        .filter((sec) => sec.id !== sectionId)
        .map((sec, idx) => ({ ...sec, sortOrder: idx }));
      return { ...prev, sections: remaining };
    });

    if (selection.kind === "section" && selection.sectionId === sectionId) {
      setSelection({ kind: "page" });
    }
  };

  const handleMoveSection = (sectionId: string, direction: "up" | "down") => {
    clearFeedbackOnEdit();
    setPage((prev) => {
      const index = prev.sections.findIndex((sec) => sec.id === sectionId);
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (
        index < 0 ||
        targetIndex < 0 ||
        targetIndex >= prev.sections.length
      ) {
        return prev;
      }

      const reordered = [...prev.sections];
      const current = reordered[index];
      const swap = reordered[targetIndex];
      if (!current || !swap) return prev;
      reordered[index] = swap;
      reordered[targetIndex] = current;

      return {
        ...prev,
        sections: reordered.map((sec, idx) => ({ ...sec, sortOrder: idx })),
      };
    });
  };

  const handleReorderSections = (activeId: string, overId: string) => {
    clearFeedbackOnEdit();
    setPage((prev) => {
      const oldIndex = prev.sections.findIndex((sec) => sec.id === activeId);
      const newIndex = prev.sections.findIndex((sec) => sec.id === overId);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
        return prev;
      }
      const moved = arrayMove(prev.sections, oldIndex, newIndex);
      return {
        ...prev,
        sections: moved.map((sec, idx) => ({ ...sec, sortOrder: idx })),
      };
    });
  };

  const handleToggleVisibility = (sectionId: string) => {
    clearFeedbackOnEdit();
    setPage((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === sectionId ? { ...sec, isVisible: !sec.isVisible } : sec
      ),
    }));
  };

  const handleSave = async () => {
    if (savingLockRef.current || isUploading || !hasUnsavedChanges) return;

    savingLockRef.current = true;
    setIsSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    setCleanupWarning(null);
    setFailedCleanupPaths([]);

    try {
      const normalizedSections = page.sections.map((sec, idx) => ({
        ...sec,
        sortOrder: idx,
      }));

      const res = await saveLandingPageAction({
        eventId: event.id,
        pageId: page.pageId,
        templateKey: normalizeBuilderTemplateKey(page.templateKey),
        heading: page.heading,
        description: page.description,
        highlights: page.highlights,
        theme: page.theme,
        sections: normalizedSections,
      });

      if (!res.ok) {
        setSaveError(res.error);
        return;
      }

      // Apply DB-assigned section IDs for newly inserted sections so subsequent
      // saves treat them cleanly as owned DB records without duplicate inserts.
      const remappedPage: BuilderPageState = {
        ...page,
        sections: normalizedSections.map((sec) => {
          const nextId = res.idMap[sec.id];
          return nextId ? { ...sec, id: nextId } : sec;
        }),
      };

      setPage(remappedPage);
      setSavedSnapshot(serializePageState(remappedPage));

      const mappedSelectedId =
        selection.kind === "section"
          ? res.idMap[selection.sectionId]
          : undefined;
      if (mappedSelectedId) {
        setSelection({
          kind: "section",
          sectionId: mappedSelectedId,
        });
      }

      // Clean up any uncommitted session uploads that were uploaded and then
      // swapped out before clicking Save (verified on server not to be in DB).
      const activeSavedPaths = new Set(
        extractMediaPathsFromPageData(remappedPage.theme, remappedPage.sections)
      );
      const discardedSessionUploads = Array.from(
        new Set([
          ...Array.from(sessionUploadedPathsRef.current),
          ...Array.from(sessionRemovedPathsRef.current),
        ])
      ).filter((p) => !activeSavedPaths.has(p));

      const failedPaths = new Set<string>(res.failedCleanupPaths ?? []);

      if (discardedSessionUploads.length > 0) {
        const extraCleanup = await cleanupPageMediaAction({
          eventId: event.id,
          candidatePaths: discardedSessionUploads,
        });
        if (!extraCleanup.ok) {
          for (const p of discardedSessionUploads) failedPaths.add(p);
        }
      }

      sessionUploadedPathsRef.current.clear();
      sessionRemovedPathsRef.current.clear();

      if (failedPaths.size > 0 || res.cleanupWarning) {
        setFailedCleanupPaths(Array.from(failedPaths));
        setCleanupWarning(
          res.cleanupWarning ??
            "Landing page saved, but one or more unused images could not be removed from Storage."
        );
      }

      setSaveNotice("Landing page configuration saved.");
      router.refresh();
    } catch {
      setSaveError(
        "A network or server error prevented saving your landing page. Your unsaved edits remain intact."
      );
    } finally {
      setIsSaving(false);
      savingLockRef.current = false;
    }
  };

  const handleRetryMediaCleanup = async () => {
    if (retryingCleanup || failedCleanupPaths.length === 0) return;
    setRetryingCleanup(true);
    try {
      const res = await cleanupPageMediaAction({
        eventId: event.id,
        candidatePaths: failedCleanupPaths,
      });
      if (res.ok) {
        setCleanupWarning(null);
        setFailedCleanupPaths([]);
      } else {
        setCleanupWarning(
          res.error ||
            "Cleanup retry failed. Unused Storage files will remain safe until removed."
        );
      }
    } catch {
      setCleanupWarning("Network error while retrying Storage cleanup.");
    } finally {
      setRetryingCleanup(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col bg-canvas">
      <LandingPageToolbar
        eventId={event.id}
        eventName={event.name}
        saveStatus={saveStatus}
        hasUnsavedChanges={hasUnsavedChanges}
        isUploading={isUploading}
        onOpenPreviewModal={() => setPreviewModalOpen(true)}
        onSave={() => void handleSave()}
      />

      {/* Status & Error Banners */}
      {(saveError || cleanupWarning || saveNotice) && (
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

          {cleanupWarning && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:text-sm"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="leading-relaxed">{cleanupWarning}</p>
              </div>
              {failedCleanupPaths.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={retryingCleanup}
                  onClick={() => void handleRetryMediaCleanup()}
                >
                  <RefreshCw
                    className={cn(
                      "h-3.5 w-3.5",
                      retryingCleanup && "animate-spin"
                    )}
                  />
                  Retry Cleanup
                </Button>
              )}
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
          aria-label="Builder workspace panels"
          className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-default)] bg-surface-muted/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "sections"}
            onClick={() => setMobileTab("sections")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer",
              mobileTab === "sections"
                ? "bg-navy-900 text-white shadow-xs"
                : "text-[var(--text-secondary)]"
            )}
          >
            <Layers className="h-3.5 w-3.5" />
            Sections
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
            Editor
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

      {/* Main 3-Pane Desktop / Tabbed Mobile Builder Workspace */}
      <div className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-5 xl:h-[calc(100dvh-160px)] xl:grid-cols-12">
          {/* Left Panel — Sections */}
          <aside
            aria-label="Page sections manager"
            className={cn(
              "min-h-0 xl:col-span-3 xl:block",
              mobileTab === "sections" ? "block" : "hidden"
            )}
          >
            <LandingPageSectionSidebar
              sections={page.sections}
              selection={selection}
              onSelect={handleSelectTarget}
              onAddSection={handleAddSection}
              onRemoveSection={handleRemoveSection}
              onMoveSection={handleMoveSection}
              onReorderSections={handleReorderSections}
              onToggleVisibility={handleToggleVisibility}
            />
          </aside>

          {/* Center Panel — Dynamic Editor */}
          <section
            aria-label="Landing page content editor"
            data-lenis-prevent
            className={cn(
              "min-h-0 xl:col-span-4 xl:block xl:overflow-y-auto xl:pr-1",
              mobileTab === "editor" ? "block" : "hidden"
            )}
          >
            <PageSectionEditor
              event={event}
              page={page}
              selection={selection}
              mediaUrlMap={mediaUrlMap}
              onUpdatePage={handleUpdatePage}
              onSelectTemplate={handleSelectTemplate}
              onUpdateTheme={handleUpdateTheme}
              onUpdateSection={handleUpdateSection}
              onMediaUploaded={handleMediaUploaded}
              onTrackRemovedPath={handleTrackRemovedPath}
              onUploadingChange={handleUploadingChange}
            />
          </section>

          {/* Right Panel — Live Preview */}
          <section
            aria-label="Live landing page preview"
            className={cn(
              "min-h-0 xl:col-span-5 xl:block",
              mobileTab === "preview" ? "block min-h-[600px]" : "hidden"
            )}
          >
            <LandingPageLivePreview
              event={event}
              page={page}
              mediaUrlMap={mediaUrlMap}
              registrationForm={initialRegistrationForm}
              ticketPreview={initialTicketPreview}
              viewportMode={viewportMode}
              onViewportModeChange={setViewportMode}
            />
          </section>
        </div>
      </div>

      {/* Full Preview Dialog */}
      <Dialog open={previewModalOpen} onOpenChange={setPreviewModalOpen}>
        <DialogContent className="flex max-h-[92dvh] max-w-5xl flex-col gap-4 overflow-hidden p-4 sm:p-6">
          <DialogHeader className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <DialogTitle className="text-lg">
                Organizer Landing Page Preview
              </DialogTitle>
              <DialogDescription>
                Live preview of &ldquo;{event.name}&rdquo; (unsaved edits
                included; public route activates in Part 10).
              </DialogDescription>
            </div>

            <div
              role="group"
              aria-label="Full preview viewport switch"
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
              <EventLandingPageRenderer
                event={event}
                page={page}
                mediaUrlMap={mediaUrlMap}
                registrationForm={initialRegistrationForm}
                ticketPreview={initialTicketPreview}
                viewportMode={viewportMode}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
