"use client";

import { Eye, EyeOff } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SECTION_METADATA } from "@/lib/page-builder/defaults";
import { MAX_SECTION_TITLE_LENGTH } from "@/lib/page-builder/validation";
import type {
  BuilderEventContext,
  BuilderPageState,
  BuilderSection,
  BuilderSelectionTarget,
  BuilderTemplateKey,
} from "@/types/page-builder";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageContentEditor } from "@/components/page-builder/PageContentEditor";
import { LandingPageAppearanceEditor } from "@/components/page-builder/LandingPageAppearanceEditor";
import { SectionContentEditors } from "@/components/page-builder/SectionContentEditors";
import { cn } from "@/lib/utils";

interface PageSectionEditorProps {
  event: BuilderEventContext;
  page: BuilderPageState;
  selection: BuilderSelectionTarget;
  mediaUrlMap: Record<string, string>;
  onUpdatePage: (
    patch: Partial<
      Pick<BuilderPageState, "heading" | "description" | "highlights">
    >
  ) => void;
  onSelectTemplate: (templateKey: BuilderTemplateKey) => void;
  onUpdateTheme: (patch: Partial<BuilderPageState["theme"]>) => void;
  onUpdateSection: (updated: BuilderSection) => void;
  onMediaUploaded: (path: string, publicUrl: string) => void;
  onTrackRemovedPath: (path: string) => void;
  onUploadingChange: (isUploading: boolean) => void;
}

export function PageSectionEditor({
  event,
  page,
  selection,
  mediaUrlMap,
  onUpdatePage,
  onSelectTemplate,
  onUpdateTheme,
  onUpdateSection,
  onMediaUploaded,
  onTrackRemovedPath,
  onUploadingChange,
}: PageSectionEditorProps) {
  const prefersReducedMotion = useReducedMotion();

  const selectedSection =
    selection.kind === "section"
      ? page.sections.find((sec) => sec.id === selection.sectionId) ?? null
      : null;

  const activeKey =
    selection.kind === "section"
      ? `section-${selectedSection?.id ?? "none"}`
      : selection.kind;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activeKey}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className="space-y-4"
      >
        {selection.kind === "page" ? (
          <PageContentEditor
            eventId={event.id}
            page={page}
            mediaUrlMap={mediaUrlMap}
            onUpdatePage={onUpdatePage}
            onUpdateTheme={onUpdateTheme}
            onMediaUploaded={onMediaUploaded}
            onTrackRemovedPath={onTrackRemovedPath}
            onUploadingChange={onUploadingChange}
          />
        ) : selection.kind === "appearance" ? (
          <LandingPageAppearanceEditor
            templateKey={page.templateKey}
            onSelectTemplate={onSelectTemplate}
            theme={page.theme}
            onChange={onUpdateTheme}
          />
        ) : selectedSection ? (
          <div className="space-y-4">
            {/* Section Title & Visibility Header */}
            <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                    {SECTION_METADATA[selectedSection.sectionType].label} Section
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {SECTION_METADATA[selectedSection.sectionType].description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSection({
                      ...selectedSection,
                      isVisible: !selectedSection.isVisible,
                    })
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    selectedSection.isVisible
                      ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
                      : "border-[var(--border-default)] bg-surface-muted text-[var(--text-secondary)]"
                  )}
                >
                  {selectedSection.isVisible ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Visible on Page
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hidden
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`section-title-${selectedSection.id}`}
                  className="text-xs font-semibold text-ink-900"
                >
                  Section Title <span className="text-coral-500">*</span>
                </label>
                <Input
                  id={`section-title-${selectedSection.id}`}
                  value={selectedSection.title}
                  maxLength={MAX_SECTION_TITLE_LENGTH}
                  onChange={(e) =>
                    onUpdateSection({
                      ...selectedSection,
                      title: e.target.value,
                    })
                  }
                  placeholder={SECTION_METADATA[selectedSection.sectionType].defaultTitle}
                />
              </div>
            </Card>

            {/* Section-Specific Content Editor */}
            <SectionContentEditors
              event={event}
              section={selectedSection}
              mediaUrlMap={mediaUrlMap}
              onUpdateSection={onUpdateSection}
              onMediaUploaded={onMediaUploaded}
              onTrackRemovedPath={onTrackRemovedPath}
              onUploadingChange={onUploadingChange}
            />
          </div>
        ) : (
          <Card className="border-dashed border-[var(--border-default)] bg-surface p-8 text-center">
            <p className="text-sm font-semibold text-ink-900">
              Select a section or page setting
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Choose an item from the Sections panel to customize its content.
            </p>
          </Card>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
