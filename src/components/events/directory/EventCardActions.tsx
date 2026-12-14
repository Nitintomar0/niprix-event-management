"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Ban,
  Check,
  ClipboardList,
  Copy,
  ExternalLink,
  EyeOff,
  LayoutTemplate,
  Loader2,
  MoreHorizontal,
  Pencil,
  Rocket,
  Ticket,
  Trash2,
  Users,
} from "lucide-react";
import {
  cancelEventAction,
  deleteEventAction,
} from "@/app/dashboard/events/actions";
import {
  publishEventAction,
  unpublishEventAction,
} from "@/app/dashboard/events/[eventId]/publish/actions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MOTION_VARIANTS } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { DirectoryEventItem } from "@/lib/events/queries";

export interface EventActionFeedback {
  type: "success" | "error";
  title: string;
  detail: string;
  eventId?: string;
  showPublishChecklist?: boolean;
}

interface EventCardActionsProps {
  event: DirectoryEventItem;
  copied: boolean;
  onCopyUrl: (eventId: string, slug: string) => void;
  onFeedback: (feedback: EventActionFeedback) => void;
  tone?: "dark-cover" | "ivory";
}

export function EventCardActions({
  event,
  copied,
  onCopyUrl,
  onFeedback,
  tone = "dark-cover",
}: EventCardActionsProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [confirmKind, setConfirmKind] = useState<"cancel" | "delete" | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handlePublish = async () => {
    if (mutating) return;
    setMutating(true);
    setOpen(false);
    try {
      const res = await publishEventAction(event.id);
      if (res.ok) {
        onFeedback({
          type: "success",
          title: `Published “${event.name}”`,
          detail: "The event page is now publicly accessible.",
          eventId: event.id,
        });
        router.refresh();
      } else {
        onFeedback({
          type: "error",
          title: `Unable to publish “${event.name}”`,
          detail: res.error,
          eventId: event.id,
          showPublishChecklist: res.code === "readiness_failed",
        });
      }
    } catch {
      onFeedback({
        type: "error",
        title: `Unable to publish “${event.name}”`,
        detail: "An unexpected network or server error occurred.",
        eventId: event.id,
      });
    } finally {
      setMutating(false);
    }
  };

  const handleUnpublish = async () => {
    if (mutating) return;
    setMutating(true);
    setOpen(false);
    try {
      const res = await unpublishEventAction(event.id);
      if (res.ok) {
        onFeedback({
          type: "success",
          title: `Moved “${event.name}” back to Draft`,
          detail:
            "Its landing page, form, tickets, and registration history are preserved.",
          eventId: event.id,
        });
        router.refresh();
      } else {
        onFeedback({
          type: "error",
          title: `Unable to unpublish “${event.name}”`,
          detail: res.error,
          eventId: event.id,
        });
      }
    } catch {
      onFeedback({
        type: "error",
        title: `Unable to unpublish “${event.name}”`,
        detail: "An unexpected error occurred while unpublishing.",
        eventId: event.id,
      });
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmMutation = async () => {
    if (!confirmKind || mutating) return;
    setMutating(true);
    try {
      if (confirmKind === "cancel") {
        const res = await cancelEventAction(event.id);
        if (res.ok) {
          setConfirmKind(null);
          onFeedback({
            type: "success",
            title: `Cancelled “${event.name}”`,
            detail:
              "Registrations are closed and existing participant records remain preserved.",
            eventId: event.id,
          });
          router.refresh();
        } else {
          setConfirmKind(null);
          onFeedback({
            type: "error",
            title: `Unable to cancel “${event.name}”`,
            detail: res.error,
            eventId: event.id,
          });
        }
      } else {
        const res = await deleteEventAction(event.id);
        if (res.ok) {
          setConfirmKind(null);
          onFeedback({
            type: "success",
            title: `Deleted draft “${event.name}”`,
            detail: "The draft event and its event media were permanently removed.",
          });
          router.refresh();
        } else {
          setConfirmKind(null);
          onFeedback({
            type: "error",
            title: `Unable to delete “${event.name}”`,
            detail: res.error,
            eventId: event.id,
          });
        }
      }
    } catch {
      setConfirmKind(null);
      onFeedback({
        type: "error",
        title: "Action failed",
        detail: "An unexpected server error occurred. Please retry.",
        eventId: event.id,
      });
    } finally {
      setMutating(false);
    }
  };

  const canDeleteDraft = event.status === "draft" && event.registrations === 0;

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          disabled={mutating}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Actions for ${event.name}`}
          className={cn(
            "inline-flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D3A451] cursor-pointer disabled:opacity-50",
            tone === "dark-cover"
              ? "border-white/20 bg-black/50 text-[#FAF6EE] backdrop-blur-md hover:border-[#F8D990]/50 hover:bg-black/70"
              : "border-[var(--overview-divider)] bg-[var(--overview-card-bg)] text-[var(--overview-text-primary)] hover:border-[#C9A66B]/60 hover:bg-[var(--overview-card-secondary)]",
            open && "ring-2 ring-[#D3A451]/45"
          )}
        >
          {mutating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <MoreHorizontal className="h-3.5 w-3.5" />
          )}
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial="hidden"
              animate="visible"
              exit="exit"
              variants={MOTION_VARIANTS.dropdown}
              role="menu"
              aria-label={`${event.name} actions`}
              className="absolute right-0 z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-2xl border border-[rgba(255,231,191,0.20)] bg-[rgba(20,19,15,0.95)] p-1.5 text-[#F8F5EE] shadow-[0_22px_48px_-14px_rgba(8,7,5,0.75)] backdrop-blur-xl"
            >
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D3A451]">
                Manage Event
              </div>

              <div className="space-y-0.5">
                {[
                  {
                    href: `/dashboard/events/${event.id}/edit`,
                    label: "Edit Details",
                    icon: Pencil,
                  },
                  {
                    href: `/dashboard/events/${event.id}/page-builder`,
                    label: "Landing Page Builder",
                    icon: LayoutTemplate,
                  },
                  {
                    href: `/dashboard/events/${event.id}/form-builder`,
                    label: "Registration Form",
                    icon: ClipboardList,
                  },
                  {
                    href: `/dashboard/events/${event.id}/tickets`,
                    label: "Tickets & Capacity",
                    icon: Ticket,
                  },
                  {
                    href: `/dashboard/events/${event.id}/publish`,
                    label: "Publishing & Public Link",
                    icon: Rocket,
                  },
                  {
                    href: `/dashboard/events/${event.id}/participants`,
                    label: "Manage Participants",
                    icon: Users,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#ECE7DC] transition-colors hover:bg-white/10 hover:text-[#F8D990]"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[#D3A451]" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              {event.status === "published" && (
                <div className="mt-1.5 border-t border-white/10 pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onCopyUrl(event.id, event.slug);
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#ECE7DC] transition-colors hover:bg-white/10 hover:text-[#F8D990] cursor-pointer"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 shrink-0 text-[#D3A451]" />
                    )}
                    <span>{copied ? "Copied Public URL" : "Copy Public URL"}</span>
                  </button>

                  <a
                    href={`/event/${event.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#ECE7DC] transition-colors hover:bg-white/10 hover:text-[#F8D990]"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#D3A451]" />
                    <span>Open Public Page</span>
                  </a>
                </div>
              )}

              {event.status !== "cancelled" && (
                <div className="mt-1.5 border-t border-white/10 pt-1.5 space-y-0.5">
                  {event.status === "draft" && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handlePublish()}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#F8D990] transition-colors hover:bg-[#D3A451]/18 cursor-pointer"
                    >
                      <Rocket className="h-3.5 w-3.5 shrink-0" />
                      <span>Publish Event</span>
                    </button>
                  )}

                  {event.status === "published" && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleUnpublish()}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#ECE7DC] transition-colors hover:bg-white/10 cursor-pointer"
                    >
                      <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#D3A451]" />
                      <span>Unpublish to Draft</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      setConfirmKind("cancel");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-amber-300 transition-colors hover:bg-amber-500/15 cursor-pointer"
                  >
                    <Ban className="h-3.5 w-3.5 shrink-0" />
                    <span>Cancel Event</span>
                  </button>

                  {canDeleteDraft && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpen(false);
                        setConfirmKind("delete");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Delete Draft</span>
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Destructive Action Confirmation Dialog */}
      <Dialog
        open={confirmKind !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !mutating) {
            setConfirmKind(null);
          }
        }}
      >
        <DialogContent className="max-w-md border-[var(--overview-divider)] bg-[var(--overview-card-bg)] p-6">
          <DialogHeader>
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
                  confirmKind === "delete"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                )}
              >
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <DialogTitle className="font-serif text-xl text-[#15181F]">
                  {confirmKind === "delete"
                    ? "Permanently delete draft?"
                    : "Cancel this event?"}
                </DialogTitle>
                <DialogDescription className="mt-1.5 text-sm leading-relaxed text-[var(--overview-text-secondary)]">
                  {confirmKind === "delete"
                    ? `Deleting “${event.name}” permanently removes this draft and its uploaded banner/logo media. Drafts with registration history cannot be deleted.`
                    : `Cancelling “${event.name}” closes registrations immediately and removes public visibility while keeping historical attendee records intact.`}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={mutating}
              onClick={() => setConfirmKind(null)}
            >
              Keep Event
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={mutating}
              onClick={() => void handleConfirmMutation()}
              className="border-transparent bg-[#B42318] text-white hover:bg-[#912018] focus-visible:ring-[#B42318]"
            >
              {mutating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {confirmKind === "delete" ? "Deleting..." : "Cancelling..."}
                </>
              ) : confirmKind === "delete" ? (
                "Delete Draft Permanently"
              ) : (
                "Confirm Cancellation"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
