"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Globe,
  Info,
  LayoutTemplate,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Rocket,
  Save,
  Ticket,
  Trash2,
  User,
  Users,
  Video,
} from "lucide-react";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import {
  getPublicMediaUrl,
  removeStorageMediaObjects,
  uploadEventMedia,
  validateMediaFile,
} from "@/lib/supabase/storage";
import {
  COMMON_IANA_TIMEZONES,
  EVENT_CATEGORY_PRESETS,
  MAX_EVENT_DESCRIPTION_LENGTH,
  eventFormClientSchema,
  resolveSafeEventTimeZone,
  utcIsoToWallClock,
  wallClockToUtcIso,
  type EventFormValues,
} from "@/lib/events/validation";
import {
  cancelEventAction,
  createEventAction,
  deleteEventAction,
  updateEventAction,
  updateEventMediaPathAction,
} from "@/app/dashboard/events/actions";
import type { EditableEventRecord } from "@/lib/events/queries";
import { MOTION_TRANSITION } from "@/lib/motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { EventMediaUpload } from "@/components/events/EventMediaUpload";
import {
  EventGalleryUpload,
  type GalleryDraftEntry,
} from "@/components/events/EventGalleryUpload";
import { parsePromoVideoEmbed } from "@/lib/events/media-links";
import { cn } from "@/lib/utils";

interface EventFormProps {
  mode: "create" | "edit";
  organizationDefaults?: {
    organizationName: string;
    email: string;
    phone: string | null;
  };
  initialEvent?: EditableEventRecord;
}

type SubmitStage =
  | "idle"
  | "saving_event"
  | "uploading_media"
  | "media_retry"
  | "created_success"
  | "saved_success";

export function EventForm({
  mode,
  organizationDefaults,
  initialEvent,
}: EventFormProps) {
  const router = useRouter();
  const isEdit = mode === "edit" && Boolean(initialEvent);

  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  const [savedBannerPath, setSavedBannerPath] = useState<string | null>(
    initialEvent?.bannerPath ?? null
  );
  const [savedLogoPath, setSavedLogoPath] = useState<string | null>(
    initialEvent?.logoPath ?? null
  );
  const [savedBannerUrl, setSavedBannerUrl] = useState<string | null>(
    initialEvent?.bannerUrl ?? null
  );
  const [savedLogoUrl, setSavedLogoUrl] = useState<string | null>(
    initialEvent?.logoUrl ?? null
  );
  const [savedGalleryItems, setSavedGalleryItems] = useState<
    Array<{ path: string; url: string }>
  >(initialEvent?.galleryItems ?? []);
  const [galleryItems, setGalleryItems] = useState<GalleryDraftEntry[]>(() =>
    (initialEvent?.galleryItems ?? []).map((item) => ({
      kind: "existing",
      id: `existing-${item.path}`,
      path: item.path,
      url: item.url,
    }))
  );
  const [removeExistingBanner, setRemoveExistingBanner] = useState(false);
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false);

  const [stage, setStage] = useState<SubmitStage>("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const [cleanupWarning, setCleanupWarning] = useState<string | null>(null);
  const [createdEvent, setCreatedEvent] = useState<{
    id: string;
    slug: string;
  } | null>(null);

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [lifecycleBusy, setLifecycleBusy] = useState<
    "idle" | "cancelling" | "deleting"
  >("idle");
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  const initialTimezone = initialEvent?.timezone ?? "UTC";

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormClientSchema),
    mode: "onTouched",
    defaultValues: {
      name: initialEvent?.name ?? "",
      category: initialEvent?.category ?? "",
      description: initialEvent?.description ?? "",
      timezone: initialTimezone,
      startLocal: initialEvent
        ? utcIsoToWallClock(initialEvent.startAt, initialTimezone)
        : "",
      endLocal: initialEvent
        ? utcIsoToWallClock(initialEvent.endAt, initialTimezone)
        : "",
      eventMode: initialEvent?.eventMode ?? "offline",
      venueName: initialEvent?.venueName ?? "",
      venueAddress: initialEvent?.venueAddress ?? "",
      onlineMeetingUrl: initialEvent?.onlineMeetingUrl ?? "",
      promoVideoUrl: initialEvent?.promoVideoUrl ?? "",
      organizerName:
        initialEvent?.organizerName ??
        organizationDefaults?.organizationName ??
        "",
      organizerEmail:
        initialEvent?.organizerEmail ?? organizationDefaults?.email ?? "",
      organizerPhone:
        initialEvent?.organizerPhone ?? organizationDefaults?.phone ?? "",
      maxCapacity: initialEvent ? String(initialEvent.maxCapacity) : "100",
    },
  });

  const watchedName = useWatch({ control, name: "name", defaultValue: "" });
  const watchedCategory = useWatch({
    control,
    name: "category",
    defaultValue: "",
  });
  const watchedDescription = useWatch({
    control,
    name: "description",
    defaultValue: "",
  });
  const watchedTimezone = useWatch({
    control,
    name: "timezone",
    defaultValue: initialTimezone,
  });
  const watchedMode = useWatch({
    control,
    name: "eventMode",
    defaultValue: initialEvent?.eventMode ?? "offline",
  });
  const watchedCapacity = useWatch({
    control,
    name: "maxCapacity",
    defaultValue: "100",
  });
  const watchedPromoVideoUrl = useWatch({
    control,
    name: "promoVideoUrl",
    defaultValue: initialEvent?.promoVideoUrl ?? "",
  });
  const promoVideoPreview = useMemo(() => {
    if (!watchedPromoVideoUrl?.trim()) return null;
    return parsePromoVideoEmbed(watchedPromoVideoUrl);
  }, [watchedPromoVideoUrl]);

  const removedExistingGalleryPaths = useMemo(() => {
    const activeExistingPaths = new Set(
      galleryItems
        .filter((entry): entry is Extract<GalleryDraftEntry, { kind: "existing" }> => entry.kind === "existing")
        .map((entry) => entry.path)
    );
    return savedGalleryItems
      .map((item) => item.path)
      .filter((path) => !activeExistingPaths.has(path));
  }, [galleryItems, savedGalleryItems]);

  // Resolve browser IANA timezone after mount on create mode to avoid SSR hydration mismatch.
  useEffect(() => {
    if (mode !== "create") return;
    try {
      const browserTz = resolveSafeEventTimeZone(
        Intl.DateTimeFormat().resolvedOptions().timeZone
      );
      setValue("timezone", browserTz, { shouldDirty: false });
    } catch {
      // Keep default UTC timezone.
    }
  }, [mode, setValue]);

  const timezoneOptions = useMemo(() => {
    const set = new Set<string>([...COMMON_IANA_TIMEZONES]);
    if (watchedTimezone) set.add(watchedTimezone);
    if (initialTimezone) set.add(initialTimezone);
    return Array.from(set);
  }, [watchedTimezone, initialTimezone]);

  const isBusy =
    stage === "saving_event" ||
    stage === "uploading_media" ||
    lifecycleBusy !== "idle";

  const validateSelectedMediaFiles = (): boolean => {
    let valid = true;
    if (bannerFile) {
      const check = validateMediaFile(bannerFile, "event banner");
      if (!check.valid) {
        setBannerError(check.error ?? "Invalid banner file.");
        valid = false;
      } else {
        setBannerError(null);
      }
    }
    if (logoFile) {
      const check = validateMediaFile(logoFile, "event logo");
      if (!check.valid) {
        setLogoError(check.error ?? "Invalid logo file.");
        valid = false;
      } else {
        setLogoError(null);
      }
    }
    for (const entry of galleryItems) {
      if (entry.kind === "new") {
        const check = validateMediaFile(entry.file, "event gallery image");
        if (!check.valid) {
          setGalleryError(
            `${entry.file.name}: ${check.error ?? "Invalid gallery image."}`
          );
          valid = false;
          break;
        }
      }
    }
    return valid;
  };

  /**
   * Uploads selected media for an already-created draft event and persists
   * succeeded paths via `updateEventMediaPathAction`. Preserves failed files
   * for retry without calling `createEventAction` again.
   */
  const uploadPendingMediaForCreatedEvent = async (
    eventId: string,
    pendingBanner: File | null,
    pendingLogo: File | null,
    pendingGallery: GalleryDraftEntry[]
  ) => {
    setFormError(null);
    setCleanupWarning(null);

    const hasPendingGalleryFiles = pendingGallery.some(
      (entry) => entry.kind === "new"
    );

    if (!pendingBanner && !pendingLogo && !hasPendingGalleryFiles) {
      setStage("created_success");
      router.refresh();
      return;
    }

    setStage("uploading_media");
    const supabase = createClient();

    let uploadedBannerPath: string | undefined;
    let uploadedLogoPath: string | undefined;
    const uploadedGalleryByEntryId = new Map<string, string>();
    let bannerFailed = false;
    let logoFailed = false;
    let galleryFailed = false;
    let dbPersisted = false;

    try {
      if (pendingBanner) {
        const bannerRes = await uploadEventMedia(
          supabase,
          eventId,
          "banner",
          pendingBanner
        );
        if (bannerRes.path) {
          uploadedBannerPath = bannerRes.path;
          setBannerError(null);
        } else {
          bannerFailed = true;
          setBannerError(bannerRes.error ?? "Event banner upload failed.");
        }
      }

      if (pendingLogo) {
        const logoRes = await uploadEventMedia(
          supabase,
          eventId,
          "logo",
          pendingLogo
        );
        if (logoRes.path) {
          uploadedLogoPath = logoRes.path;
          setLogoError(null);
        } else {
          logoFailed = true;
          setLogoError(logoRes.error ?? "Event logo upload failed.");
        }
      }

      if (hasPendingGalleryFiles) {
        for (const entry of pendingGallery) {
          if (entry.kind !== "new") continue;
          const res = await uploadEventMedia(
            supabase,
            eventId,
            "gallery",
            entry.file
          );
          if (res.path) {
            uploadedGalleryByEntryId.set(entry.id, res.path);
          } else {
            galleryFailed = true;
            setGalleryError(
              res.error ?? `Failed to upload ${entry.file.name}.`
            );
          }
        }
        if (!galleryFailed) {
          setGalleryError(null);
        }
      }

      const nextGalleryEntries: GalleryDraftEntry[] = pendingGallery.map(
        (entry) => {
          if (entry.kind === "existing") return entry;
          const uploadedPath = uploadedGalleryByEntryId.get(entry.id);
          if (!uploadedPath) return entry;
          const url = getPublicMediaUrl(supabase, uploadedPath) ?? "";
          return {
            kind: "existing",
            id: `existing-${uploadedPath}`,
            path: uploadedPath,
            url,
          };
        }
      );

      const persistedGalleryPaths = nextGalleryEntries
        .filter(
          (entry): entry is Extract<GalleryDraftEntry, { kind: "existing" }> =>
            entry.kind === "existing"
        )
        .map((entry) => entry.path);

      const newlyUploadedGalleryPaths = Array.from(
        uploadedGalleryByEntryId.values()
      );
      const newlyUploadedPaths = [
        uploadedBannerPath,
        uploadedLogoPath,
        ...newlyUploadedGalleryPaths,
      ].filter((path): path is string => Boolean(path));

      if (newlyUploadedPaths.length > 0) {
        const persistRes = await updateEventMediaPathAction({
          eventId,
          bannerPath: uploadedBannerPath,
          logoPath: uploadedLogoPath,
          galleryPaths:
            newlyUploadedGalleryPaths.length > 0
              ? persistedGalleryPaths
              : undefined,
        });

        if (!persistRes.ok) {
          // Database persistence failed: attempt cleanup of unlinked Storage
          // objects and preserve selected File objects so the user can retry.
          try {
            const cleanupRes = await removeStorageMediaObjects(
              supabase,
              eventId,
              newlyUploadedPaths
            );
            if (!cleanupRes.ok) {
              setCleanupWarning(
                "One or more uploaded media files could not be linked to the event or automatically removed from Storage (orphaned upload)."
              );
            }
          } catch {
            setCleanupWarning(
              "One or more uploaded media files could not be linked to the event and automatic Storage cleanup failed (orphaned upload)."
            );
          }

          setStage("media_retry");
          setFormError(
            persistRes.error ??
              "Your draft event was created, but saving the uploaded media reference(s) to the database failed. Retry uploading below."
          );
          return;
        }

        dbPersisted = true;

        // Clear selected File state ONLY after the uploaded path persisted in DB.
        if (uploadedBannerPath) {
          setBannerFile(null);
          setBannerError(null);
          setSavedBannerPath(uploadedBannerPath);
          setSavedBannerUrl(getPublicMediaUrl(supabase, uploadedBannerPath));
        }

        if (uploadedLogoPath) {
          setLogoFile(null);
          setLogoError(null);
          setSavedLogoPath(uploadedLogoPath);
          setSavedLogoUrl(getPublicMediaUrl(supabase, uploadedLogoPath));
        }

        if (newlyUploadedGalleryPaths.length > 0) {
          setGalleryItems(nextGalleryEntries);
          setSavedGalleryItems(
            nextGalleryEntries
              .filter(
                (entry): entry is Extract<GalleryDraftEntry, { kind: "existing" }> =>
                  entry.kind === "existing"
              )
              .map((entry) => ({ path: entry.path, url: entry.url }))
          );
        }
      }

      if (bannerFailed || logoFailed || galleryFailed) {
        setStage("media_retry");
        setFormError(
          newlyUploadedPaths.length > 0
            ? "Your draft event and the completed image(s) were saved, but one or more remaining uploads failed and are preserved below for retry."
            : "Your draft event was created, but media upload failed. Your selected file(s) have been preserved so you can retry below."
        );
        return;
      }

      setStage("created_success");
      router.refresh();
    } catch {
      const newlyUploadedPaths = [
        uploadedBannerPath,
        uploadedLogoPath,
        ...Array.from(uploadedGalleryByEntryId.values()),
      ].filter((path): path is string => Boolean(path));

      if (!dbPersisted && newlyUploadedPaths.length > 0) {
        try {
          const cleanupRes = await removeStorageMediaObjects(
            supabase,
            eventId,
            newlyUploadedPaths
          );
          if (!cleanupRes.ok) {
            setCleanupWarning(
              "Media saving was interrupted and automatic cleanup of an orphaned Storage upload failed."
            );
          }
        } catch {
          setCleanupWarning(
            "Media saving was interrupted and automatic cleanup of an orphaned Storage upload encountered an error."
          );
        }
      }

      if (!dbPersisted || bannerFailed || logoFailed || galleryFailed) {
        setStage("media_retry");
        setFormError(
          "Your draft event is saved, but an unexpected network or server error interrupted media upload. Retry uploading the remaining media below."
        );
      }
    }
  };

  const handleCreateSubmit = async (values: EventFormValues) => {
    setFormError(null);

    if (!validateSelectedMediaFiles()) {
      return;
    }

    // Never recreate an event if the draft row already succeeded in an earlier attempt.
    if (createdEvent) {
      await uploadPendingMediaForCreatedEvent(
        createdEvent.id,
        bannerFile,
        logoFile,
        galleryItems
      );
      return;
    }

    const startAt = wallClockToUtcIso(values.startLocal, values.timezone);
    const endAt = wallClockToUtcIso(values.endLocal, values.timezone);

    if (!startAt || !endAt) {
      setFormError("Please enter valid start and end dates and times.");
      return;
    }

    setStage("saving_event");

    try {
      const createRes = await createEventAction({
        name: values.name.trim(),
        category: values.category.trim(),
        description: values.description.trim() || null,
        startAt,
        endAt,
        timezone: values.timezone.trim(),
        eventMode: values.eventMode,
        venueName:
          values.eventMode === "offline" ? values.venueName.trim() : null,
        venueAddress:
          values.eventMode === "offline" ? values.venueAddress.trim() : null,
        onlineMeetingUrl:
          values.eventMode === "online"
            ? values.onlineMeetingUrl.trim() || null
            : null,
        promoVideoUrl: values.promoVideoUrl.trim() || null,
        organizerName: values.organizerName.trim(),
        organizerEmail: values.organizerEmail.trim(),
        organizerPhone: values.organizerPhone.trim() || null,
        maxCapacity: Number(values.maxCapacity),
      });

      if (!createRes.ok) {
        setStage("idle");
        if (createRes.fieldErrors) {
          for (const [field, msg] of Object.entries(createRes.fieldErrors)) {
            const targetField =
              field === "startAt"
                ? "startLocal"
                : field === "endAt"
                  ? "endLocal"
                  : field;
            setError(targetField as keyof EventFormValues, { message: msg });
          }
        }
        setFormError(createRes.error);
        return;
      }

      const newEvent = { id: createRes.eventId, slug: createRes.slug };
      setCreatedEvent(newEvent);
      if (createRes.bonusFieldsWarning) {
        setCleanupWarning(createRes.bonusFieldsWarning);
      }

      await uploadPendingMediaForCreatedEvent(
        newEvent.id,
        bannerFile,
        logoFile,
        galleryItems
      );
    } catch {
      setStage("idle");
      setFormError(
        "A network or server error prevented saving the draft event. Please try again."
      );
    }
  };

  const handleEditSubmit = async (values: EventFormValues) => {
    if (!initialEvent) return;
    setFormError(null);
    setCleanupWarning(null);

    if (!validateSelectedMediaFiles()) {
      return;
    }

    const startAt = wallClockToUtcIso(values.startLocal, values.timezone);
    const endAt = wallClockToUtcIso(values.endLocal, values.timezone);

    if (!startAt || !endAt) {
      setFormError("Please enter valid start and end dates and times.");
      return;
    }

    const supabase = createClient();
    const newlyUploadedPaths: string[] = [];
    const oldPathsToDelete: string[] = [];

    let nextBannerPath: string | null | undefined = undefined;
    let nextLogoPath: string | null | undefined = undefined;
    let nextGalleryItemsResolved: Array<{ path: string; url: string }> =
      savedGalleryItems;
    let dbCommitted = false;

    try {
      const hasNewGalleryFiles = galleryItems.some(
        (entry) => entry.kind === "new"
      );
      if (bannerFile || logoFile || hasNewGalleryFiles) {
        setStage("uploading_media");
      }

      if (bannerFile) {
        const res = await uploadEventMedia(
          supabase,
          initialEvent.id,
          "banner",
          bannerFile
        );
        if (!res.path) {
          setStage("idle");
          setBannerError(res.error ?? "Banner upload failed.");
          setFormError(res.error ?? "Event banner upload failed.");
          return;
        }
        nextBannerPath = res.path;
        newlyUploadedPaths.push(res.path);
        if (savedBannerPath) {
          oldPathsToDelete.push(savedBannerPath);
        }
      } else if (removeExistingBanner && savedBannerPath) {
        nextBannerPath = null;
        oldPathsToDelete.push(savedBannerPath);
      }

      if (logoFile) {
        const res = await uploadEventMedia(
          supabase,
          initialEvent.id,
          "logo",
          logoFile
        );
        if (!res.path) {
          if (newlyUploadedPaths.length > 0) {
            try {
              const cleanupRes = await removeStorageMediaObjects(
                supabase,
                initialEvent.id,
                newlyUploadedPaths
              );
              if (!cleanupRes.ok) {
                setCleanupWarning(
                  "Logo upload failed and the newly uploaded banner could not be automatically removed from Storage."
                );
              }
            } catch {
              setCleanupWarning(
                "Logo upload failed and automatic cleanup of the newly uploaded banner failed."
              );
            }
          }
          setStage("idle");
          setLogoError(res.error ?? "Event logo upload failed.");
          setFormError(res.error ?? "Event logo upload failed.");
          return;
        }
        nextLogoPath = res.path;
        newlyUploadedPaths.push(res.path);
        if (savedLogoPath) {
          oldPathsToDelete.push(savedLogoPath);
        }
      } else if (removeExistingLogo && savedLogoPath) {
        nextLogoPath = null;
        oldPathsToDelete.push(savedLogoPath);
      }

      if (hasNewGalleryFiles) {
        const resolvedList: Array<{ path: string; url: string }> = [];
        for (const entry of galleryItems) {
          if (entry.kind === "existing") {
            resolvedList.push({ path: entry.path, url: entry.url });
            continue;
          }
          const uploadRes = await uploadEventMedia(
            supabase,
            initialEvent.id,
            "gallery",
            entry.file
          );
          if (!uploadRes.path) {
            if (newlyUploadedPaths.length > 0) {
              try {
                const cleanupRes = await removeStorageMediaObjects(
                  supabase,
                  initialEvent.id,
                  newlyUploadedPaths
                );
                if (!cleanupRes.ok) {
                  setCleanupWarning(
                    "A gallery upload failed and earlier newly uploaded image(s) could not be removed from Storage."
                  );
                }
              } catch {
                setCleanupWarning(
                  "A gallery upload failed and cleanup of newly uploaded image(s) encountered an error."
                );
              }
            }
            setStage("idle");
            setGalleryError(
              uploadRes.error ?? `Failed to upload ${entry.file.name}.`
            );
            setFormError(
              uploadRes.error ?? "Event gallery image upload failed."
            );
            return;
          }
          newlyUploadedPaths.push(uploadRes.path);
          resolvedList.push({
            path: uploadRes.path,
            url: getPublicMediaUrl(supabase, uploadRes.path) ?? "",
          });
        }
        nextGalleryItemsResolved = resolvedList;
      } else {
        nextGalleryItemsResolved = galleryItems
          .filter(
            (entry): entry is Extract<GalleryDraftEntry, { kind: "existing" }> =>
              entry.kind === "existing"
          )
          .map((entry) => ({ path: entry.path, url: entry.url }));
      }

      for (const removedPath of removedExistingGalleryPaths) {
        oldPathsToDelete.push(removedPath);
      }

      const nextGalleryPaths = nextGalleryItemsResolved.map((item) => item.path);

      setStage("saving_event");

      const updateRes = await updateEventAction({
        eventId: initialEvent.id,
        name: values.name.trim(),
        category: values.category.trim(),
        description: values.description.trim() || null,
        startAt,
        endAt,
        timezone: values.timezone.trim(),
        eventMode: values.eventMode,
        venueName:
          values.eventMode === "offline" ? values.venueName.trim() : null,
        venueAddress:
          values.eventMode === "offline" ? values.venueAddress.trim() : null,
        onlineMeetingUrl:
          values.eventMode === "online"
            ? values.onlineMeetingUrl.trim() || null
            : null,
        promoVideoUrl: values.promoVideoUrl.trim() || null,
        galleryPaths: nextGalleryPaths,
        organizerName: values.organizerName.trim(),
        organizerEmail: values.organizerEmail.trim(),
        organizerPhone: values.organizerPhone.trim() || null,
        maxCapacity: Number(values.maxCapacity),
        bannerPath: nextBannerPath,
        logoPath: nextLogoPath,
      });

      if (!updateRes.ok) {
        // DB update did not commit: clean up newly uploaded Storage files.
        if (newlyUploadedPaths.length > 0) {
          try {
            const cleanupRes = await removeStorageMediaObjects(
              supabase,
              initialEvent.id,
              newlyUploadedPaths
            );
            if (!cleanupRes.ok) {
              setCleanupWarning(
                "Saving failed and newly uploaded media file(s) could not be removed automatically from Storage."
              );
            }
          } catch {
            setCleanupWarning(
              "Saving failed and automatic cleanup of newly uploaded media encountered an error."
            );
          }
        }
        setStage("idle");
        if (updateRes.fieldErrors) {
          for (const [field, msg] of Object.entries(updateRes.fieldErrors)) {
            const targetField =
              field === "startAt"
                ? "startLocal"
                : field === "endAt"
                  ? "endLocal"
                  : field;
            setError(targetField as keyof EventFormValues, { message: msg });
          }
        }
        setFormError(updateRes.error);
        return;
      }

      // DB update succeeded: mark committed before any post-commit cleanup so
      // generic error handling can never delete files now referenced in DB.
      dbCommitted = true;

      if (nextBannerPath !== undefined) {
        setSavedBannerPath(nextBannerPath);
        setSavedBannerUrl(getPublicMediaUrl(supabase, nextBannerPath));
      }
      if (nextLogoPath !== undefined) {
        setSavedLogoPath(nextLogoPath);
        setSavedLogoUrl(getPublicMediaUrl(supabase, nextLogoPath));
      }

      setBannerFile(null);
      setLogoFile(null);
      setRemoveExistingBanner(false);
      setRemoveExistingLogo(false);
      setSavedGalleryItems(nextGalleryItemsResolved);
      setGalleryItems(
        nextGalleryItemsResolved.map((item) => ({
          kind: "existing",
          id: `existing-${item.path}`,
          path: item.path,
          url: item.url,
        }))
      );
      setGalleryError(null);

      // Remove old replaced/removed media ONLY after DB references updated.
      // Cleanup failures must not discard the committed DB update or delete new media.
      if (oldPathsToDelete.length > 0) {
        try {
          const oldCleanup = await removeStorageMediaObjects(
            supabase,
            initialEvent.id,
            oldPathsToDelete
          );
          if (!oldCleanup.ok) {
            setCleanupWarning(
              "Your event changes were saved, but one or more replaced image files could not be removed from Storage."
            );
          }
        } catch {
          setCleanupWarning(
            "Your event changes were saved, but cleaning up replaced image files in Storage encountered an error."
          );
        }
      }

      setStage("saved_success");
      router.refresh();
    } catch {
      if (dbCommitted) {
        return;
      }
      if (newlyUploadedPaths.length > 0) {
        try {
          const cleanupRes = await removeStorageMediaObjects(
            supabase,
            initialEvent.id,
            newlyUploadedPaths
          );
          if (!cleanupRes.ok) {
            setCleanupWarning(
              "Saving failed and newly uploaded media file(s) could not be removed automatically from Storage."
            );
          }
        } catch {
          setCleanupWarning(
            "Saving failed and automatic cleanup of newly uploaded media encountered an error."
          );
        }
      }
      setStage("idle");
      setFormError(
        "A network or database error prevented saving your changes. Please retry."
      );
    }
  };

  const onSubmit = isEdit ? handleEditSubmit : handleCreateSubmit;

  const handleConfirmCancelEvent = async () => {
    if (!initialEvent || lifecycleBusy !== "idle") return;
    setLifecycleBusy("cancelling");
    setLifecycleError(null);

    try {
      const res = await cancelEventAction(initialEvent.id);
      if (!res.ok) {
        setLifecycleError(res.error);
        setLifecycleBusy("idle");
        return;
      }
      setCancelDialogOpen(false);
      setLifecycleBusy("idle");
      router.refresh();
    } catch {
      setLifecycleError("Unable to cancel this event right now. Please retry.");
      setLifecycleBusy("idle");
    }
  };

  const handleConfirmDeleteEvent = async () => {
    if (!initialEvent || lifecycleBusy !== "idle") return;
    setLifecycleBusy("deleting");
    setLifecycleError(null);

    try {
      const res = await deleteEventAction(initialEvent.id);
      if (!res.ok) {
        if (
          res.code === "storage_cleanup_failed" ||
          res.code === "media_removed_delete_failed"
        ) {
          setSavedBannerPath(null);
          setSavedBannerUrl(null);
          setSavedLogoPath(null);
          setSavedLogoUrl(null);
          router.refresh();
        }
        setLifecycleError(res.error);
        setLifecycleBusy("idle");
        return;
      }
      setDeleteDialogOpen(false);
      setLifecycleBusy("idle");
      router.refresh();
      router.push("/dashboard/events");
    } catch {
      setLifecycleError("Unable to delete this event right now. Please retry.");
      setLifecycleBusy("idle");
    }
  };

  const handleCreateAnother = () => {
    setCreatedEvent(null);
    setBannerFile(null);
    setLogoFile(null);
    setSavedBannerPath(null);
    setSavedLogoPath(null);
    setSavedBannerUrl(null);
    setSavedLogoUrl(null);
    setSavedGalleryItems([]);
    setGalleryItems([]);
    setBannerError(null);
    setLogoError(null);
    setGalleryError(null);
    setFormError(null);
    setCleanupWarning(null);
    setStage("idle");
    const browserTz = (() => {
      try {
        return resolveSafeEventTimeZone(
          Intl.DateTimeFormat().resolvedOptions().timeZone
        );
      } catch {
        return "UTC";
      }
    })();

    reset({
      name: "",
      category: "",
      description: "",
      timezone: browserTz,
      startLocal: "",
      endLocal: "",
      eventMode: "offline",
      venueName: "",
      venueAddress: "",
      onlineMeetingUrl: "",
      promoVideoUrl: "",
      organizerName: organizationDefaults?.organizationName ?? "",
      organizerEmail: organizationDefaults?.email ?? "",
      organizerPhone: organizationDefaults?.phone ?? "",
      maxCapacity: "100",
    });
  };

  if (stage === "created_success" && createdEvent) {
    return (
      <Card className="mx-auto max-w-2xl border-[var(--status-success-border)] bg-surface p-6 sm:p-8">
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]">
            <CheckCircle2 className="h-7 w-7" />
          </div>

          <div className="space-y-1.5">
            <Badge variant="muted" className="text-[11px]">
              Saved as Draft
            </Badge>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink-900">
              Draft event created
            </h2>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              <strong className="font-semibold text-ink-900">
                {watchedName || "Your event"}
              </strong>{" "}
              has been saved to your organization workspace with slug{" "}
              <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs text-ink-900">
                {createdEvent.slug}
              </code>
              .
            </p>
          </div>

          <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row sm:flex-wrap">
            <Button variant="primary" size="md" asChild>
              <Link href={`/dashboard/events/${createdEvent.id}/page-builder`}>
                <LayoutTemplate className="h-4 w-4" />
                Build Landing Page
              </Link>
            </Button>
            <Button variant="outline" size="md" asChild>
              <Link href={`/dashboard/events/${createdEvent.id}/form-builder`}>
                <ClipboardList className="h-4 w-4" />
                Registration Form
              </Link>
            </Button>
            <Button variant="outline" size="md" asChild>
              <Link href={`/dashboard/events/${createdEvent.id}/tickets`}>
                <Ticket className="h-4 w-4" />
                Ticket Categories
              </Link>
            </Button>
            <Button variant="outline" size="md" asChild>
              <Link href={`/dashboard/events/${createdEvent.id}/edit`}>
                Edit &amp; Manage Event
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" size="md" asChild>
              <Link href="/dashboard/events">Back to Events Directory</Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={handleCreateAnother}
            >
              Create Another Draft
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <>
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid grid-cols-1 gap-6 xl:grid-cols-12"
      >
        {/* Main Column — Form Sections A–F */}
        <div className="space-y-6 xl:col-span-8">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-4 py-3.5 text-sm text-[var(--status-error-text)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-2">
                <p className="font-medium leading-relaxed">{formError}</p>
                {stage === "media_retry" && createdEvent && (
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={isBusy}
                      onClick={() =>
                        void uploadPendingMediaForCreatedEvent(
                          createdEvent.id,
                          bannerFile,
                          logoFile,
                          galleryItems
                        )
                      }
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry Media Upload
                    </Button>
                    <Link
                      href={`/dashboard/events/${createdEvent.id}/edit`}
                      className="text-xs font-semibold underline underline-offset-4"
                    >
                      Manage draft event anyway
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}

          {cleanupWarning && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-sm text-amber-950"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p className="leading-relaxed">{cleanupWarning}</p>
            </div>
          )}

          {stage === "saved_success" && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-sm text-[var(--status-success-text)]"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="font-medium">
                  Event changes and branding saved successfully.
                </span>
              </div>
              <Link
                href="/dashboard/events"
                className="text-xs font-semibold underline underline-offset-4 whitespace-nowrap"
              >
                Events Directory
              </Link>
            </div>
          )}

          {/* Section A — Basic Event Information */}
          <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
            <div className="border-b border-[var(--border-subtle)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Section A
              </p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-ink-900">
                Basic Event Information
              </h2>
            </div>

            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="event-name"
                  className="block text-xs font-semibold text-ink-900"
                >
                  Event Name <span className="text-coral-500">*</span>
                </label>
                <Input
                  id="event-name"
                  placeholder="e.g. NIPRIX Product Engineering Summit"
                  disabled={isBusy || stage === "media_retry"}
                  aria-invalid={Boolean(errors.name)}
                  {...register("name")}
                />
                {errors.name && (
                  <p role="alert" className="text-xs text-[var(--status-error-text)]">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="event-category"
                  className="block text-xs font-semibold text-ink-900"
                >
                  Event Category <span className="text-coral-500">*</span>
                </label>
                <Input
                  id="event-category"
                  placeholder="e.g. Conference, Workshop, Summit"
                  disabled={isBusy || stage === "media_retry"}
                  aria-invalid={Boolean(errors.category)}
                  {...register("category")}
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {EVENT_CATEGORY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isBusy || stage === "media_retry"}
                      onClick={() =>
                        setValue("category", preset, { shouldValidate: true })
                      }
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                        watchedCategory === preset
                          ? "border-cobalt-600 bg-cobalt-50 text-cobalt-700"
                          : "border-[var(--border-subtle)] bg-ivory-soft text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:text-ink-900"
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {errors.category && (
                  <p role="alert" className="text-xs text-[var(--status-error-text)]">
                    {errors.category.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="event-description"
                    className="block text-xs font-semibold text-ink-900"
                  >
                    Event Description{" "}
                    <span className="font-normal text-[var(--text-muted)]">
                      (Optional)
                    </span>
                  </label>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {watchedDescription?.length ?? 0} /{" "}
                    {MAX_EVENT_DESCRIPTION_LENGTH}
                  </span>
                </div>
                <textarea
                  id="event-description"
                  rows={4}
                  maxLength={MAX_EVENT_DESCRIPTION_LENGTH}
                  placeholder="Share the program overview, target audience, and key sessions..."
                  disabled={isBusy || stage === "media_retry"}
                  aria-invalid={Boolean(errors.description)}
                  {...register("description")}
                  className="w-full resize-y rounded-md border border-[var(--border-default)] bg-surface px-3.5 py-2.5 text-sm text-navy-900 shadow-[var(--shadow-xs)] transition-colors placeholder:text-[var(--text-muted)] focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-surface-muted/70"
                />
                {errors.description && (
                  <p role="alert" className="text-xs text-[var(--status-error-text)]">
                    {errors.description.message}
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Section B — Date and Schedule */}
          <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
            <div className="border-b border-[var(--border-subtle)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Section B
              </p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-ink-900">
                Date and Schedule
              </h2>
            </div>

            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="event-timezone"
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
                >
                  <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  Event Timezone <span className="text-coral-500">*</span>
                </label>
                <select
                  id="event-timezone"
                  disabled={isBusy || stage === "media_retry"}
                  {...register("timezone")}
                  className="flex h-10 w-full rounded-md border border-[var(--border-default)] bg-surface px-3 text-sm text-navy-900 shadow-[var(--shadow-xs)] focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-surface-muted/70"
                >
                  {timezoneOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
                {errors.timezone && (
                  <p role="alert" className="text-xs text-[var(--status-error-text)]">
                    {errors.timezone.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="event-start-local"
                    className="block text-xs font-semibold text-ink-900"
                  >
                    Start Date &amp; Time{" "}
                    <span className="text-coral-500">*</span>
                  </label>
                  <Input
                    id="event-start-local"
                    type="datetime-local"
                    disabled={isBusy || stage === "media_retry"}
                    aria-invalid={Boolean(errors.startLocal)}
                    {...register("startLocal")}
                  />
                  {errors.startLocal && (
                    <p role="alert" className="text-xs text-[var(--status-error-text)]">
                      {errors.startLocal.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="event-end-local"
                    className="block text-xs font-semibold text-ink-900"
                  >
                    End Date &amp; Time{" "}
                    <span className="text-coral-500">*</span>
                  </label>
                  <Input
                    id="event-end-local"
                    type="datetime-local"
                    disabled={isBusy || stage === "media_retry"}
                    aria-invalid={Boolean(errors.endLocal)}
                    {...register("endLocal")}
                  />
                  {errors.endLocal && (
                    <p role="alert" className="text-xs text-[var(--status-error-text)]">
                      {errors.endLocal.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-cobalt-200 bg-cobalt-50/70 px-3.5 py-2.5 text-xs text-ink-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-700" />
                <p>
                  Entered start and end times are interpreted in{" "}
                  <strong className="font-semibold">{watchedTimezone}</strong>{" "}
                  and converted to UTC when saved.
                </p>
              </div>
            </div>
          </Card>

          {/* Section C — Event Format and Venue */}
          <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
            <div className="border-b border-[var(--border-subtle)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Section C
              </p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-ink-900">
                Event Format and Venue
              </h2>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "offline",
                      label: "Offline / In-Person",
                      hint: "Physical venue name and street address",
                      icon: MapPin,
                    },
                    {
                      value: "online",
                      label: "Online Event",
                      hint: "Virtual experience with no physical venue",
                      icon: Globe,
                    },
                  ] as const
                ).map((option) => {
                  const Icon = option.icon;
                  const active = watchedMode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={isBusy || stage === "media_retry"}
                      aria-pressed={active}
                      onClick={() =>
                        setValue("eventMode", option.value, {
                          shouldValidate: true,
                        })
                      }
                      className={cn(
                        "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                        active
                          ? "border-cobalt-600 bg-cobalt-50/80 ring-1 ring-cobalt-600/20"
                          : "border-[var(--border-default)] bg-ivory-soft/50 hover:bg-ivory-soft"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                          active
                            ? "bg-cobalt-600 text-white"
                            : "bg-surface text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-ink-900">
                          {option.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {option.hint}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {watchedMode === "offline" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="event-venue-name"
                      className="block text-xs font-semibold text-ink-900"
                    >
                      Venue Name <span className="text-coral-500">*</span>
                    </label>
                    <Input
                      id="event-venue-name"
                      placeholder="e.g. Bharat Mandapam, Hall 4"
                      disabled={isBusy || stage === "media_retry"}
                      aria-invalid={Boolean(errors.venueName)}
                      {...register("venueName")}
                    />
                    {errors.venueName && (
                      <p role="alert" className="text-xs text-[var(--status-error-text)]">
                        {errors.venueName.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="event-venue-address"
                      className="block text-xs font-semibold text-ink-900"
                    >
                      Venue Address <span className="text-coral-500">*</span>
                    </label>
                    <Input
                      id="event-venue-address"
                      placeholder="e.g. Pragati Maidan, New Delhi"
                      disabled={isBusy || stage === "media_retry"}
                      aria-invalid={Boolean(errors.venueAddress)}
                      {...register("venueAddress")}
                    />
                    {errors.venueAddress && (
                      <p role="alert" className="text-xs text-[var(--status-error-text)]">
                        {errors.venueAddress.message}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/70 p-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="event-online-meeting-url"
                      className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
                    >
                      <Globe className="h-3.5 w-3.5 text-cobalt-700" />
                      Online Meeting / Stream URL{" "}
                      <span className="font-normal text-[var(--text-muted)]">
                        (Optional)
                      </span>
                    </label>
                    <Input
                      id="event-online-meeting-url"
                      type="url"
                      placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                      disabled={isBusy || stage === "media_retry"}
                      aria-invalid={Boolean(errors.onlineMeetingUrl)}
                      {...register("onlineMeetingUrl")}
                    />
                    {errors.onlineMeetingUrl ? (
                      <p role="alert" className="text-xs text-[var(--status-error-text)]">
                        {errors.onlineMeetingUrl.message}
                      </p>
                    ) : (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Physical venue fields are omitted in online mode. Add
                        a Zoom, Google Meet, Microsoft Teams, or livestream link
                        for attendees.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Section D — Organizer Information */}
          <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
            <div className="border-b border-[var(--border-subtle)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Section D
              </p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-ink-900">
                Organizer Information
              </h2>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="event-organizer-name"
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
                >
                  <User className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  Organizer Name <span className="text-coral-500">*</span>
                </label>
                <Input
                  id="event-organizer-name"
                  placeholder="e.g. NIPRIX Events Team"
                  disabled={isBusy || stage === "media_retry"}
                  aria-invalid={Boolean(errors.organizerName)}
                  {...register("organizerName")}
                />
                {errors.organizerName && (
                  <p role="alert" className="text-xs text-[var(--status-error-text)]">
                    {errors.organizerName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="event-organizer-email"
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
                >
                  <Mail className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  Organizer Email <span className="text-coral-500">*</span>
                </label>
                <Input
                  id="event-organizer-email"
                  type="email"
                  placeholder="events@organization.com"
                  disabled={isBusy || stage === "media_retry"}
                  aria-invalid={Boolean(errors.organizerEmail)}
                  {...register("organizerEmail")}
                />
                {errors.organizerEmail && (
                  <p role="alert" className="text-xs text-[var(--status-error-text)]">
                    {errors.organizerEmail.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="event-organizer-phone"
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
                >
                  <Phone className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  Organizer Phone{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    (Optional)
                  </span>
                </label>
                <Input
                  id="event-organizer-phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  disabled={isBusy || stage === "media_retry"}
                  aria-invalid={Boolean(errors.organizerPhone)}
                  {...register("organizerPhone")}
                />
                {errors.organizerPhone && (
                  <p role="alert" className="text-xs text-[var(--status-error-text)]">
                    {errors.organizerPhone.message}
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Section E — Registration Capacity */}
          <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
            <div className="border-b border-[var(--border-subtle)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Section E
              </p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-ink-900">
                Registration Capacity
              </h2>
            </div>

            <div className="mt-5 space-y-2">
              <label
                htmlFor="event-max-capacity"
                className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
              >
                <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                Maximum Event Capacity <span className="text-coral-500">*</span>
              </label>
              <Input
                id="event-max-capacity"
                type="number"
                min={
                  isEdit && initialEvent
                    ? Math.max(
                        1,
                        initialEvent.nonCancelledRegistrations,
                        initialEvent.allocatedActiveTickets
                      )
                    : 1
                }
                step={1}
                disabled={isBusy || stage === "media_retry"}
                aria-invalid={Boolean(errors.maxCapacity)}
                className="max-w-xs tabular-nums"
                {...register("maxCapacity")}
              />
              {isEdit &&
                initialEvent &&
                (initialEvent.nonCancelledRegistrations > 0 ||
                  initialEvent.allocatedActiveTickets > 0) && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Minimum allowed:{" "}
                    <strong className="font-semibold text-ink-900 tabular-nums">
                      {Math.max(
                        initialEvent.nonCancelledRegistrations,
                        initialEvent.allocatedActiveTickets
                      ).toLocaleString()}
                    </strong>
                    {initialEvent.allocatedActiveTickets >=
                    initialEvent.nonCancelledRegistrations ? (
                      <>
                        {" "}
                        (currently allocated across active{" "}
                        <Link
                          href={`/dashboard/events/${initialEvent.id}/tickets`}
                          className="font-medium text-cobalt-700 underline underline-offset-2 hover:text-cobalt-800"
                        >
                          ticket categories
                        </Link>
                        ).
                      </>
                    ) : (
                      " (active non-cancelled registrations)."
                    )}
                  </p>
                )}
              {errors.maxCapacity && (
                <p role="alert" className="text-xs text-[var(--status-error-text)]">
                  {errors.maxCapacity.message}
                </p>
              )}
            </div>
          </Card>

          {/* Section F — Event Branding */}
          <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
            <div className="border-b border-[var(--border-subtle)] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Section F
              </p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-ink-900">
                Event Branding
              </h2>
            </div>

            <div className="mt-5 space-y-5">
              <EventMediaUpload
                kind="banner"
                label="Event Banner"
                helperText="Recommended 16:9 cover image"
                file={bannerFile}
                onFileChange={(file) => {
                  setBannerFile(file);
                  if (file) setRemoveExistingBanner(false);
                }}
                existingUrl={savedBannerUrl}
                removedExisting={removeExistingBanner}
                onRemoveExisting={
                  isEdit ? () => setRemoveExistingBanner(true) : undefined
                }
                onRestoreExisting={
                  isEdit ? () => setRemoveExistingBanner(false) : undefined
                }
                error={bannerError}
                onValidationError={setBannerError}
                disabled={isBusy}
              />

              <EventMediaUpload
                kind="logo"
                label="Event Logo"
                helperText="Square event emblem or mark"
                file={logoFile}
                onFileChange={(file) => {
                  setLogoFile(file);
                  if (file) setRemoveExistingLogo(false);
                }}
                existingUrl={savedLogoUrl}
                removedExisting={removeExistingLogo}
                onRemoveExisting={
                  isEdit ? () => setRemoveExistingLogo(true) : undefined
                }
                onRestoreExisting={
                  isEdit ? () => setRemoveExistingLogo(false) : undefined
                }
                error={logoError}
                onValidationError={setLogoError}
                disabled={isBusy}
              />

              <div className="border-t border-[var(--border-subtle)] pt-5 space-y-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="event-promo-video-url"
                    className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
                  >
                    <Video className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Promotional Video URL{" "}
                    <span className="font-normal text-[var(--text-muted)]">
                      (Optional · YouTube or Vimeo)
                    </span>
                  </label>
                  <Input
                    id="event-promo-video-url"
                    type="url"
                    placeholder="https://www.youtube.com/watch?v=... or https://vimeo.com/..."
                    disabled={isBusy || stage === "media_retry"}
                    aria-invalid={Boolean(errors.promoVideoUrl)}
                    {...register("promoVideoUrl")}
                  />
                  {errors.promoVideoUrl ? (
                    <p role="alert" className="text-xs text-[var(--status-error-text)]">
                      {errors.promoVideoUrl.message}
                    </p>
                  ) : promoVideoPreview?.ok ? (
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--status-success-text)]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Valid {promoVideoPreview.provider === "youtube" ? "YouTube" : "Vimeo"} video detected and ready for safe embed on your public event page.
                    </p>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Paste a standard YouTube or Vimeo link to showcase a teaser
                      reel or keynote highlight on your public landing page.
                    </p>
                  )}
                </div>

                <EventGalleryUpload
                  items={galleryItems}
                  onItemsChange={setGalleryItems}
                  removedExistingPaths={removedExistingGalleryPaths}
                  onRestoreRemoved={
                    isEdit
                      ? () => {
                          setGalleryItems((prev) => {
                            const existingSet = new Set(
                              prev
                                .filter(
                                  (e): e is Extract<GalleryDraftEntry, { kind: "existing" }> =>
                                    e.kind === "existing"
                                )
                                .map((e) => e.path)
                            );
                            const restored = savedGalleryItems
                              .filter((item) => !existingSet.has(item.path))
                              .map((item) => ({
                                kind: "existing" as const,
                                id: `existing-${item.path}`,
                                path: item.path,
                                url: item.url,
                              }));
                            return [...prev, ...restored];
                          });
                        }
                      : undefined
                  }
                  error={galleryError}
                  onValidationError={setGalleryError}
                  disabled={isBusy}
                />
              </div>
            </div>
          </Card>

          {/* Primary Form Actions */}
          <div className="flex flex-col-reverse gap-3 rounded-xl border border-[var(--border-subtle)] bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <Button variant="outline" size="md" asChild disabled={isBusy}>
              <Link href="/dashboard/events">
                <ArrowLeft className="h-4 w-4" />
                Back to Events
              </Link>
            </Button>

            {stage !== "media_retry" && (
              <motion.div
                whileHover={isBusy ? undefined : { y: -1 }}
                whileTap={isBusy ? undefined : { scale: 0.99 }}
                transition={MOTION_TRANSITION.spring}
              >
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={isBusy}
                  className="w-full sm:w-auto"
                >
                  {stage === "saving_event" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {isEdit ? "Saving Changes..." : "Saving Draft Event..."}
                    </>
                  ) : stage === "uploading_media" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading Event Media...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      {isEdit ? "Save Changes" : "Save Draft Event"}
                    </>
                  )}
                </Button>
              </motion.div>
            )}
          </div>
        </div>

        {/* Secondary Column — Summary & Lifecycle Controls */}
        <aside className="space-y-5 xl:col-span-4">
          <div className="space-y-5 xl:sticky xl:top-20">
            {/* Summary Preview Card */}
            <Card className="overflow-hidden border-[var(--border-subtle)] bg-surface">
              <div
                className="p-5 text-white"
                style={{ backgroundImage: "var(--gradient-navy-panel)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ivory/75">
                    {isEdit ? "Event Summary" : "Draft Summary"}
                  </span>
                  <EventStatusBadge
                    status={initialEvent?.status ?? "draft"}
                  />
                </div>
                <h3 className="mt-3 font-display text-lg font-semibold leading-snug text-white">
                  {watchedName.trim() || "Untitled Event"}
                </h3>
                <p className="mt-1 text-xs text-ivory/75">
                  {watchedCategory.trim() || "Category pending"} ·{" "}
                  {watchedMode === "online" ? "Online" : "Offline"}
                </p>
              </div>

              <div className="space-y-3 p-5 text-xs text-[var(--text-secondary)]">
                {isEdit && initialEvent && (
                  <div className="space-y-2 border-b border-[var(--border-subtle)] pb-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">Public URL</span>
                      {initialEvent.status === "published" ? (
                        <Link
                          href={`/event/${initialEvent.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 truncate font-mono text-[11px] font-medium text-cobalt-700 hover:underline"
                        >
                          /event/{initialEvent.slug}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </Link>
                      ) : (
                        <code className="truncate rounded bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-900">
                          /event/{initialEvent.slug}
                        </code>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">
                        Registration State
                      </span>
                      <span className="font-medium text-ink-900">
                        {initialEvent.registrationOpen ? "Open" : "Closed"}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                    <Calendar className="h-3.5 w-3.5" />
                    Timezone
                  </span>
                  <span className="font-medium text-ink-900">
                    {watchedTimezone}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                    <Users className="h-3.5 w-3.5" />
                    Capacity
                  </span>
                  <span className="font-semibold text-ink-900 tabular-nums">
                    {Number(watchedCapacity || 0).toLocaleString()} seats
                  </span>
                </div>

                {isEdit && initialEvent && (
                  <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">
                        Active Registrations
                      </span>
                      <span className="font-semibold text-ink-900 tabular-nums">
                        {initialEvent.nonCancelledRegistrations.toLocaleString()}
                      </span>
                    </div>
                    <div className="grid gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        asChild
                        className="w-full"
                      >
                        <Link
                          href={`/dashboard/events/${initialEvent.id}/page-builder`}
                        >
                          <LayoutTemplate className="h-3.5 w-3.5" />
                          Build Landing Page
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="w-full"
                      >
                        <Link
                          href={`/dashboard/events/${initialEvent.id}/form-builder`}
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          Build Registration Form
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="w-full"
                      >
                        <Link
                          href={`/dashboard/events/${initialEvent.id}/tickets`}
                        >
                          <Ticket className="h-3.5 w-3.5" />
                          Manage Ticket Categories
                        </Link>
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        asChild
                        className="w-full"
                      >
                        <Link
                          href={`/dashboard/events/${initialEvent.id}/publish`}
                        >
                          <Rocket className="h-3.5 w-3.5" />
                          Publishing &amp; Public Link
                        </Link>
                      </Button>
                    </div>
                  </div>
                )}

                {!isEdit && (
                  <p className="rounded-lg border border-[var(--border-subtle)] bg-ivory-soft p-3 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                    New events are saved strictly as{" "}
                    <strong className="font-semibold text-ink-900">draft</strong>{" "}
                    with registration closed. Ticket categories, registration
                    windows, and publishing controls unlock in upcoming phases.
                  </p>
                )}
              </div>
            </Card>

            {/* Lifecycle Controls (Edit Mode Only) */}
            {isEdit && initialEvent && (
              <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
                <div>
                  <h3 className="font-display text-sm font-semibold text-ink-900">
                    Event Lifecycle
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Cancel an event to preserve attendee history, or delete a
                    draft with zero registrations.
                  </p>
                </div>

                {lifecycleError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] p-3 text-xs text-[var(--status-error-text)]"
                  >
                    {lifecycleError}
                  </div>
                )}

                <div className="space-y-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy || initialEvent.status === "cancelled"}
                    onClick={() => {
                      setLifecycleError(null);
                      setCancelDialogOpen(true);
                    }}
                    className="w-full justify-start"
                  >
                    <Ban className="h-3.5 w-3.5 text-coral-600" />
                    {initialEvent.status === "cancelled"
                      ? "Event Already Cancelled"
                      : "Cancel Event"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      isBusy ||
                      initialEvent.status !== "draft" ||
                      initialEvent.totalRegistrations > 0
                    }
                    onClick={() => {
                      setLifecycleError(null);
                      setDeleteDialogOpen(true);
                    }}
                    className="w-full justify-start border-[var(--status-error-border)] text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Draft Permanently
                  </Button>

                  {initialEvent.totalRegistrations > 0 ? (
                    <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                      Permanent deletion is disabled because this event has{" "}
                      {initialEvent.totalRegistrations.toLocaleString()}{" "}
                      historical registration record(s). Use Cancel Event
                      instead.
                    </p>
                  ) : initialEvent.status !== "draft" ? (
                    <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                      Only draft events with zero registrations can be
                      permanently deleted. Use Cancel Event to close a
                      published event while preserving history.
                    </p>
                  ) : null}
                </div>
              </Card>
            )}
          </div>
        </aside>
      </form>

      {/* Cancel Event Confirmation Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-coral-500" />
              Cancel this event?
            </DialogTitle>
            <DialogDescription>
              Cancelling{" "}
              <strong className="font-semibold text-ink-900">
                {initialEvent?.name}
              </strong>{" "}
              will set its status to <strong>cancelled</strong> and close
              registrations. All historical event details and registrations will
              be preserved.
            </DialogDescription>
          </DialogHeader>

          {lifecycleError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] p-3 text-xs text-[var(--status-error-text)]"
            >
              {lifecycleError}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lifecycleBusy !== "idle"}
              onClick={() => setCancelDialogOpen(false)}
            >
              Keep Event
            </Button>
            <Button
              type="button"
              variant="ink"
              size="sm"
              disabled={lifecycleBusy !== "idle"}
              onClick={() => void handleConfirmCancelEvent()}
            >
              {lifecycleBusy === "cancelling" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Cancelling...
                </>
              ) : (
                "Confirm Cancellation"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Event Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg text-[var(--status-error-text)]">
              <Trash2 className="h-5 w-5" />
              Permanently delete event?
            </DialogTitle>
            <DialogDescription>
              This will permanently remove{" "}
              <strong className="font-semibold text-ink-900">
                {initialEvent?.name}
              </strong>{" "}
              and its uploaded banner/logo media from Storage. This action
              cannot be undone and is only allowed when zero registration records
              exist.
            </DialogDescription>
          </DialogHeader>

          {lifecycleError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] p-3 text-xs text-[var(--status-error-text)]"
            >
              {lifecycleError}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lifecycleBusy !== "idle"}
              onClick={() => setDeleteDialogOpen(false)}
            >
              Keep Event
            </Button>
            <Button
              type="button"
              variant="ink"
              size="sm"
              disabled={lifecycleBusy !== "idle"}
              onClick={() => void handleConfirmDeleteEvent()}
              className="bg-[#B42318] hover:bg-[#911C13]"
            >
              {lifecycleBusy === "deleting" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Permanently"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
