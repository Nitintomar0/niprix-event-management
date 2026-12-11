import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const projectRoot = process.cwd();
const moduleCache = new Map();

function loadTsModule(filePath) {
  const resolved = path.resolve(filePath);
  if (moduleCache.has(resolved)) {
    return moduleCache.get(resolved).exports;
  }

  const source = fs.readFileSync(resolved, "utf8");
  const transpiled = ts.transpileModule(source, {
    fileName: resolved,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  moduleCache.set(resolved, mod);

  const localRequire = (specifier) => {
    if (specifier.startsWith("@/")) {
      const target = path.join(projectRoot, "src", specifier.slice(2));
      if (fs.existsSync(`${target}.ts`)) return loadTsModule(`${target}.ts`);
      if (fs.existsSync(`${target}.tsx`)) return loadTsModule(`${target}.tsx`);
    }
    if (specifier.startsWith(".")) {
      const target = path.resolve(path.dirname(resolved), specifier);
      if (fs.existsSync(`${target}.ts`)) return loadTsModule(`${target}.ts`);
    }
    return require(specifier);
  };

  const wrapper = new vm.Script(
    `(function(exports, require, module, __filename, __dirname) { ${transpiled.outputText}\n})`,
    { filename: resolved }
  );
  const fn = wrapper.runInThisContext();
  fn(mod.exports, localRequire, mod, resolved, path.dirname(resolved));
  return mod.exports;
}

const {
  PARTICIPANTS_PAGE_SIZE,
  MAX_CSV_EXPORT_ROWS,
  CSV_EXPORT_BATCH_SIZE,
  isValidCalendarDateString,
  addDaysToCalendarDate,
  buildParticipantSearchOrFilter,
  computeParticipantDateBoundsUtc,
} = loadTsModule("src/lib/participants/validation.ts");

const {
  parseParticipantsSearchParams,
  buildParticipantsQueryString,
  buildParticipantsHref,
  buildParticipantsExportHref,
} = loadTsModule("src/lib/participants/filters.ts");

const {
  sanitizeCsvFormulaCell,
  escapeCsvCell,
  formatRegistrationAnswerValue,
  collectDynamicCsvAnswerColumns,
  serializeParticipantsToCsv,
} = loadTsModule("src/lib/participants/export.ts");

const {
  getEventCapacitySnapshot,
  getTicketCategoryAvailability,
} = loadTsModule("src/lib/tickets/capacity.ts");

let passed = 0;

function runTest(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

runTest("1. Constants match server pagination and chunked CSV limits", () => {
  assert.equal(PARTICIPANTS_PAGE_SIZE, 25);
  assert.equal(MAX_CSV_EXPORT_ROWS, 5000);
  assert.equal(CSV_EXPORT_BATCH_SIZE, 500);
});

runTest("2. Calendar date validation rejects invalid dates cleanly", () => {
  assert.equal(isValidCalendarDateString("2026-12-09"), true);
  assert.equal(isValidCalendarDateString("2024-02-29"), true);
  assert.equal(isValidCalendarDateString("2026-02-29"), false);
  assert.equal(isValidCalendarDateString("2026-13-01"), false);
  assert.equal(isValidCalendarDateString("12-09-2026"), false);
  assert.equal(addDaysToCalendarDate("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysToCalendarDate("bad-date", 1), null);
});

runTest("3. Query parser validates UUIDs, statuses, sorts, and pages", () => {
  const validEventId = "11111111-1111-4111-8111-111111111111";
  const validTicketId = "22222222-2222-4222-8222-222222222222";
  const parsed = parseParticipantsSearchParams({
    page: "3",
    search: "  alice  ",
    eventId: validEventId,
    ticketId: validTicketId,
    status: "confirmed",
    sort: "code_asc",
    startDate: "2026-12-01",
    endDate: "2026-12-10",
  });
  assert.equal(parsed.page, 3);
  assert.equal(parsed.hadInvalidPage, false);
  assert.equal(parsed.search, "alice");
  assert.equal(parsed.eventId, validEventId);
  assert.equal(parsed.ticketCategoryId, validTicketId);
  assert.equal(parsed.status, "confirmed");
  assert.equal(parsed.sort, "code_asc");
  assert.equal(parsed.startDate, "2026-12-01");
  assert.equal(parsed.endDate, "2026-12-10");

  const invalid = parseParticipantsSearchParams({
    page: "0",
    eventId: "not-a-uuid",
    ticketId: "drop table",
    status: "bogus",
    sort: "hacked",
    startDate: "2026-02-31",
    endDate: "2026-12-05",
  });
  assert.equal(invalid.page, 1);
  assert.equal(invalid.hadInvalidPage, true);
  assert.equal(invalid.eventId, "all");
  assert.equal(invalid.ticketCategoryId, "all");
  assert.equal(invalid.status, "all");
  assert.equal(invalid.sort, "newest");
  assert.equal(invalid.startDate, "");
  assert.equal(invalid.endDate, "2026-12-05");
});

runTest("4. Inverted date ranges swap cleanly and lockedEventId overrides param", () => {
  const lockedId = "33333333-3333-4333-8333-333333333333";
  const foreignId = "44444444-4444-4444-8444-444444444444";
  const parsed = parseParticipantsSearchParams(
    {
      eventId: foreignId,
      startDate: "2026-12-20",
      endDate: "2026-12-05",
    },
    { lockedEventId: lockedId }
  );
  assert.equal(parsed.eventId, lockedId);
  assert.equal(parsed.startDate, "2026-12-05");
  assert.equal(parsed.endDate, "2026-12-20");

  const href = buildParticipantsHref(
    `/dashboard/events/${lockedId}/participants`,
    { eventId: foreignId, status: "waitlisted", page: 2 },
    { lockedEventId: lockedId }
  );
  assert.equal(
    href,
    `/dashboard/events/${lockedId}/participants?status=waitlisted&page=2`
  );

  const exportHref = buildParticipantsExportHref(
    { eventId: lockedId, status: "confirmed" },
    { lockedEventId: lockedId }
  );
  assert.equal(
    exportHref,
    `/api/dashboard/participants/export?eventId=${lockedId}&status=confirmed&scope=event`
  );
});

runTest("5. Timezone calendar bounds convert wall-clock dates to UTC accurately", () => {
  const istBounds = computeParticipantDateBoundsUtc({
    startDate: "2026-12-10",
    endDate: "2026-12-10",
    timeZone: "Asia/Kolkata",
  });
  // IST is UTC+05:30, so 2026-12-10 00:00 IST == 2026-12-09T18:30:00.000Z
  assert.equal(istBounds.startUtcIso, "2026-12-09T18:30:00.000Z");
  assert.equal(istBounds.endExclusiveUtcIso, "2026-12-10T18:30:00.000Z");

  const utcBounds = computeParticipantDateBoundsUtc({
    startDate: "2026-12-10",
    endDate: "2026-12-11",
    timeZone: "UTC",
  });
  assert.equal(utcBounds.startUtcIso, "2026-12-10T00:00:00.000Z");
  assert.equal(utcBounds.endExclusiveUtcIso, "2026-12-12T00:00:00.000Z");
});

runTest("6. PostgREST search escaping neutralizes commas, quotes, wildcards, and control chars", () => {
  assert.equal(buildParticipantSearchOrFilter("   "), null);
  const filter = buildParticipantSearchOrFilter('A%B_C* "foo",bar\n');
  assert.ok(filter);
  assert.ok(filter.includes('participant_name.ilike."%A\\%B\\_C \\"foo\\",bar%"'));
  assert.ok(filter.includes("registration_code.ilike."));
  assert.equal(
    buildParticipantSearchOrFilter("***"),
    "id.eq.00000000-0000-0000-0000-000000000000"
  );
});

runTest("7. CSV formula injection sanitization prefixes '= + - @ \\t \\r' safely", () => {
  assert.equal(sanitizeCsvFormulaCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvFormulaCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(sanitizeCsvFormulaCell("-2+3"), "'-2+3");
  assert.equal(sanitizeCsvFormulaCell("@SUM(1+1)"), "'@SUM(1+1)");
  assert.equal(sanitizeCsvFormulaCell("  =HYPERLINK()"), "'  =HYPERLINK()");
  assert.equal(sanitizeCsvFormulaCell("\t=cmd"), "'\t=cmd");
  assert.equal(sanitizeCsvFormulaCell("\r=cmd"), "'\r=cmd");
  assert.equal(sanitizeCsvFormulaCell("Priya Sharma"), "Priya Sharma");
});

runTest("8. RFC-4180 CSV escaping handles quotes, commas, and multi-line strings", () => {
  assert.equal(escapeCsvCell('He said, "Hello"'), '"He said, ""Hello"""');
  assert.equal(escapeCsvCell("Line 1\r\nLine 2"), '"Line 1\nLine 2"');
  assert.equal(escapeCsvCell(null), "");
});

runTest("9. Answer formatting supports strings, booleans, checkbox arrays, and objects", () => {
  assert.equal(formatRegistrationAnswerValue(["AI Track", "Workshops"]), "AI Track; Workshops");
  assert.equal(formatRegistrationAnswerValue(true), "Yes");
  assert.equal(formatRegistrationAnswerValue(false), "No");
  assert.equal(formatRegistrationAnswerValue(null), "");
  assert.equal(formatRegistrationAnswerValue({ badge: "VIP" }), '{"badge":"VIP"}');
});

runTest("10. Dynamic CSV columns preserve historical labels and disambiguate duplicate labels", () => {
  const rows = [
    {
      registrationCode: "NPX-1001",
      participantName: "Aarav Mehta",
      email: "aarav@example.com",
      phone: "+91 9876543210",
      eventName: "Summit 2026",
      ticketCategoryName: "VIP Pass",
      status: "confirmed",
      registeredAtIso: "2026-12-09T10:00:00Z",
      registeredAtFormatted: "Dec 9, 2026",
      answers: [
        {
          fieldKey: "company_name",
          fieldLabel: "Organization",
          fieldType: "short_text",
          answer: "Addon Labs",
        },
        {
          fieldKey: "tracks",
          fieldLabel: "Preferred Tracks",
          fieldType: "checkbox",
          answer: ["Engineering", "Design"],
        },
      ],
    },
    {
      registrationCode: "NPX-1002",
      participantName: "=Evelyn",
      email: "evelyn@example.com",
      phone: null,
      eventName: "Summit 2026",
      ticketCategoryName: "General Pass",
      status: "cancelled",
      registeredAtIso: "2026-12-09T11:00:00Z",
      registeredAtFormatted: "Dec 9, 2026",
      answers: [
        {
          fieldKey: "legacy_org",
          fieldLabel: "Organization",
          fieldType: "short_text",
          answer: "=malicious()",
        },
      ],
    },
  ];

  const cols = collectDynamicCsvAnswerColumns(rows);
  assert.equal(cols.length, 3);
  assert.equal(cols[0].header, "Organization (company_name)");
  assert.equal(cols[1].header, "Preferred Tracks");
  assert.equal(cols[2].header, "Organization (legacy_org)");

  const csv = serializeParticipantsToCsv(rows, "UTC");
  assert.ok(
    csv.startsWith(
      "Registration ID,Participant Name,Email,Phone,Event Name,Ticket Category,Status,Registered At (UTC)"
    )
  );
  assert.ok(csv.includes("Organization (company_name)"));
  assert.ok(csv.includes("Organization (legacy_org)"));
  assert.ok(csv.includes("'=Evelyn"));
  assert.ok(csv.includes("'=malicious()"));
  assert.ok(csv.includes("Engineering; Design"));
});

runTest("11. Query builder preserves empty defaults cleanly in query strings", () => {
  const qs = buildParticipantsQueryString({
    page: 1,
    search: "",
    eventId: "all",
    ticketCategoryId: "all",
    status: "all",
    startDate: "",
    endDate: "",
    sort: "newest",
  });
  assert.equal(qs, "");
});

runTest("12. Capacity consistency matches Part 9/11 rules (cancelled excluded)", () => {
  const categories = [
    {
      id: "t1",
      eventId: "e1",
      name: "VIP",
      description: "",
      quantity: 10,
      sortOrder: 0,
      isActive: true,
      registrationStartAt: null,
      registrationEndAt: null,
      activeRegistrations: 4,
      totalRegistrations: 6,
    },
    {
      id: "t2",
      eventId: "e1",
      name: "General",
      description: "",
      quantity: 20,
      sortOrder: 1,
      isActive: true,
      registrationStartAt: null,
      registrationEndAt: null,
      activeRegistrations: 10,
      totalRegistrations: 11,
    },
  ];

  const now = new Date("2026-12-01T12:00:00Z");
  const snapshot = getEventCapacitySnapshot(
    {
      id: "e1",
      status: "published",
      registrationOpen: true,
      timezone: "UTC",
      registrationStartAt: null,
      registrationEndAt: null,
      maxCapacity: 30,
      nonCancelledRegistrations: 14,
    },
    categories,
    now
  );
  assert.equal(snapshot.remainingCapacity, 16);
  assert.equal(snapshot.totalAllocatedActive, 30);

  const catAvail = getTicketCategoryAvailability(categories[0], snapshot, {
    now,
  });
  assert.equal(catAvail.remainingSeats, 6);
});

runTest("13. Security scan: no service_role or confirmation_token exposure in Part 12 files", () => {
  const filesToScan = [
    "src/types/participants.ts",
    "src/lib/participants/validation.ts",
    "src/lib/participants/filters.ts",
    "src/lib/participants/export.ts",
    "src/lib/participants/queries.ts",
    "src/app/dashboard/participants/page.tsx",
    "src/app/dashboard/events/[eventId]/participants/page.tsx",
    "src/app/dashboard/events/[eventId]/participants/actions.ts",
    "src/app/api/dashboard/participants/export/route.ts",
    "src/components/participants/ParticipantsWorkspace.tsx",
    "src/components/participants/ParticipantsTable.tsx",
    "src/components/participants/ParticipantDetailDialog.tsx",
    "src/components/participants/EventManagementQuickActions.tsx",
  ];

  for (const relPath of filesToScan) {
    const rawContent = fs.readFileSync(path.join(projectRoot, relPath), "utf8");
    const codeOnly = rawContent
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    assert.equal(
      rawContent.includes("service_role"),
      false,
      `${relPath} must never reference service_role`
    );
    assert.equal(
      codeOnly.includes("confirmation_token"),
      false,
      `${relPath} must never select or return confirmation_token`
    );
    assert.equal(
      codeOnly.includes("idempotency_key"),
      false,
      `${relPath} must never select or return idempotency_key`
    );
  }
});

runTest("14. Security scan: Part 12 pages enforce instant=false, connection(), and auth redirects", () => {
  for (const pagePath of [
    "src/app/dashboard/participants/page.tsx",
    "src/app/dashboard/events/[eventId]/participants/page.tsx",
  ]) {
    const src = fs.readFileSync(path.join(projectRoot, pagePath), "utf8");
    assert.ok(src.includes("export const instant = false;"), `${pagePath} needs instant=false`);
    assert.ok(src.includes("await connection();"), `${pagePath} needs await connection()`);
    assert.ok(src.includes('redirect("/login")'), `${pagePath} needs /login redirect`);
    assert.ok(src.includes("<Suspense"), `${pagePath} needs Suspense boundary`);
  }
});

runTest("15. Event delete action strictly blocks events with historical registrations", () => {
  const actionsSrc = fs.readFileSync(
    path.join(projectRoot, "src/components/participants/EventManagementQuickActions.tsx"),
    "utf8"
  );
  assert.ok(
    actionsSrc.includes('event.status === "draft" && event.totalRegistrations === 0'),
    "Delete Draft must be strictly guarded on draft status + zero historical registrations"
  );
});

runTest("16. Export route enforces auth/org errors cleanly and never silently truncates beyond MAX_CSV_EXPORT_ROWS", () => {
  const routeSrc = fs.readFileSync(
    path.join(projectRoot, "src/app/api/dashboard/participants/export/route.ts"),
    "utf8"
  );
  assert.ok(routeSrc.includes("401"));
  assert.ok(routeSrc.includes("403"));
  assert.ok(routeSrc.includes("422"));
  assert.ok(routeSrc.includes("text/csv; charset=utf-8"));
  assert.ok(routeSrc.includes("X-Content-Type-Options"));
  assert.ok(routeSrc.includes("\\uFEFF"));

  const queriesSrc = fs.readFileSync(
    path.join(projectRoot, "src/lib/participants/queries.ts"),
    "utf8"
  );
  assert.ok(queriesSrc.includes("MAX_CSV_EXPORT_ROWS"));
  assert.ok(queriesSrc.includes("export_limit_exceeded"));
});

console.log(`\nAll ${passed} Part 12 participant tests passed.`);
