"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Globe,
  Mail,
  MapPin,
  Printer,
  QrCode,
  Ticket,
} from "lucide-react";
import {
  buildConfirmationQrPayload,
  generateQrCodeDataUrl,
} from "@/lib/registration/qr";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { SanitizedRegistrationConfirmation } from "@/lib/registration/confirmation";

interface ConfirmationPassCardProps {
  confirmation: SanitizedRegistrationConfirmation;
  confirmationPath?: string;
}

export function ConfirmationPassCard({
  confirmation,
  confirmationPath,
}: ConfirmationPassCardProps) {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [downloadingPass, setDownloadingPass] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(confirmation.registrationCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors gracefully
    }
  };

  useEffect(() => {
    let active = true;
    const origin =
      typeof window !== "undefined" ? window.location.origin : null;
    const payload = buildConfirmationQrPayload({
      origin,
      eventSlug: confirmation.eventSlug,
      confirmationPath,
      registrationCode: confirmation.registrationCode,
    });

    void generateQrCodeDataUrl(payload)
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [
    confirmation.eventSlug,
    confirmation.registrationCode,
    confirmationPath,
  ]);

  const registeredDateLabel = (() => {
    const d = new Date(confirmation.createdAt);
    if (Number.isNaN(d.getTime())) return confirmation.createdAt;
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone: confirmation.timezone,
        dateStyle: "medium",
        timeStyle: "short",
      }).format(d);
    } catch {
      return d.toUTCString();
    }
  })();

  const handleDownloadTicketPng = async () => {
    if (!qrDataUrl || downloadingPass) return;
    setDownloadingPass(true);

    try {
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = 540;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setDownloadingPass(false);
        return;
      }

      // Outer ivory pass canvas
      ctx.fillStyle = "#FAF8F4";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Navy header band
      const headerGrad = ctx.createLinearGradient(0, 0, canvas.width, 160);
      headerGrad.addColorStop(0, "#10192A");
      headerGrad.addColorStop(0.6, "#172338");
      headerGrad.addColorStop(1, "#273B66");
      ctx.fillStyle = headerGrad;
      ctx.fillRect(0, 0, canvas.width, 168);

      // Coral & cobalt accent stripe
      ctx.fillStyle = "#465BC5";
      ctx.fillRect(0, 168, canvas.width, 6);

      ctx.fillStyle = "#CFD7F2";
      ctx.font = "600 16px system-ui, -apple-system, sans-serif";
      ctx.fillText("NIPRIX EVENT MANAGEMENT  ·  OFFICIAL PASS", 48, 52);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 32px system-ui, -apple-system, sans-serif";
      ctx.fillText(confirmation.eventName.slice(0, 42), 48, 102);

      ctx.fillStyle = "#E6EAF7";
      ctx.font = "500 18px system-ui, -apple-system, sans-serif";
      ctx.fillText(`Hosted by ${confirmation.organizationName}`, 48, 138);

      // Pass metadata block
      ctx.fillStyle = "#667085";
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("REGISTRATION ID", 48, 224);

      ctx.fillStyle = "#10192A";
      ctx.font = "700 30px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(confirmation.registrationCode, 48, 262);

      ctx.fillStyle = "#667085";
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("PASS TIER", 48, 318);
      ctx.fillStyle = "#10192A";
      ctx.font = "600 20px system-ui, -apple-system, sans-serif";
      ctx.fillText(`${confirmation.ticketCategoryName} (Free)`, 48, 346);

      ctx.fillStyle = "#667085";
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("DATE & TIME", 48, 396);
      ctx.fillStyle = "#10192A";
      ctx.font = "600 18px system-ui, -apple-system, sans-serif";
      ctx.fillText(`${confirmation.dateLabel} · ${confirmation.timeLabel}`, 48, 424);

      ctx.fillStyle = "#667085";
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("LOCATION", 48, 468);
      ctx.fillStyle = "#10192A";
      ctx.font = "600 18px system-ui, -apple-system, sans-serif";
      const venueText =
        confirmation.eventMode === "online"
          ? "Online Event"
          : confirmation.venueName || "Venue Confirmed";
      ctx.fillText(venueText.slice(0, 46), 48, 496);

      // Right QR white card
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#E4E1DA";
      ctx.lineWidth = 2;
      ctx.fillRect(632, 206, 280, 298);
      ctx.strokeRect(632, 206, 280, 298);

      const qrImg = new Image();
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => reject(new Error("QR image failed"));
        qrImg.src = qrDataUrl;
      });
      ctx.drawImage(qrImg, 662, 224, 220, 220);

      ctx.fillStyle = "#475467";
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SCAN TO VERIFY PASS", 772, 474);
      ctx.textAlign = "left";

      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `niprix-pass-${confirmation.registrationCode}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloadingPass(false);
    }
  };

  return (
    <Card className="overflow-hidden border-[var(--border-default)] bg-surface shadow-[var(--shadow-lg)]">
      {/* Navy Success Header */}
      <div
        className="px-6 py-7 text-white sm:px-8"
        style={{ backgroundImage: "var(--gradient-navy-panel)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-100">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Registration{" "}
            <span className="capitalize">
              {confirmation.registrationStatus.replace("_", " ")}
            </span>
          </span>

          <span className="text-xs font-medium text-ivory/80">
            {confirmation.organizationName}
          </span>
        </div>

        <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {confirmation.eventName}
        </h1>
        <p className="mt-1.5 text-sm text-ivory/85">
          Your free attendee pass is reserved and verified.
        </p>
      </div>

      {/* Body */}
      <div className="space-y-6 p-6 sm:p-8">
        {/* Highlighted Registration Code + Verifiable QR Pass */}
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-ivory-soft/80 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
          <div className="space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Unique Registration ID
              </p>
              <p className="mt-1 font-mono text-xl font-bold tracking-tight text-ink-900 sm:text-2xl">
                {confirmation.registrationCode}
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyCode()}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--status-success-text)]" />
                  Copied ID
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy ID
                </>
              )}
            </Button>
          </div>

          <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white p-3 shadow-[var(--shadow-xs)]">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR verification code for pass ${confirmation.registrationCode}`}
                className="h-32 w-32 object-contain"
              />
            ) : (
              <div className="flex h-32 w-32 flex-col items-center justify-center gap-1.5 text-[var(--text-muted)]">
                <QrCode className="h-8 w-8 animate-pulse" />
                <span className="text-[10px] font-medium">Generating QR...</span>
              </div>
            )}
            <span className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
              Scan Verification Pass
            </span>
          </div>
        </div>

        {/* Event & Ticket Metadata */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Ticket className="h-3.5 w-3.5 text-cobalt-600" />
              Selected Pass Tier
            </span>
            <p className="text-sm font-semibold text-ink-900">
              {confirmation.ticketCategoryName}{" "}
              <span className="font-normal text-[var(--text-secondary)]">
                (Free)
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5 text-cobalt-600" />
              Registered On
            </span>
            <p className="text-sm font-semibold text-ink-900">
              {registeredDateLabel}{" "}
              <span className="text-xs font-normal text-[var(--text-muted)]">
                ({confirmation.timezone})
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Calendar className="h-3.5 w-3.5 text-cobalt-600" />
              Event Date &amp; Time
            </span>
            <p className="text-sm font-semibold text-ink-900">
              {confirmation.dateLabel} · {confirmation.timeLabel}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              {confirmation.eventMode === "online" ? (
                <Globe className="h-3.5 w-3.5 text-cobalt-600" />
              ) : (
                <MapPin className="h-3.5 w-3.5 text-cobalt-600" />
              )}
              Format / Venue
            </span>
            <p className="text-sm font-semibold text-ink-900">
              {confirmation.eventMode === "online"
                ? "Online Event"
                : confirmation.venueName || "Venue Confirmed"}
            </p>
          </div>
        </div>

        {/* Truthful Email Delivery Status */}
        {confirmation.emailStatus === "sent" ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--status-success-text)]"
          >
            <Mail className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              A confirmation email with your registration details has been sent.
              For your privacy, personal details are omitted from this public
              pass link.
            </span>
          </div>
        ) : confirmation.emailStatus === "failed" ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--status-warning-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Your seat is confirmed and saved, though the automated
              confirmation email could not be delivered right now. Keep your{" "}
              <strong className="font-mono">
                {confirmation.registrationCode}
              </strong>{" "}
              ID for event check-in.
            </span>
          </div>
        ) : (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-[var(--text-secondary)]"
          >
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-700" />
            <span>
              {confirmation.emailStatus === "not_configured"
                ? "Your registration is saved in our database (email delivery is not configured in this environment). Save your Registration ID above for check-in."
                : "Your registration is confirmed! Email confirmation dispatch is pending."}
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <Button variant="outline" size="md" asChild>
            <Link
              href={`/event/${confirmation.eventSlug}`}
              rel="noreferrer"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Event Page
            </Link>
          </Button>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={!qrDataUrl || downloadingPass}
              onClick={() => void handleDownloadTicketPng()}
            >
              <Download className="h-4 w-4" />
              {downloadingPass ? "Preparing Pass..." : "Download QR Pass (PNG)"}
            </Button>

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Print Pass
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
