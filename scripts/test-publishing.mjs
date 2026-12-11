import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
  normalizeEventSlug,
  validateEventSlug,
  buildPublicEventPath,
  buildPublicEventUrl,
  RESERVED_EVENT_SLUGS,
} = loadTsModule("src/lib/publishing/slug.ts");

const { evaluateEventPublishReadiness } = loadTsModule(
  "src/lib/publishing/readiness.ts"
);

const { derivePublicRegistrationGate } = loadTsModule(
  "src/lib/public-events/queries.ts"
);

const { PAGE_BUILDER_TEMPLATE_KEY } = loadTsModule("src/types/page-builder.ts");

let passed = 0;

function runTest(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log("Running NIPRIX Part 10 Publishing & Public Event unit checks...\n");

const ORG_ID = randomUUID();
const EVENT_ID = randomUUID();
const PAGE_ID = randomUUID();
const FORM_ID = randomUUID();

function createValidReadinessInput(overrides = {}) {
  const baseEvent = {
    id: EVENT_ID,
    organizationId: ORG_ID,
    name: "NIPRIX Tech Summit 2027",
    slug: "niprix-tech-summit-2027",
    description: "An editorial flagship summit on cloud and product craft.",
    category: "Summit",
    startAt: "2027-08-20T04:30:00.000Z",
    endAt: "2027-08-20T12:30:00.000Z",
    timezone: "Asia/Kolkata",
    eventMode: "offline",
    venueName: "Bharat Mandapam",
    venueAddress: "Pragati Maidan, New Delhi",
    organizerName: "NIPRIX Events",
    organizerEmail: "events@niprix.example",
    maxCapacity: 200,
    registrationStartAt: "2027-06-01T00:00:00.000Z",
    registrationEndAt: "2027-08-19T18:29:00.000Z",
    status: "draft",
    registrationOpen: false,
    bannerPath: `organizations/${ORG_ID}/events/${EVENT_ID}/banner.webp`,
    logoPath: null,
    nonCancelledRegistrations: 0,
  };

  const basePage = {
    id: PAGE_ID,
    templateKey: PAGE_BUILDER_TEMPLATE_KEY,
    heading: "NIPRIX Tech Summit 2027",
    description: "Join engineers and designers in New Delhi.",
    highlights: ["Keynotes", "Workshops"],
    theme: {
      primaryColor: "#172338",
      accentColor: "#465BC5",
      backgroundColor: "#FAF8F4",
      textColor: "#10192A",
      fontFamily: "manrope",
      heroHeading: "NIPRIX Tech Summit 2027",
      heroDescription: "Join engineers and designers in New Delhi.",
      bannerPath: `organizations/${ORG_ID}/events/${EVENT_ID}/banner.webp`,
    },
    rawSections: [
      {
        id: randomUUID(),
        section_type: "about",
        title: "About the Summit",
        sort_order: 0,
        is_visible: true,
        content: {
          heading: "About the Summit",
          description: "Full-day technical sessions.",
          imagePath: null,
          highlights: ["Keynote Stage"],
        },
      },
    ],
  };

  const baseForm = {
    id: FORM_ID,
    title: "Attendee Registration",
    description: "Complete your details below.",
    isActive: true,
    fields: [
      {
        id: randomUUID(),
        fieldKey: "full_name",
        label: "Full Name",
        fieldType: "short_text",
        isRequired: true,
        options: [],
        validationRules: {
          placeholder: "Your full name",
          helperText: "",
          defaultValue: "",
          minLength: 2,
          maxLength: 80,
          min: null,
          max: null,
        },
        sortOrder: 0,
        isEnabled: true,
      },
      {
        id: randomUUID(),
        fieldKey: "track",
        label: "Preferred Track",
        fieldType: "dropdown",
        isRequired: true,
        options: ["Architecture", "Design"],
        validationRules: {
          placeholder: "",
          helperText: "",
          defaultValue: "",
          minLength: null,
          maxLength: null,
          min: null,
          max: null,
        },
        sortOrder: 1,
        isEnabled: true,
      },
    ],
  };

  const baseCategories = [
    {
      id: randomUUID(),
      eventId: EVENT_ID,
      name: "General",
      description: "Standard free admission",
      quantity: 150,
      sortOrder: 0,
      isActive: true,
      registrationStartAt: null,
      registrationEndAt: null,
      activeRegistrations: 0,
      totalRegistrations: 0,
    },
  ];

  return {
    event: { ...baseEvent, ...(overrides.event ?? {}) },
    page: "page" in overrides ? overrides.page : basePage,
    form: "form" in overrides ? overrides.form : baseForm,
    categories: overrides.categories ?? baseCategories,
    now: overrides.now ?? new Date("2027-07-01T10:00:00.000Z"),
  };
}

runTest("1. Slug normalization & validation format lowercase hyphenated URLs and reject invalid shapes", () => {
  assert.equal(normalizeEventSlug("  NIPRIX   Summit @ 2027! "), "niprix-summit-2027");
  assert.equal(validateEventSlug("annual-conference-2027").ok, true);
  assert.equal(validateEventSlug("ab").ok, false);
  assert.equal(validateEventSlug("invalid_underscore").ok, false);
  assert.equal(validateEventSlug("double--hyphen").ok, false);
  assert.equal(validateEventSlug("-leading").ok, false);
});

runTest("2. Reserved platform keywords are blocked as event slugs", () => {
  for (const reserved of ["admin", "dashboard", "event", "login", "publish", "api"]) {
    assert.equal(RESERVED_EVENT_SLUGS.has(reserved), true);
    const res = validateEventSlug(reserved);
    assert.equal(res.ok, false);
  }
});

runTest("3. Readiness report passes cleanly when Event, Page, Form, and Tickets are complete", () => {
  const report = evaluateEventPublishReadiness(createValidReadinessInput());
  assert.equal(report.canPublish, true, JSON.stringify(report.items, null, 2));
  assert.equal(report.actionRequiredCount, 0);
});

runTest("4. Readiness strictly blocks cancelled events from being published", () => {
  const report = evaluateEventPublishReadiness(
    createValidReadinessInput({
      event: { status: "cancelled" },
    })
  );
  assert.equal(report.canPublish, false);
  assert.ok(report.items.some((i) => i.id === "event-lifecycle" && i.status === "action_required"));
});

runTest("5. Readiness rejects missing landing page, unsupported template, or foreign-org media paths", () => {
  const missingPage = evaluateEventPublishReadiness(
    createValidReadinessInput({ page: null })
  );
  assert.equal(missingPage.canPublish, false);

  const foreignMediaPage = createValidReadinessInput();
  foreignMediaPage.page.theme.bannerPath = `organizations/${randomUUID()}/events/${EVENT_ID}/banner.webp`;
  const foreignResult = evaluateEventPublishReadiness(foreignMediaPage);
  assert.equal(foreignResult.canPublish, false);
  assert.ok(
    foreignResult.items.some(
      (i) => i.group === "landing_page" && i.status === "action_required"
    )
  );
});

runTest("6. Readiness rejects missing form, inactive form, zero enabled fields, or choice fields missing options", () => {
  assert.equal(
    evaluateEventPublishReadiness(createValidReadinessInput({ form: null }))
      .canPublish,
    false
  );

  const inactiveForm = createValidReadinessInput();
  inactiveForm.form.isActive = false;
  assert.equal(evaluateEventPublishReadiness(inactiveForm).canPublish, false);

  const disabledFieldsForm = createValidReadinessInput();
  disabledFieldsForm.form.fields.forEach((f) => {
    f.isEnabled = false;
  });
  assert.equal(evaluateEventPublishReadiness(disabledFieldsForm).canPublish, false);

  const emptyOptionsForm = createValidReadinessInput();
  emptyOptionsForm.form.fields[1].options = [];
  assert.equal(evaluateEventPublishReadiness(emptyOptionsForm).canPublish, false);
});

runTest("7. Readiness rejects zero active ticket categories and over-allocated categories", () => {
  assert.equal(
    evaluateEventPublishReadiness(
      createValidReadinessInput({ categories: [] })
    ).canPublish,
    false
  );

  const overAllocated = createValidReadinessInput({
    categories: [
      {
        id: randomUUID(),
        eventId: EVENT_ID,
        name: "General",
        description: "",
        quantity: 250, // > maxCapacity 200
        sortOrder: 0,
        isActive: true,
        registrationStartAt: null,
        registrationEndAt: null,
        activeRegistrations: 0,
        totalRegistrations: 0,
      },
    ],
  });
  assert.equal(evaluateEventPublishReadiness(overAllocated).canPublish, false);
});

runTest("8. Advisory closed registration window flags needs_attention and blocks canOpenRegistration", () => {
  const report = evaluateEventPublishReadiness(
    createValidReadinessInput({
      event: {
        status: "published",
        registrationStartAt: "2027-01-01T00:00:00.000Z",
        registrationEndAt: "2027-02-01T00:00:00.000Z",
      },
      now: new Date("2027-07-01T00:00:00.000Z"),
    })
  );
  assert.equal(report.canPublish, true);
  assert.equal(report.canOpenRegistration, false);
  assert.ok(report.needsAttentionCount >= 1);
});

runTest("9. derivePublicRegistrationGate handles all public availability states accurately", () => {
  const sampleTicket = {
    categoryId: randomUUID(),
    name: "General",
    description: "",
    quantity: 50,
    activeRegistrations: 10,
    totalRegistrations: 10,
    remainingSeats: 40,
    isActive: true,
    isSoldOut: false,
    windowStatus: "open",
    effectiveStartAt: null,
    effectiveEndAt: null,
    status: "open",
    statusLabel: "Available",
  };

  assert.equal(
    derivePublicRegistrationGate({
      registrationOpen: false,
      windowStatus: "open",
      registrationStartAt: null,
      registrationEndAt: null,
      timezone: "Asia/Kolkata",
      eventRemainingCapacity: 40,
      ticketAvailability: [sampleTicket],
      hasUsableForm: true,
    }).status,
    "registration_closed"
  );

  assert.equal(
    derivePublicRegistrationGate({
      registrationOpen: true,
      windowStatus: "not_started",
      registrationStartAt: "2027-06-01T09:00:00.000Z",
      registrationEndAt: null,
      timezone: "Asia/Kolkata",
      eventRemainingCapacity: 40,
      ticketAvailability: [{ ...sampleTicket, status: "not_started" }],
      hasUsableForm: true,
    }).status,
    "not_started"
  );

  assert.equal(
    derivePublicRegistrationGate({
      registrationOpen: true,
      windowStatus: "open",
      registrationStartAt: null,
      registrationEndAt: null,
      timezone: "Asia/Kolkata",
      eventRemainingCapacity: 0,
      ticketAvailability: [{ ...sampleTicket, status: "sold_out", remainingSeats: 0, isSoldOut: true }],
      hasUsableForm: true,
    }).status,
    "sold_out"
  );

  const openGate = derivePublicRegistrationGate({
    registrationOpen: true,
    windowStatus: "open",
    registrationStartAt: null,
    registrationEndAt: null,
    timezone: "Asia/Kolkata",
    eventRemainingCapacity: 40,
    ticketAvailability: [sampleTicket],
    hasUsableForm: true,
  });
  assert.equal(openGate.status, "open");
  assert.equal(openGate.canSelectTickets, true);
});

runTest("10. URL helpers never invent a fake production domain when origin is null", () => {
  assert.equal(buildPublicEventPath("my-event"), "/event/my-event");
  assert.equal(buildPublicEventUrl("my-event", null), "/event/my-event");
  assert.equal(
    buildPublicEventUrl("my-event", "https://events.niprix.io/"),
    "https://events.niprix.io/event/my-event"
  );
});

runTest("11. Public client & additive SQL RPC enforce strict security isolation with zero PII exposure", () => {
  const publicClientSrc = fs.readFileSync(
    path.join(projectRoot, "src/lib/supabase/public.ts"),
    "utf8"
  );
  assert.equal(publicClientSrc.includes("SUPABASE_SERVICE_ROLE"), false);
  assert.equal(publicClientSrc.includes("getSupabaseEnv()"), true);

  const publicQueriesSrc = fs.readFileSync(
    path.join(projectRoot, "src/lib/public-events/queries.ts"),
    "utf8"
  );
  assert.equal(publicQueriesSrc.includes("createPublicClient()"), true);
  assert.equal(publicQueriesSrc.includes('.from("registrations")'), false);
  assert.equal(publicQueriesSrc.includes('.from("registration_answers")'), false);
  assert.equal(publicQueriesSrc.includes('.from("organizations")'), false);
  assert.equal(publicQueriesSrc.includes("participant_name"), false);
  assert.equal(publicQueriesSrc.includes("owner_user_id"), false);

  const rpcSql = fs.readFileSync(
    path.join(
      projectRoot,
      "supabase/migrations/20261210000500_public_event_availability_rpc.sql"
    ),
    "utf8"
  );
  assert.equal(rpcSql.includes("SECURITY DEFINER"), true);
  assert.equal(rpcSql.includes("SET search_path = ''"), true);
  assert.equal(rpcSql.includes("e.status = 'published'"), true);
  assert.equal(rpcSql.includes("o.status = 'active'"), true);
  assert.equal(rpcSql.includes("tc.is_active = true"), true);
  assert.equal(rpcSql.includes("status <> 'cancelled'"), true);
  assert.equal(rpcSql.includes("r_ev.participant_name"), false);
});

console.log(
  `\nPublishing & Public Event unit suite summary: ${passed} passed, 0 failed.`
);
