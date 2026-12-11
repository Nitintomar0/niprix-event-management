"use client";

import { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  Award,
  CalendarClock,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  HelpCircle,
  LayoutTemplate,
  Mail,
  MapPin,
  Palette,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { SECTION_METADATA } from "@/lib/page-builder/defaults";
import { MAX_PAGE_SECTIONS } from "@/lib/page-builder/validation";
import {
  BUILDER_SECTION_TYPES,
  type BuilderSection,
  type BuilderSectionType,
  type BuilderSelectionTarget,
} from "@/types/page-builder";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface LandingPageSectionSidebarProps {
  sections: BuilderSection[];
  selection: BuilderSelectionTarget;
  onSelect: (target: BuilderSelectionTarget) => void;
  onAddSection: (sectionType: BuilderSectionType) => void;
  onRemoveSection: (sectionId: string) => void;
  onMoveSection: (sectionId: string, direction: "up" | "down") => void;
  onReorderSections: (activeId: string, overId: string) => void;
  onToggleVisibility: (sectionId: string) => void;
}

const SECTION_ICONS: Record<BuilderSectionType, React.ComponentType<{ className?: string }>> = {
  about: FileText,
  schedule: CalendarClock,
  speakers: Users,
  sponsors: Award,
  venue: MapPin,
  faqs: HelpCircle,
  contact: Mail,
};

interface SortableSectionRowProps {
  section: BuilderSection;
  index: number;
  total: number;
  isSelected: boolean;
  onSelect: (target: BuilderSelectionTarget) => void;
  onMoveSection: (sectionId: string, direction: "up" | "down") => void;
  onToggleVisibility: (sectionId: string) => void;
  onRequestDelete: (section: BuilderSection) => void;
}

function SortableSectionRow({
  section,
  index,
  total,
  isSelected,
  onSelect,
  onMoveSection,
  onToggleVisibility,
  onRequestDelete,
}: SortableSectionRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const Icon = SECTION_ICONS[section.sectionType];

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "group rounded-xl border p-2.5 transition-colors",
        isDragging
          ? "relative z-20 border-cobalt-600 bg-surface shadow-lg opacity-95"
          : isSelected
            ? "border-cobalt-600 bg-cobalt-50/75 shadow-[var(--shadow-xs)]"
            : "border-[var(--border-subtle)] bg-surface hover:border-[var(--border-default)]"
      )}
    >
      <div className="flex items-start gap-1.5">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder ${section.title}`}
          title="Drag to reorder"
          className="mt-1 inline-flex h-6 w-5 shrink-0 items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-surface-muted hover:text-ink-900 cursor-grab active:cursor-grabbing touch-none"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onSelect({ kind: "section", sectionId: section.id })}
          className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
        >
          <span
            className={cn(
              "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
              isSelected
                ? "border-cobalt-200 bg-white text-cobalt-700"
                : "border-[var(--border-subtle)] bg-surface-muted text-ink-900"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-ink-900">
              {section.title}
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <span>{SECTION_METADATA[section.sectionType].label}</span>
              <span>·</span>
              <span
                className={cn(
                  "font-medium",
                  section.isVisible
                    ? "text-[var(--status-success-text)]"
                    : "text-coral-600"
                )}
              >
                {section.isVisible ? "Visible" : "Hidden"}
              </span>
            </p>
          </div>
        </button>
      </div>

      {/* Action Controls */}
      <div className="mt-2 flex items-center justify-between gap-1 border-t border-[var(--border-subtle)]/70 pt-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMoveSection(section.id, "up")}
            disabled={index === 0}
            aria-label={`Move ${section.title} up`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-ink-900 transition-colors hover:bg-surface-muted disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onMoveSection(section.id, "down")}
            disabled={index === total - 1}
            aria-label={`Move ${section.title} down`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-ink-900 transition-colors hover:bg-surface-muted disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowDown className="h-3 w-3" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleVisibility(section.id)}
            aria-label={
              section.isVisible
                ? `Hide ${section.title}`
                : `Show ${section.title}`
            }
            title={section.isVisible ? "Hide section" : "Show section"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-[var(--text-secondary)] transition-colors hover:bg-surface-muted hover:text-ink-900 cursor-pointer"
          >
            {section.isVisible ? (
              <Eye className="h-3 w-3" />
            ) : (
              <EyeOff className="h-3 w-3 text-coral-600" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onRequestDelete(section)}
            aria-label={`Remove ${section.title}`}
            title="Remove section"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-[var(--text-muted)] transition-colors hover:border-[var(--status-error-border)] hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-text)] cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function LandingPageSectionSidebar({
  sections,
  selection,
  onSelect,
  onAddSection,
  onRemoveSection,
  onMoveSection,
  onReorderSections,
  onToggleVisibility,
}: LandingPageSectionSidebarProps) {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [pendingDeleteSection, setPendingDeleteSection] =
    useState<BuilderSection | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 140, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      onReorderSections(String(active.id), String(over.id));
    }
  };

  const canAddMore = sections.length < MAX_PAGE_SECTIONS;

  return (
    <>
      <div className="flex h-full flex-col rounded-2xl border border-[var(--border-subtle)] bg-surface shadow-[var(--shadow-xs)]">
        {/* Global Page & Appearance Entries */}
        <div className="border-b border-[var(--border-subtle)] p-3 space-y-1.5">
          <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Page Settings
          </p>

          <button
            type="button"
            onClick={() => onSelect({ kind: "page" })}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
              selection.kind === "page"
                ? "bg-navy-900 text-white"
                : "text-ink-900 hover:bg-surface-muted"
            )}
          >
            <LayoutTemplate className="h-4 w-4 shrink-0" />
            <span className="truncate">Hero, Heading &amp; Banner</span>
          </button>

          <button
            type="button"
            onClick={() => onSelect({ kind: "appearance" })}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
              selection.kind === "appearance"
                ? "bg-navy-900 text-white"
                : "text-ink-900 hover:bg-surface-muted"
            )}
          >
            <Palette className="h-4 w-4 shrink-0" />
            <span className="truncate">Appearance &amp; Fonts</span>
          </button>
        </div>

        {/* Ordered Sections Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-ink-900">
              Page Sections ({sections.length})
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Drag handle or use arrows to reorder
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canAddMore}
            onClick={() => setAddMenuOpen(true)}
            className="h-8 px-2.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
        </div>

        {/* Section List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2" data-lenis-prevent>
          {sections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-default)] bg-ivory-soft/60 px-4 py-6 text-center">
              <p className="text-xs font-medium text-ink-900">
                No sections on this page
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Add sections like About, Schedule, Speakers, Venue, or Contact.
              </p>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setAddMenuOpen(true)}
                className="mt-3"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Section
              </Button>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={sections.map((section) => section.id)}
                strategy={verticalListSortingStrategy}
              >
                {sections.map((section, index) => {
                  const isSelected =
                    selection.kind === "section" &&
                    selection.sectionId === section.id;

                  return (
                    <SortableSectionRow
                      key={section.id}
                      section={section}
                      index={index}
                      total={sections.length}
                      isSelected={isSelected}
                      onSelect={onSelect}
                      onMoveSection={onMoveSection}
                      onToggleVisibility={onToggleVisibility}
                      onRequestDelete={setPendingDeleteSection}
                    />
                  );
                })}
              </SortableContext>
            </DndContext>
          )}
        </div>
      </div>

      {/* Add Section Modal */}
      <Dialog open={addMenuOpen} onOpenChange={setAddMenuOpen}>
        <DialogContent className="max-w-lg p-6">
          <DialogHeader>
            <DialogTitle className="text-lg">Add Landing Page Section</DialogTitle>
            <DialogDescription>
              Choose a section block to append to your event landing page.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {BUILDER_SECTION_TYPES.map((type) => {
              const meta = SECTION_METADATA[type];
              const Icon = SECTION_ICONS[type];
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    onAddSection(type);
                    setAddMenuOpen(false);
                  }}
                  className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-surface p-3 text-left transition-colors hover:border-cobalt-600 hover:bg-cobalt-50/50 cursor-pointer"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-surface-muted text-ink-900">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink-900">
                      {meta.label}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                      {meta.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Remove Section Modal */}
      <Dialog
        open={Boolean(pendingDeleteSection)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteSection(null);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-lg text-[var(--status-error-text)]">
              Remove section?
            </DialogTitle>
            <DialogDescription>
              This will remove{" "}
              <strong className="font-semibold text-ink-900">
                {pendingDeleteSection?.title}
              </strong>{" "}
              from your draft layout. You can still undo by leaving without
              saving, or save changes to persist removal.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPendingDeleteSection(null)}
            >
              Keep Section
            </Button>
            <Button
              type="button"
              variant="ink"
              size="sm"
              className="bg-[#B42318] hover:bg-[#911C13]"
              onClick={() => {
                if (pendingDeleteSection) {
                  onRemoveSection(pendingDeleteSection.id);
                }
                setPendingDeleteSection(null);
              }}
            >
              Remove Section
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
