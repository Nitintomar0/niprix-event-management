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

const mediaLinks = loadTsModule("src/lib/events/media-links.ts");
const pageValidation = loadTsModule("src/lib/page-builder/validation.ts");
const readiness = loadTsModule("src/lib/publishing/readiness.ts");
const storage = loadTsModule("src/lib/supabase/storage.ts");
const formValidation = loadTsModule("src/lib/registration-form/validation.ts");
const regValidation = loadTsModule("src/lib/registration/validation.ts");
const participantExport = loadTsModule("src/lib/participants/export.ts");

function test(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test("1. Safe HTTP URL & Promo Video YouTube/Vimeo parser rejects unsafe schemes", () => {
  assert.equal(mediaLinks.isSafeHttpUrl("https://meet.google.com/abc-defg-hij"), true);
  assert.equal(mediaLinks.isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(mediaLinks.isSafeHttpUrl("data:text/html,<script>"), false);
  assert.equal(mediaLinks.isSafeHttpUrl("https://user:pass@evil.com"), false);

  const ytWatch = mediaLinks.parsePromoVideoEmbed(
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  );
  assert.equal(ytWatch.ok, true);
  assert.equal(ytWatch.provider, "youtube");
  assert.equal(
    ytWatch.embedUrl,
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0"
  );

  const ytShort = mediaLinks.parsePromoVideoEmbed("https://youtu.be/dQw4w9WgXcQ");
  assert.equal(ytShort.ok, true);
  assert.equal(ytShort.provider, "youtube");

  const vimeo = mediaLinks.parsePromoVideoEmbed("https://vimeo.com/123456789");
  assert.equal(vimeo.ok, true);
  assert.equal(vimeo.provider, "vimeo");
  assert.equal(vimeo.embedUrl, "https://player.vimeo.com/video/123456789");

  const unsupported = mediaLinks.parsePromoVideoEmbed("https://evil.example/embed/1");
  assert.equal(unsupported.ok, false);
});

test("2. Gallery path normalization deduplicates & enforces 8-image maximum", () => {
  const input = Array.from({ length: 12 }, (_, i) => `organizations/o/events/e/g-${i}.webp`);
  input.unshift("organizations/o/events/e/g-0.webp");
  const normalized = mediaLinks.normalizeStringArray(input);
  assert.equal(normalized.length, 8);
  assert.equal(new Set(normalized).size, 8);
});

test("3. Page Builder supports all 3 distinct template keys in schema & readiness", () => {
  for (const key of ["niprix-modern", "creative-festival", "minimal-professional"]) {
    assert.equal(pageValidation.normalizeBuilderTemplateKey(key), key);
    const parsed = pageValidation.saveLandingPageSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      pageId: "22222222-2222-4222-8222-222222222222",
      templateKey: key,
      heading: "Summit 2026",
      description: "Join leaders in cloud architecture.",
      highlights: ["Keynotes"],
      theme: {
        primaryColor: "#172338",
        accentColor: "#465BC5",
        backgroundColor: "#FAF8F4",
        textColor: "#10192A",
        fontFamily: "manrope",
        heroHeading: "Summit 2026",
        heroDescription: "Join leaders.",
        bannerPath: null,
      },
      sections: [],
    });
    assert.equal(parsed.success, true);

    const readyCheck = readiness.evaluateEventPublishReadiness({
      event: {
        id: "11111111-1111-4111-8111-111111111111",
        organizationId: "33333333-3333-4333-8333-333333333333",
        name: "Summit 2026",
        slug: "summit-2026",
        description: "Desc",
        category: "Summit",
        startAt: new Date(Date.now() + 86400000).toISOString(),
        endAt: new Date(Date.now() + 172800000).toISOString(),
        timezone: "UTC",
        eventMode: "online",
        venueName: null,
        venueAddress: null,
        organizerName: "Org",
        organizerEmail: "org@example.com",
        maxCapacity: 100,
        registrationStartAt: null,
        registrationEndAt: null,
        status: "draft",
        registrationOpen: false,
        bannerPath: null,
        logoPath: null,
        nonCancelledRegistrations: 0,
      },
      page: {
        id: "22222222-2222-4222-8222-222222222222",
        templateKey: key,
        heading: "Summit 2026",
        description: "Desc",
        highlights: [],
        theme: {},
        rawSections: [],
      },
      form: null,
      categories: [],
    });
    const pageConfigItem = readyCheck.items.find((i) => i.id === "page-config");
    assert.notEqual(pageConfigItem?.status, "action_required");
  }
  assert.equal(pageValidation.normalizeBuilderTemplateKey("unknown-tpl"), "niprix-modern");
});

test("4. Private participant upload paths & validation reject traversal and wrong org/event", () => {
  const orgId = "11111111-1111-4111-8111-111111111111";
  const eventId = "22222222-2222-4222-8222-222222222222";
  const built = storage.buildParticipantUploadPath(orgId, eventId, "My Resume (Final).pdf");
  assert.equal(storage.isValidParticipantUploadPathForEvent(built, orgId, eventId), true);
  const explicitSlot = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const slottedBuilt = storage.buildParticipantUploadPath(orgId, eventId, "badge.png", explicitSlot);
  assert.equal(
    slottedBuilt,
    `organizations/${orgId}/events/${eventId}/registrations/${explicitSlot}/badge.png`
  );
  assert.equal(storage.isValidParticipantUploadPathForEvent(slottedBuilt, orgId, eventId), true);
  assert.equal(
    storage.isValidParticipantUploadPathForEvent(built, "99999999-9999-4999-8999-999999999999", eventId),
    false
  );
  assert.equal(
    storage.isValidParticipantUploadPathForEvent(
      `organizations/${orgId}/events/${eventId}/registrations/../../secret.pdf`,
      orgId,
      eventId
    ),
    false
  );
});

test("5. Registration submission validates 'file' field type, MIME & event path scope", () => {
  const orgId = "11111111-1111-4111-8111-111111111111";
  const eventId = "22222222-2222-4222-8222-222222222222";
  const validPath = `organizations/${orgId}/events/${eventId}/registrations/33333333-3333-4333-8333-333333333333/resume.pdf`;

  const fields = [
    {
      id: "44444444-4444-4444-8444-444444444441",
      fieldKey: "full_name",
      label: "Full Name",
      fieldType: "short_text",
      isRequired: true,
      options: [],
      validationRules: { placeholder: "", helperText: "", defaultValue: "" },
      sortOrder: 0,
      isEnabled: true,
    },
    {
      id: "44444444-4444-4444-8444-444444444442",
      fieldKey: "email_address",
      label: "Email",
      fieldType: "email",
      isRequired: true,
      options: [],
      validationRules: { placeholder: "", helperText: "", defaultValue: "" },
      sortOrder: 1,
      isEnabled: true,
    },
    {
      id: "44444444-4444-4444-8444-444444444443",
      fieldKey: "id_card",
      label: "ID Document",
      fieldType: "file",
      isRequired: true,
      options: [],
      validationRules: {
        placeholder: "",
        helperText: "",
        defaultValue: "",
        allowedFileTypes: ["application/pdf"],
        maxFileSizeMb: 2,
      },
      sortOrder: 2,
      isEnabled: true,
    },
  ];

  // Missing required file fails
  const missingRes = regValidation.validateAndPreparePublicRegistration({
    enabledFields: fields,
    answers: { full_name: "Asha", email_address: "asha@example.com", id_card: null },
    organizationId: orgId,
    eventId,
  });
  assert.equal(missingRes.ok, false);

  // Oversized file (>2 MB) fails
  const largeRes = regValidation.validateAndPreparePublicRegistration({
    enabledFields: fields,
    answers: {
      full_name: "Asha",
      email_address: "asha@example.com",
      id_card: {
        path: validPath,
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        sizeBytes: 3 * 1024 * 1024,
      },
    },
    organizationId: orgId,
    eventId,
  });
  assert.equal(largeRes.ok, false);

  // Cross-event forged path fails
  const crossEventRes = regValidation.validateAndPreparePublicRegistration({
    enabledFields: fields,
    answers: {
      full_name: "Asha",
      email_address: "asha@example.com",
      id_card: {
        path: `organizations/${orgId}/events/99999999-9999-4999-8999-999999999999/registrations/33333333-3333-4333-8333-333333333333/resume.pdf`,
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      },
    },
    organizationId: orgId,
    eventId,
  });
  assert.equal(crossEventRes.ok, false);

  // Valid upload passes & preserves snapshot
  const okRes = regValidation.validateAndPreparePublicRegistration({
    enabledFields: fields,
    answers: {
      full_name: "Asha",
      email_address: "asha@example.com",
      id_card: {
        path: validPath,
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        sizeBytes: 102400,
      },
    },
    organizationId: orgId,
    eventId,
  });
  assert.equal(okRes.ok, true);
  assert.equal(
    formValidation.isUploadedFileAnswer(okRes.data.rpcAnswers[2].answer),
    true
  );
});

test("6. CSV serialization formats uploaded files cleanly without raw paths", () => {
  const formatted = participantExport.formatRegistrationAnswerValue(
    {
      path: "organizations/o/events/e/registrations/u/ticket-doc.pdf",
      fileName: "ticket-doc.pdf",
      mimeType: "application/pdf",
      sizeBytes: 204800,
    },
    "file"
  );
  assert.equal(formatted, "ticket-doc.pdf (PDF, 200.0 KB)");
  assert.equal(formatted.includes("organizations/"), false);
});
