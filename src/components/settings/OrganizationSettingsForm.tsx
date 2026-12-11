"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlignLeft,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getPublicMediaUrl,
  replaceOrganizationLogo,
} from "@/lib/supabase/storage";
import {
  MAX_DESCRIPTION_LENGTH,
  normalizePhoneInput,
  organizationSettingsSchema,
  type OrganizationSettingsFormValues,
} from "@/lib/auth/validation";
import { updateOrganizationSettingsAction } from "@/app/dashboard/settings/actions";
import { OrganizationLogoUpload } from "@/components/auth/OrganizationLogoUpload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import type { AuthenticatedOrganization } from "@/types/auth";
import { cn } from "@/lib/utils";

interface OrganizationSettingsFormProps {
  organization: AuthenticatedOrganization;
  accountEmail: string;
}

const SETTINGS_SECTIONS = [
  { id: "org-branding", label: "Organization Logo & Identity" },
  { id: "org-details", label: "Profile & Contact Details" },
  { id: "org-security", label: "Account & Access Control" },
] as const;

export function OrganizationSettingsForm({
  organization,
  accountEmail,
}: OrganizationSettingsFormProps) {
  const router = useRouter();

  const [currentLogoPath, setCurrentLogoPath] = useState<string | null>(
    organization.logoPath
  );
  const [currentLogoUrl, setCurrentLogoUrl] = useState<string | null>(
    organization.logoUrl
  );
  const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoStatus, setLogoStatus] = useState<
    "idle" | "uploading" | "success" | "error"
  >("idle");
  const [logoFeedback, setLogoFeedback] = useState<string | null>(null);

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [savedOrgName, setSavedOrgName] = useState(
    organization.organizationName
  );
  const [savedEmail, setSavedEmail] = useState(organization.email);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    setError,
    formState: { errors, isDirty },
  } = useForm<OrganizationSettingsFormValues>({
    resolver: zodResolver(organizationSettingsSchema),
    mode: "onTouched",
    defaultValues: {
      organizationName: organization.organizationName,
      email: organization.email,
      phone: organization.phone ?? "",
      description: organization.description ?? "",
    },
  });

  const descriptionValue = useWatch({
    control,
    name: "description",
    defaultValue: organization.description ?? "",
  });

  const handlePhoneBlur = () => {
    const current = getValues("phone").trim();
    const normalized = normalizePhoneInput(current);
    if (normalized !== current) {
      setValue("phone", normalized, { shouldValidate: true, shouldDirty: true });
    }
  };

  const onSaveProfile = handleSubmit(async (values) => {
    if (isSavingProfile) return;
    setIsSavingProfile(true);
    setProfileError(null);
    setProfileSuccess(null);

    try {
      const result = await updateOrganizationSettingsAction(values);
      if (!result.ok) {
        if (result.fieldErrors) {
          for (const [key, msg] of Object.entries(result.fieldErrors)) {
            if (msg) {
              setError(key as keyof OrganizationSettingsFormValues, {
                type: "server",
                message: msg,
              });
            }
          }
        }
        setProfileError(result.error);
        setIsSavingProfile(false);
        return;
      }

      setSavedOrgName(result.organization.organizationName);
      setSavedEmail(result.organization.email);
      setProfileSuccess(
        "Organization profile and contact details updated cleanly."
      );
      setIsSavingProfile(false);
      router.refresh();
    } catch {
      setProfileError(
        "A network error prevented saving organization settings. Please retry."
      );
      setIsSavingProfile(false);
    }
  });

  const handleReplaceLogo = async () => {
    if (!selectedLogoFile || logoStatus === "uploading") {
      setLogoError("Select a JPEG, PNG, or WebP logo image first.");
      return;
    }

    setLogoStatus("uploading");
    setLogoError(null);
    setLogoFeedback(null);

    try {
      const supabase = createClient();
      const res = await replaceOrganizationLogo(
        supabase,
        organization.id,
        selectedLogoFile,
        currentLogoPath
      );

      if (res.error || !res.path) {
        setLogoStatus("error");
        setLogoError(
          res.error ??
            "Unable to upload the new organization logo. Please retry."
        );
        return;
      }

      const publicUrl = getPublicMediaUrl(supabase, res.path);
      setCurrentLogoPath(res.path);
      if (publicUrl) {
        setCurrentLogoUrl(publicUrl);
      }
      setSelectedLogoFile(null);
      setLogoStatus("success");
      setLogoFeedback(
        res.cleanupWarning ??
          "Organization logo uploaded and saved to your profile."
      );
      router.refresh();
    } catch {
      setLogoStatus("error");
      setLogoError(
        "A network error prevented uploading your new logo. Your selected image is preserved."
      );
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Anchor Navigation & Verified Account Card */}
      <aside className="space-y-4 lg:col-span-4">
        <nav
          aria-label="Settings sections"
          className="rounded-xl border border-[var(--border-subtle)] bg-surface p-2 shadow-[var(--shadow-xs)]"
        >
          {SETTINGS_SECTIONS.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="flex min-h-10 items-center rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-surface-muted hover:text-ink-900"
            >
              {section.label}
            </a>
          ))}
        </nav>

        <Card className="border-[var(--border-subtle)] bg-surface p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Tenant Security
            </span>
            <Badge variant="blue" className="capitalize">
              {organization.status}
            </Badge>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Profile updates are protected by Row-Level Security and restricted
            to your authenticated owner account ({accountEmail}). Status and
            ownership identifiers are locked server-side.
          </p>
          <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
            Org ID: {organization.id}
          </p>
        </Card>
      </aside>

      {/* Right Organization Settings Forms */}
      <div className="space-y-6 lg:col-span-8">
        {/* 1. Organization Logo & Branding */}
        <Card
          id="org-branding"
          className="scroll-mt-20 border-[var(--border-subtle)] bg-surface"
        >
          <CardHeader className="pb-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {currentLogoUrl ? (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white p-1.5 shadow-[var(--shadow-xs)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentLogoUrl}
                      alt={`${savedOrgName} logo`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-ink-900/15 bg-ink-900 text-white shadow-[var(--shadow-sm)]">
                    <Building2 className="h-6 w-6" />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="truncate text-lg">
                      {savedOrgName}
                    </CardTitle>
                    <Badge variant="blue" className="capitalize">
                      {organization.status}
                    </Badge>
                  </div>
                  <CardDescription className="mt-1 truncate">
                    {savedEmail}
                  </CardDescription>
                </div>
              </div>
            </div>
          </CardHeader>

          <Separator />

          <CardContent className="space-y-4 pt-6">
            <OrganizationLogoUpload
              file={selectedLogoFile}
              onFileChange={(file) => {
                setSelectedLogoFile(file);
                setLogoStatus("idle");
                setLogoFeedback(null);
              }}
              error={logoError}
              onValidationError={setLogoError}
              disabled={logoStatus === "uploading"}
              label="Replace Organization Logo"
              required={false}
            />

            {logoFeedback && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3.5 py-2.5 text-xs text-[var(--status-success-text)]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{logoFeedback}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[var(--text-muted)]">
                Stored privately under your organization folder in{" "}
                <span className="font-mono">niprix-event-media</span>. Max 5 MB
                (JPEG, PNG, WebP).
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!selectedLogoFile || logoStatus === "uploading"}
                onClick={() => void handleReplaceLogo()}
              >
                {logoStatus === "uploading" ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Uploading Logo...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" />
                    Upload New Logo
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 2. Profile & Contact Details Form */}
        <Card
          id="org-details"
          className="scroll-mt-20 border-[var(--border-subtle)] bg-surface"
        >
          <CardHeader>
            <CardTitle className="text-base">
              Organization Profile &amp; Contact Information
            </CardTitle>
            <CardDescription>
              Keep your organization display name, contact channels, and public
              summary up to date across dashboards and events.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={onSaveProfile} noValidate className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="settings-org-name"
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    <Building2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Organization Name <span className="text-coral-600">*</span>
                  </label>
                  <Input
                    id="settings-org-name"
                    disabled={isSavingProfile}
                    aria-invalid={Boolean(errors.organizationName)}
                    {...register("organizationName")}
                  />
                  {errors.organizationName && (
                    <p className="text-xs text-rose-600">
                      {errors.organizationName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-org-email"
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Organization Contact Email{" "}
                    <span className="text-coral-600">*</span>
                  </label>
                  <Input
                    id="settings-org-email"
                    type="email"
                    disabled={isSavingProfile}
                    aria-invalid={Boolean(errors.email)}
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="text-xs text-rose-600">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-org-phone"
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Phone Number <span className="text-coral-600">*</span>
                  </label>
                  <Input
                    id="settings-org-phone"
                    type="tel"
                    disabled={isSavingProfile}
                    aria-invalid={Boolean(errors.phone)}
                    {...register("phone", { onBlur: handlePhoneBlur })}
                  />
                  {errors.phone && (
                    <p className="text-xs text-rose-600">
                      {errors.phone.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="settings-org-description"
                      className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                    >
                      <AlignLeft className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      Organization Description{" "}
                      <span className="text-coral-600">*</span>
                    </label>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {descriptionValue.length} / {MAX_DESCRIPTION_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="settings-org-description"
                    rows={4}
                    maxLength={MAX_DESCRIPTION_LENGTH}
                    disabled={isSavingProfile}
                    aria-invalid={Boolean(errors.description)}
                    className={cn(
                      "w-full rounded-lg border bg-surface px-3 py-2.5 text-sm text-ink-900 shadow-[var(--shadow-xs)] transition-colors placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                      errors.description
                        ? "border-rose-400"
                        : "border-[var(--border-default)]"
                    )}
                    {...register("description")}
                  />
                  {errors.description && (
                    <p className="text-xs text-rose-600">
                      {errors.description.message}
                    </p>
                  )}
                </div>
              </div>

              {profileError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--status-error-text)]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              {profileSuccess && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3.5 py-2.5 text-xs text-[var(--status-success-text)]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{profileSuccess}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSavingProfile || !isDirty}
                >
                  {isSavingProfile ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Saving Profile...
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      Save Organization Details
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* 3. Account & Access Read-Only Context */}
        <Card
          id="org-security"
          className="scroll-mt-20 border-[var(--border-subtle)] bg-surface"
        >
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Workspace Authentication &amp; Isolation
                </CardTitle>
                <CardDescription>
                  Server-verified session and database policy guarantees.
                </CardDescription>
              </div>
              <Badge variant="outline" className="gap-1 text-[11px]">
                <ShieldCheck className="h-3 w-3 text-cobalt-600" />
                RLS Enforced
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-ivory-soft/70 p-3.5 space-y-1">
              <p className="font-medium text-[var(--text-muted)]">
                Authenticated Owner Email
              </p>
              <p className="font-semibold text-ink-900 break-all">
                {accountEmail}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-ivory-soft/70 p-3.5 space-y-1">
              <p className="font-medium text-[var(--text-muted)]">
                Account Status
              </p>
              <p className="font-semibold capitalize text-ink-900">
                {organization.status} Organization
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
