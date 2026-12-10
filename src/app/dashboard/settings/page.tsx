"use client";

import { useState } from "react";
import {
  Building2,
  Globe,
  Info,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { ScrollReveal } from "@/components/animations/ScrollReveal";
import {
  ORGANIZATION_PROFILE,
  SETTINGS_PREFERENCES_PREVIEW,
} from "@/constants/dashboard";
import { cn } from "@/lib/utils";

const SETTINGS_SECTIONS = [
  { id: "org-profile", label: "Organization Profile" },
  { id: "contact-info", label: "Contact Information" },
  { id: "preferences", label: "Account Preferences" },
] as const;

export default function SettingsWorkspacePage() {
  const [preferences, setPreferences] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      SETTINGS_PREFERENCES_PREVIEW.map((item) => [item.id, item.enabled])
    )
  );

  const togglePreference = (id: string) => {
    setPreferences((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <PageContainer className="space-y-6">
      <PageHeading
        animateTitle
        eyebrow="Workspace Configuration"
        meta={
          <Badge variant="muted" className="text-[11px]">
            Read-only UI Preview
          </Badge>
        }
        title="Organization Settings"
        description="Review organization identity, operational contacts, and workspace defaults for Northstar Forum Group."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Section Navigation & Preview Notice */}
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

          <div className="flex items-start gap-3 rounded-xl border border-cobalt-200 bg-cobalt-50/75 p-4 text-xs leading-relaxed text-ink-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-700" />
            <p>
              <span className="font-semibold">Preview Mode:</span> Organization
              details are read-only until database persistence and role
              authentication are connected in Part 3.
            </p>
          </div>
        </aside>

        {/* Right Structured Configuration Cards */}
        <div className="space-y-6 lg:col-span-8">
          {/* Organization Profile Overview */}
          <ScrollReveal direction="up" distance={16}>
            <Card
              id="org-profile"
              className="scroll-mt-20 border-[var(--border-subtle)] bg-surface"
            >
              <CardHeader className="pb-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div
                      aria-label="Organization logo placeholder"
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-ink-900/15 bg-ink-900 text-white shadow-[var(--shadow-sm)]"
                    >
                      <div className="text-center">
                        <span className="block font-display text-lg font-bold tracking-tight">
                          NF
                        </span>
                        <span className="block text-[9px] font-medium uppercase tracking-[0.14em] text-ivory/70">
                          Logo
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-lg">
                          {ORGANIZATION_PROFILE.name}
                        </CardTitle>
                        <Badge variant="blue">{ORGANIZATION_PROFILE.plan}</Badge>
                      </div>
                      <CardDescription className="mt-1">
                        {ORGANIZATION_PROFILE.legalName} ·{" "}
                        <span className="font-medium text-ink-900">
                          niprix.app/{ORGANIZATION_PROFILE.slug}
                        </span>
                      </CardDescription>
                    </div>
                  </div>

                  <Badge
                    variant="outline"
                    className="self-start text-[11px] sm:self-center"
                  >
                    Logo Upload · Part 3+
                  </Badge>
                </div>
              </CardHeader>

              <Separator />

              <CardContent className="pt-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="org-name"
                      className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                    >
                      <Building2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      Organization Name
                    </label>
                    <Input
                      id="org-name"
                      value={ORGANIZATION_PROFILE.name}
                      readOnly
                      disabled
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="org-slug"
                      className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                    >
                      <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      Workspace Handle
                    </label>
                    <Input
                      id="org-slug"
                      value={ORGANIZATION_PROFILE.slug}
                      readOnly
                      disabled
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="org-timezone"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Default Timezone
                    </label>
                    <Input
                      id="org-timezone"
                      value={ORGANIZATION_PROFILE.timezone}
                      readOnly
                      disabled
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="org-currency"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Settlement Currency
                    </label>
                    <Input
                      id="org-currency"
                      value={ORGANIZATION_PROFILE.currency}
                      readOnly
                      disabled
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </ScrollReveal>

          {/* Contact Information */}
          <ScrollReveal direction="up" distance={16} delay={0.05}>
            <Card
              id="contact-info"
              className="scroll-mt-20 border-[var(--border-subtle)] bg-surface"
            >
              <CardHeader>
                <CardTitle className="text-base">Contact Information</CardTitle>
                <CardDescription>
                  Primary organizer channels displayed on attendee confirmations
                  and operational escalations.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-email"
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Organizer Support Email
                  </label>
                  <Input
                    id="contact-email"
                    value={ORGANIZATION_PROFILE.primaryEmail}
                    readOnly
                    disabled
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-phone"
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Operations Desk
                  </label>
                  <Input
                    id="contact-phone"
                    value={ORGANIZATION_PROFILE.operationsDesk}
                    readOnly
                    disabled
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="contact-hq"
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Headquarters Address
                  </label>
                  <Input
                    id="contact-hq"
                    value={ORGANIZATION_PROFILE.headquarters}
                    readOnly
                    disabled
                  />
                </div>
              </CardContent>
            </Card>
          </ScrollReveal>

          {/* Account Preferences */}
          <ScrollReveal direction="up" distance={16} delay={0.08}>
            <Card
              id="preferences"
              className="scroll-mt-20 border-[var(--border-subtle)] bg-surface"
            >
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      Account Preferences
                    </CardTitle>
                    <CardDescription>
                      Interactive UI state preview for workspace operational
                      defaults.
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-[11px]">
                    <ShieldCheck className="h-3 w-3 text-cobalt-600" />
                    Local UI State Only
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="divide-y divide-[var(--border-subtle)] pt-0">
                {SETTINGS_PREFERENCES_PREVIEW.map((pref) => {
                  const checked = Boolean(preferences[pref.id]);
                  return (
                    <div
                      key={pref.id}
                      className="flex items-center justify-between gap-4 py-4 first:pt-1 last:pb-1"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-ink-900">
                          {pref.title}
                        </p>
                        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                          {pref.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={pref.title}
                        onClick={() => togglePreference(pref.id)}
                        className={cn(
                          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                          checked
                            ? "border-cobalt-600 bg-cobalt-600"
                            : "border-[var(--border-default)] bg-surface-muted"
                        )}
                      >
                        <span
                          className={cn(
                            "inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform",
                            checked ? "translate-x-5" : "translate-x-1"
                          )}
                        />
                      </button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </ScrollReveal>
        </div>
      </div>
    </PageContainer>
  );
}
