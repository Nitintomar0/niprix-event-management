import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AllowedParticipantFileMime,
  UploadedFileAnswer,
} from "@/types/registration-form";

export const EVENT_MEDIA_BUCKET = "niprix-event-media";
export const PARTICIPANT_UPLOADS_BUCKET = "niprix-participant-uploads";
export const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PARTICIPANT_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_LOGO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_PARTICIPANT_MIME_TYPES: readonly AllowedParticipantFileMime[] =
  ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface LogoValidationResult {
  valid: boolean;
  error?: string;
}

export function validateMediaFile(
  file: File | null | undefined,
  subject = "image"
): LogoValidationResult {
  if (!file) {
    return {
      valid: false,
      error: `Please upload a ${subject} (JPEG, PNG, or WebP).`,
    };
  }

  if (
    !ALLOWED_LOGO_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_LOGO_MIME_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error:
        "Unsupported file format. Only JPEG, PNG, and WebP images are allowed.",
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "The selected image file appears to be empty.",
    };
  }

  if (file.size > MAX_LOGO_SIZE_BYTES) {
    return {
      valid: false,
      error:
        "Image exceeds the 5 MB size limit. Please choose a smaller file.",
    };
  }

  return { valid: true };
}

export function validateOrganizationLogoFile(
  file: File | null | undefined
): LogoValidationResult {
  return validateMediaFile(file, "organization logo");
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getUniqueSuffix(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 12);
}

export function buildOrganizationLogoPath(
  organizationId: string,
  mimeType: string
): string {
  const ext = MIME_TO_EXT[mimeType] ?? "png";
  return `organizations/${organizationId}/branding/logo-${Date.now()}-${getUniqueSuffix()}.${ext}`;
}

export type EventMediaKind =
  | "banner"
  | "logo"
  | "gallery"
  | "page-banner"
  | "section-image";

export function buildEventMediaPath(
  organizationId: string,
  eventId: string,
  kind: EventMediaKind,
  mimeType: string
): string {
  const ext = MIME_TO_EXT[mimeType] ?? "png";
  return `organizations/${organizationId}/events/${eventId}/${kind}-${Date.now()}-${getUniqueSuffix()}.${ext}`;
}

export function isValidEventMediaPathForOwner(
  objectPath: string,
  organizationId: string,
  eventId: string
): boolean {
  if (!objectPath || objectPath.includes("..") || objectPath.endsWith("/")) {
    return false;
  }
  const prefix = `organizations/${organizationId}/events/${eventId}/`;
  if (!objectPath.startsWith(prefix)) {
    return false;
  }
  const fileName = objectPath.slice(prefix.length);
  return fileName.length > 0 && !fileName.includes("/");
}

export function sanitizeParticipantUploadFilename(fileName: string): string {
  const normalized = fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");
  return normalized.slice(0, 80) || "document";
}

export function buildParticipantUploadPath(
  organizationId: string,
  eventId: string,
  originalFileName: string,
  explicitFolderUuid?: string
): string {
  const folderUuid =
    explicitFolderUuid && UUID_PATTERN.test(explicitFolderUuid)
      ? explicitFolderUuid.toLowerCase()
      : typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(16).padStart(8, "0")}-0000-4000-8000-${Math.random()
            .toString(16)
            .slice(2, 14)
            .padStart(12, "0")}`;
  const cleanName = sanitizeParticipantUploadFilename(originalFileName);
  return `organizations/${organizationId}/events/${eventId}/registrations/${folderUuid}/${cleanName}`;
}

export function isValidParticipantUploadPathForEvent(
  objectPath: string,
  organizationId: string,
  eventId: string
): boolean {
  if (!objectPath || objectPath.includes("..") || objectPath.endsWith("/")) {
    return false;
  }
  const prefix = `organizations/${organizationId}/events/${eventId}/registrations/`;
  if (!objectPath.startsWith(prefix)) {
    return false;
  }
  const rest = objectPath.slice(prefix.length);
  const parts = rest.split("/");
  if (parts.length !== 2) return false;
  const [uploadUuid, fileName] = parts;
  return Boolean(
    uploadUuid &&
      UUID_PATTERN.test(uploadUuid) &&
      fileName &&
      fileName.length > 0 &&
      fileName.length <= 200
  );
}

export function validateParticipantUploadFile(
  file: File | null | undefined,
  allowedMimeTypes?: AllowedParticipantFileMime[] | null,
  maxFileSizeMb?: number | null
): LogoValidationResult {
  if (!file) {
    return { valid: false, error: "Please select a file to upload." };
  }

  const allowedSet = new Set<string>(
    allowedMimeTypes && allowedMimeTypes.length > 0
      ? allowedMimeTypes
      : ALLOWED_PARTICIPANT_MIME_TYPES
  );

  const normalizedMime = file.type.toLowerCase().trim();
  if (!allowedSet.has(normalizedMime)) {
    return {
      valid: false,
      error: `Unsupported file type. Allowed formats: ${Array.from(allowedSet)
        .map((m) => m.split("/")[1]?.toUpperCase() ?? m)
        .join(", ")}.`,
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: "The selected file appears to be empty." };
  }

  const boundedMb = Math.min(5, Math.max(1, maxFileSizeMb ?? 5));
  const maxBytes = boundedMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `File exceeds the ${boundedMb} MB size limit.`,
    };
  }

  return { valid: true };
}

export type UploadParticipantFileResult =
  | { ok: true; value: UploadedFileAnswer }
  | { ok: false; error: string };

/**
 * Uploads a registration attachment anonymously/publicly ONLY to the private
 * `niprix-participant-uploads` bucket inside the organization/event folder.
 */
export async function uploadParticipantRegistrationFile(
  supabase: SupabaseClient,
  params: {
    organizationId: string;
    eventId: string;
    file: File;
    uploadUuid?: string;
    allowedMimeTypes?: AllowedParticipantFileMime[] | null;
    maxFileSizeMb?: number | null;
  }
): Promise<UploadParticipantFileResult> {
  const {
    organizationId,
    eventId,
    file,
    uploadUuid,
    allowedMimeTypes,
    maxFileSizeMb,
  } = params;

  if (!UUID_PATTERN.test(organizationId) || !UUID_PATTERN.test(eventId)) {
    return { ok: false, error: "Invalid event upload context." };
  }

  if (uploadUuid !== undefined && !UUID_PATTERN.test(uploadUuid)) {
    return { ok: false, error: "Invalid reserved upload slot identifier." };
  }

  const check = validateParticipantUploadFile(
    file,
    allowedMimeTypes,
    maxFileSizeMb
  );
  if (!check.valid) {
    return { ok: false, error: check.error ?? "Invalid file." };
  }

  const objectPath = buildParticipantUploadPath(
    organizationId,
    eventId,
    file.name,
    uploadUuid
  );

  const { error: uploadError } = await supabase.storage
    .from(PARTICIPANT_UPLOADS_BUCKET)
    .upload(objectPath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    const msg = uploadError.message.toLowerCase();
    if (msg.includes("bucket") || msg.includes("not found")) {
      return {
        ok: false,
        error:
          "Private participant uploads require bucket 'niprix-participant-uploads' and migration 20261211000800 in Supabase.",
      };
    }
    return {
      ok: false,
      error:
        "Unable to upload this file right now. Ensure registration is open and try again.",
    };
  }

  return {
    ok: true,
    value: {
      path: objectPath,
      fileName: file.name.slice(0, 200),
      mimeType: file.type.toLowerCase().trim() as AllowedParticipantFileMime,
      sizeBytes: file.size,
    },
  };
}

/**
 * Generates a short-lived signed download URL for an organizer's own
 * participant file inside private bucket `niprix-participant-uploads`.
 */
export async function createParticipantUploadSignedUrl(
  supabase: SupabaseClient,
  eventId: string,
  objectPath: string,
  expiresInSeconds = 60
): Promise<{ ok: true; signedUrl: string } | { ok: false; error: string }> {
  const scope = await verifyEventMediaCleanupScope(supabase, eventId);
  if (!scope.ok) {
    return { ok: false, error: scope.error };
  }

  if (
    !isValidParticipantUploadPathForEvent(
      objectPath,
      scope.organizationId,
      scope.eventId
    )
  ) {
    return {
      ok: false,
      error: "File path does not belong to this organization's event.",
    };
  }

  const { data, error } = await supabase.storage
    .from(PARTICIPANT_UPLOADS_BUCKET)
    .createSignedUrl(objectPath, expiresInSeconds, { download: true });

  if (error || !data?.signedUrl) {
    return {
      ok: false,
      error:
        "Unable to generate a temporary download link for this attachment. Ensure bucket 'niprix-participant-uploads' and migration 20261211000800 are applied.",
    };
  }

  return { ok: true, signedUrl: data.signedUrl };
}

export function getPublicMediaUrl(
  supabase: SupabaseClient,
  objectPath: string | null | undefined
): string | null {
  if (!objectPath) {
    return null;
  }

  const { data } = supabase.storage
    .from(EVENT_MEDIA_BUCKET)
    .getPublicUrl(objectPath);

  return data.publicUrl ?? null;
}

export interface UploadOrganizationLogoResult {
  path?: string;
  error?: string;
}

interface VerifiedActiveOrgContext {
  userId: string;
  organizationId: string;
}

async function verifyAuthenticatedActiveOrganization(
  supabase: SupabaseClient
): Promise<{ context?: VerifiedActiveOrgContext; error?: string }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error:
        "Your session could not be verified. Please sign in again before uploading media.",
    };
  }

  const { data: ownedOrg, error: orgError } = await supabase
    .from("organizations")
    .select("id, owner_user_id, status")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (orgError) {
    return {
      error:
        "We could not verify your organization ownership due to a database or network issue. Please retry.",
    };
  }

  if (!ownedOrg) {
    return {
      error:
        "Your organization profile is not available yet. Retry organization verification before uploading.",
    };
  }

  if (ownedOrg.status !== "active") {
    return {
      error: `Media uploads are disabled because this organization is currently ${ownedOrg.status}.`,
    };
  }

  return {
    context: {
      userId: user.id,
      organizationId: ownedOrg.id,
    },
  };
}

/**
 * Verifies the authenticated owner and active organization status before
 * uploading the organization logo to `niprix-event-media` and persisting
 * `logo_path` with both `id` and `owner_user_id` filters.
 */
export async function uploadOrganizationLogo(
  supabase: SupabaseClient,
  organizationId: string,
  file: File
): Promise<UploadOrganizationLogoResult> {
  const validation = validateOrganizationLogoFile(file);
  if (!validation.valid) {
    return { error: validation.error };
  }

  const { context, error: authContextError } =
    await verifyAuthenticatedActiveOrganization(supabase);

  if (authContextError || !context) {
    return { error: authContextError };
  }

  if (context.organizationId !== organizationId) {
    return {
      error:
        "Organization ownership verification failed. You can only upload branding for your own organization.",
    };
  }

  const objectPath = buildOrganizationLogoPath(
    context.organizationId,
    file.type
  );

  const { error: uploadError } = await supabase.storage
    .from(EVENT_MEDIA_BUCKET)
    .upload(objectPath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      error:
        "Logo upload could not be completed. Please try selecting your image again or retry.",
    };
  }

  const { data: updatedRows, error: updateError } = await supabase
    .from("organizations")
    .update({ logo_path: objectPath })
    .eq("id", context.organizationId)
    .eq("owner_user_id", context.userId)
    .select("id, logo_path");

  if (updateError || !updatedRows || updatedRows.length !== 1) {
    await supabase.storage.from(EVENT_MEDIA_BUCKET).remove([objectPath]);
    return {
      error:
        "Your logo could not be linked to your organization profile. Please retry.",
    };
  }

  return { path: objectPath };
}

export function isValidOrganizationBrandingPathForOwner(
  objectPath: string,
  organizationId: string
): boolean {
  if (!objectPath || objectPath.includes("..") || objectPath.endsWith("/")) {
    return false;
  }
  const prefix = `organizations/${organizationId}/branding/`;
  if (!objectPath.startsWith(prefix)) {
    return false;
  }
  const fileName = objectPath.slice(prefix.length);
  return fileName.length > 0 && !fileName.includes("/");
}

/**
 * Replaces the active organization's logo via `uploadOrganizationLogo()` and,
 * only after DB persistence succeeds, best-effort removes the replaced branding
 * object owned by the same organization.
 */
export async function replaceOrganizationLogo(
  supabase: SupabaseClient,
  organizationId: string,
  file: File,
  previousLogoPath?: string | null
): Promise<UploadOrganizationLogoResult & { cleanupWarning?: string }> {
  const uploadResult = await uploadOrganizationLogo(supabase, organizationId, file);
  if (uploadResult.error || !uploadResult.path) {
    return uploadResult;
  }

  if (
    previousLogoPath &&
    previousLogoPath !== uploadResult.path &&
    isValidOrganizationBrandingPathForOwner(previousLogoPath, organizationId)
  ) {
    const { error: cleanupError } = await supabase.storage
      .from(EVENT_MEDIA_BUCKET)
      .remove([previousLogoPath]);
    if (cleanupError) {
      return {
        path: uploadResult.path,
        cleanupWarning:
          "Your new logo was saved, though the previous logo file could not be removed from Storage.",
      };
    }
  }

  return { path: uploadResult.path };
}

export interface UploadEventMediaResult {
  path?: string;
  error?: string;
}

/**
 * Verifies authenticated active organization ownership and event ownership,
 * then uploads an event banner or logo into `organizations/{org_id}/events/{event_id}/...`.
 */
export async function uploadEventMedia(
  supabase: SupabaseClient,
  eventId: string,
  kind: EventMediaKind,
  file: File
): Promise<UploadEventMediaResult> {
  const label =
    kind === "banner"
      ? "event banner"
      : kind === "logo"
        ? "event logo"
        : kind === "gallery"
          ? "event gallery image"
          : kind === "page-banner"
            ? "landing page banner"
            : "section image";
  const validation = validateMediaFile(file, label);
  if (!validation.valid) {
    return { error: validation.error };
  }

  const { context, error: authContextError } =
    await verifyAuthenticatedActiveOrganization(supabase);

  if (authContextError || !context) {
    return { error: authContextError };
  }

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select("id, organization_id")
    .eq("id", eventId)
    .eq("organization_id", context.organizationId)
    .maybeSingle();

  if (eventError) {
    return {
      error:
        "Unable to verify event ownership before uploading media. Please retry.",
    };
  }

  if (!eventRow) {
    return {
      error:
        "Event record not found for your active organization. Upload denied.",
    };
  }

  const objectPath = buildEventMediaPath(
    context.organizationId,
    eventRow.id,
    kind,
    file.type
  );

  const { error: uploadError } = await supabase.storage
    .from(EVENT_MEDIA_BUCKET)
    .upload(objectPath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      error: `Failed to upload the ${label}. Please retry.`,
    };
  }

  return { path: objectPath };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STORAGE_LIST_PAGE_SIZE = 100;
const STORAGE_REMOVE_BATCH_SIZE = 100;

export interface RemoveStorageMediaResult {
  ok: boolean;
  error?: string;
}

async function verifyEventMediaCleanupScope(
  supabase: SupabaseClient,
  eventId: string
): Promise<
  | { ok: true; organizationId: string; eventId: string }
  | { ok: false; error: string }
> {
  if (!eventId || !UUID_PATTERN.test(eventId)) {
    return {
      ok: false,
      error: "Valid event identifier is required for media cleanup.",
    };
  }

  const { context, error: authContextError } =
    await verifyAuthenticatedActiveOrganization(supabase);

  if (authContextError || !context) {
    return {
      ok: false,
      error:
        authContextError ??
        "Unable to verify your active organization before cleaning up media.",
    };
  }

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select("id, organization_id")
    .eq("id", eventId)
    .eq("organization_id", context.organizationId)
    .maybeSingle();

  if (eventError) {
    return {
      ok: false,
      error:
        "Unable to verify event ownership before removing media from Storage.",
    };
  }

  if (!eventRow) {
    return {
      ok: false,
      error: "Event not found for your active organization. Cleanup denied.",
    };
  }

  return {
    ok: true,
    organizationId: context.organizationId,
    eventId: eventRow.id,
  };
}

/**
 * Strictly scopes Storage object removal to `niprix-event-media` paths owned
 * by the authenticated active organization and belonging to the specified event.
 * Rejects the entire request if any supplied non-empty path is invalid.
 */
export async function removeStorageMediaObjects(
  supabase: SupabaseClient,
  eventId: string,
  objectPaths: Array<string | null | undefined>
): Promise<RemoveStorageMediaResult> {
  const scope = await verifyEventMediaCleanupScope(supabase, eventId);
  if (!scope.ok) {
    return scope;
  }

  const suppliedPaths = objectPaths.filter(
    (path): path is string => path !== null && path !== undefined
  );

  if (suppliedPaths.length === 0) {
    return { ok: true };
  }

  const hasInvalidPath = suppliedPaths.some(
    (path) =>
      !isValidEventMediaPathForOwner(path, scope.organizationId, scope.eventId)
  );

  if (hasInvalidPath) {
    return {
      ok: false,
      error:
        "Media cleanup rejected because one or more object paths do not belong to this event.",
    };
  }

  const uniquePaths = Array.from(new Set(suppliedPaths));

  const { error } = await supabase.storage
    .from(EVENT_MEDIA_BUCKET)
    .remove(uniquePaths);

  if (error) {
    return {
      ok: false,
      error: "Unable to remove event media files from Storage.",
    };
  }

  return { ok: true };
}

/**
 * Lists and removes every Storage object inside the active organization's
 * event-specific folder (`organizations/{organization_id}/events/{event_id}`)
 * with full pagination, strict path validation, and nested-folder rejection.
 */
export async function removeAllEventMediaObjects(
  supabase: SupabaseClient,
  eventId: string
): Promise<RemoveStorageMediaResult> {
  const scope = await verifyEventMediaCleanupScope(supabase, eventId);
  if (!scope.ok) {
    return scope;
  }

  const eventFolder = `organizations/${scope.organizationId}/events/${scope.eventId}`;
  const discoveredPaths: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error: listError } = await supabase.storage
      .from(EVENT_MEDIA_BUCKET)
      .list(eventFolder, {
        limit: STORAGE_LIST_PAGE_SIZE,
        offset,
        sortBy: { column: "name", order: "asc" },
      });

    if (listError) {
      return {
        ok: false,
        error: "Unable to list event media files from Storage before deletion.",
      };
    }

    const entries = data ?? [];

    for (const entry of entries) {
      // Supabase Storage folder placeholders have `id === null`.
      if (entry.id === null) {
        return {
          ok: false,
          error:
            "Unexpected nested folder found in event media directory. Cleanup rejected.",
        };
      }

      if (!entry.name || entry.name.trim().length === 0) {
        return {
          ok: false,
          error:
            "Invalid empty filename returned while listing event media. Cleanup rejected.",
        };
      }

      const candidatePath = `${eventFolder}/${entry.name}`;
      if (
        !isValidEventMediaPathForOwner(
          candidatePath,
          scope.organizationId,
          scope.eventId
        )
      ) {
        return {
          ok: false,
          error:
            "Media cleanup rejected because an invalid or unexpected object path was found in the event folder.",
        };
      }

      discoveredPaths.push(candidatePath);
    }

    if (entries.length < STORAGE_LIST_PAGE_SIZE) {
      break;
    }

    offset += entries.length;
  }

  const uniquePaths = Array.from(new Set(discoveredPaths));
  if (uniquePaths.length === 0) {
    return { ok: true };
  }

  for (let i = 0; i < uniquePaths.length; i += STORAGE_REMOVE_BATCH_SIZE) {
    const batch = uniquePaths.slice(i, i + STORAGE_REMOVE_BATCH_SIZE);
    const { error: removeError } = await supabase.storage
      .from(EVENT_MEDIA_BUCKET)
      .remove(batch);

    if (removeError) {
      return {
        ok: false,
        error: "Unable to remove all event media files from Storage.",
      };
    }
  }

  return { ok: true };
}
