import type { RegistrationFieldType } from "@/types/registration-form";
import { isUploadedFileAnswer } from "@/lib/registration-form/validation";
import { formatFileSize } from "@/lib/supabase/storage";
import type { RegistrationStatus } from "@/types/dashboard";

export interface ExportAnswerSnapshot {
  fieldKey: string;
  fieldLabel: string;
  fieldType: RegistrationFieldType;
  answer: unknown;
}

export interface ExportParticipantRow {
  registrationCode: string;
  participantName: string;
  email: string;
  phone: string | null;
  eventName: string;
  ticketCategoryName: string;
  status: RegistrationStatus;
  registeredAtIso: string;
  registeredAtFormatted: string;
  answers: ExportAnswerSnapshot[];
}

export interface DynamicCsvColumn {
  fieldKey: string;
  fieldLabel: string;
  header: string;
}

const FORMULA_INJECTION_LEADING_PATTERN = /^[\t\r ]*[=+\-@]|^[\t\r]/;

/**
 * Neutralizes spreadsheet CSV formula injection (DDE / Excel / Sheets) by
 * prefixing an apostrophe before values starting with `=`, `+`, `-`, `@`,
 * tab, or carriage return.
 */
export function sanitizeCsvFormulaCell(rawValue: string): string {
  if (!rawValue) return "";
  if (FORMULA_INJECTION_LEADING_PATTERN.test(rawValue)) {
    return `'${rawValue}`;
  }
  return rawValue;
}

/**
 * Formats and escapes a single cell for safe UTF-8 RFC-4180 CSV output.
 */
export function escapeCsvCell(rawValue: string | null | undefined): string {
  const base = rawValue === null || rawValue === undefined ? "" : String(rawValue);
  const safeFormula = sanitizeCsvFormulaCell(base);
  const normalizedLineBreaks = safeFormula.replace(/\r\n/g, "\n");
  const mustQuote = /[",\n\r]/.test(normalizedLineBreaks);
  if (!mustQuote) {
    return normalizedLineBreaks;
  }
  return `"${normalizedLineBreaks.replace(/"/g, '""')}"`;
}

/**
 * Serializes stored `registration_answers.answer` JSONB values cleanly for both
 * Participant Details UI and CSV export.
 */
export function formatRegistrationAnswerValue(
  answer: unknown,
  fieldType?: RegistrationFieldType
): string {
  void fieldType;
  if (answer === null || answer === undefined) {
    return "";
  }
  if (Array.isArray(answer)) {
    return answer
      .map((item) => (item === null || item === undefined ? "" : String(item).trim()))
      .filter((item) => item.length > 0)
      .join("; ");
  }
  if (typeof answer === "boolean") {
    return answer ? "Yes" : "No";
  }
  if (isUploadedFileAnswer(answer)) {
    const ext =
      answer.mimeType.split("/")[1]?.toUpperCase() || answer.mimeType;
    return `${answer.fileName} (${ext}, ${formatFileSize(answer.sizeBytes)})`;
  }
  if (typeof answer === "object") {
    try {
      return JSON.stringify(answer);
    } catch {
      return "";
    }
  }
  return String(answer).trim();
}

/**
 * Collects unique dynamic columns using saved `field_label` snapshots across
 * exported registrations, appending `(field_key)` only if two distinct field_keys
 * share an identical label so historical answers remain unambiguous.
 */
export function collectDynamicCsvAnswerColumns(
  rows: ExportParticipantRow[]
): DynamicCsvColumn[] {
  const byKey = new Map<string, { fieldKey: string; fieldLabel: string }>();

  for (const row of rows) {
    for (const ans of row.answers) {
      if (!byKey.has(ans.fieldKey)) {
        byKey.set(ans.fieldKey, {
          fieldKey: ans.fieldKey,
          fieldLabel: ans.fieldLabel || ans.fieldKey,
        });
      }
    }
  }

  const labelCounts = new Map<string, number>();
  for (const entry of byKey.values()) {
    const norm = entry.fieldLabel.trim().toLowerCase();
    labelCounts.set(norm, (labelCounts.get(norm) ?? 0) + 1);
  }

  return Array.from(byKey.values()).map((entry) => {
    const norm = entry.fieldLabel.trim().toLowerCase();
    const hasCollision = (labelCounts.get(norm) ?? 0) > 1;
    return {
      fieldKey: entry.fieldKey,
      fieldLabel: entry.fieldLabel,
      header: hasCollision
        ? `${entry.fieldLabel} (${entry.fieldKey})`
        : entry.fieldLabel,
    };
  });
}

export function serializeParticipantsToCsv(
  rows: ExportParticipantRow[],
  timezoneLabel: string
): string {
  const dynamicColumns = collectDynamicCsvAnswerColumns(rows);

  const staticHeaders = [
    "Registration ID",
    "Participant Name",
    "Email",
    "Phone",
    "Event Name",
    "Ticket Category",
    "Status",
    `Registered At (${timezoneLabel})`,
  ];

  const headerLine = [
    ...staticHeaders,
    ...dynamicColumns.map((col) => col.header),
  ]
    .map((h) => escapeCsvCell(h))
    .join(",");

  const dataLines = rows.map((row) => {
    const answerMap = new Map<string, ExportAnswerSnapshot>();
    for (const ans of row.answers) {
      answerMap.set(ans.fieldKey, ans);
    }

    const staticValues = [
      row.registrationCode,
      row.participantName,
      row.email,
      row.phone ?? "",
      row.eventName,
      row.ticketCategoryName,
      row.status,
      row.registeredAtFormatted,
    ];

    const dynamicValues = dynamicColumns.map((col) => {
      const match = answerMap.get(col.fieldKey);
      return match
        ? formatRegistrationAnswerValue(match.answer, match.fieldType)
        : "";
    });

    return [...staticValues, ...dynamicValues]
      .map((cell) => escapeCsvCell(cell))
      .join(",");
  });

  return [headerLine, ...dataLines].join("\r\n");
}
