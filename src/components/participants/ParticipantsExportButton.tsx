"use client";

import { useState } from "react";
import { AlertCircle, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildParticipantsExportHref } from "@/lib/participants/filters";
import type { ParsedParticipantQueryParams } from "@/types/participants";

interface ParticipantsExportButtonProps {
  scope: "organization" | "event";
  lockedEventId?: string;
  filters: Omit<ParsedParticipantQueryParams, "hadInvalidPage" | "page">;
  filteredTotalCount: number;
}

export function ParticipantsExportButton({
  scope,
  lockedEventId,
  filters,
  filteredTotalCount,
}: ParticipantsExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async () => {
    if (isExporting || filteredTotalCount === 0) return;
    setIsExporting(true);
    setExportError(null);

    try {
      const exportUrl = buildParticipantsExportHref(filters, {
        lockedEventId: scope === "event" ? lockedEventId : undefined,
      });

      const response = await fetch(exportUrl, {
        method: "GET",
        credentials: "same-origin",
      });

      if (!response.ok) {
        let message = "Unable to export participants CSV right now.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) message = payload.error;
        } catch {
          // fallback message
        }
        setExportError(message);
        setIsExporting(false);
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filenameMatch = /filename="([^"]+)"/i.exec(disposition);
      const filename = filenameMatch?.[1] || "niprix-participants.csv";

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);

      setIsExporting(false);
    } catch {
      setExportError(
        "A network error prevented downloading the CSV export. Please retry."
      );
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isExporting || filteredTotalCount === 0}
        onClick={() => void handleExport()}
        title={
          filteredTotalCount === 0
            ? "No matching participants to export"
            : `Export ${filteredTotalCount.toLocaleString()} matching participant(s) to CSV`
        }
      >
        {isExporting ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Exporting CSV...
          </>
        ) : (
          <>
            <Download className="h-3.5 w-3.5" />
            Export CSV ({filteredTotalCount.toLocaleString()})
          </>
        )}
      </Button>

      {exportError && (
        <p
          role="alert"
          className="inline-flex max-w-sm items-start gap-1.5 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-2.5 py-1.5 text-left text-[11px] text-[var(--status-error-text)]"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{exportError}</span>
        </p>
      )}
    </div>
  );
}
