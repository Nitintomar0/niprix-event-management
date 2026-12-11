import { NextResponse, type NextRequest } from "next/server";
import { parseParticipantsSearchParams } from "@/lib/participants/filters";
import { queryParticipantsForCsvExport } from "@/lib/participants/queries";
import { serializeParticipantsToCsv } from "@/lib/participants/export";
import { UUID_REGEX } from "@/lib/participants/validation";

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const rawParams: Record<string, string | undefined> = {};
  url.searchParams.forEach((value, key) => {
    rawParams[key] = value;
  });

  const requestedScope = rawParams.scope === "event" ? "event" : "organization";
  const eventIdParam = rawParams.eventId?.trim();

  if (requestedScope === "event" && (!eventIdParam || !UUID_REGEX.test(eventIdParam))) {
    return NextResponse.json(
      { ok: false, error: "Invalid event identifier for export." },
      { status: 400 }
    );
  }

  const parsed = parseParticipantsSearchParams(rawParams, {
    lockedEventId: requestedScope === "event" ? eventIdParam : undefined,
  });

  const result = await queryParticipantsForCsvExport({
    scope: requestedScope,
    eventId: requestedScope === "event" ? eventIdParam : undefined,
    params: parsed,
  });

  if (!result.ok) {
    const status =
      result.kind === "unauthenticated"
        ? 401
        : result.kind === "restricted" || result.kind === "missing_organization"
          ? 403
          : result.kind === "not_found"
            ? 404
            : result.kind === "export_limit_exceeded"
              ? 422
              : 500;

    return NextResponse.json(
      {
        ok: false,
        code: result.kind,
        error: result.error,
        totalCount: result.totalCount,
        maxRows: result.maxRows,
      },
      { status }
    );
  }

  const csvBody = `\uFEFF${serializeParticipantsToCsv(
    result.rows,
    result.timezoneLabel
  )}`;
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeFilename = `${result.filenameSlug}-participants-${dateStamp}.csv`;

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename}"`,
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
