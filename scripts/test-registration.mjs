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
  publicRegistrationSubmissionSchema,
  detectCoreFormContactFields,
  validateAndPreparePublicRegistration,
} = loadTsModule("src/lib/registration/validation.ts");

const {
  escapeEmailHtml,
  buildRegistrationConfirmationEmailHtml,
  buildRegistrationConfirmationEmailText,
  sendRegistrationConfirmationEmail,
} = loadTsModule("src/lib/email/resend.ts");

const { CONFIRMATION_TOKEN_REGEX } = loadTsModule(
  "src/lib/registration/confirmation.ts"
);

let passed = 0;

function runTest(name, fn) {
  const res = fn();
  if (res && typeof res.then === "function") {
    return res.then(() => {
      passed += 1;
      console.log(`  PASS  ${name}`);
    });
  }
  passed += 1;
  console.log(`  PASS  ${name}`);
  return Promise.resolve();
}

function makeField(overrides = {}) {
  return {
    id: randomUUID(),
    fieldKey: "custom_field",
    label: "Custom Field",
    fieldType: "short_text",
    isRequired: false,
    options: [],
    validationRules: {
      placeholder: "",
      helperText: "",
      defaultValue: "",
      minLength: null,
      maxLength: null,
      min: null,
      max: null,
    },
    sortOrder: 0,
    isEnabled: true,
    ...overrides,
  };
}

const allNineFields = [
  makeField({
    fieldKey: "full_name",
    label: "Full Name",
    fieldType: "short_text",
    isRequired: true,
    sortOrder: 0,
  }),
  makeField({
    fieldKey: "email_address",
    label: "Email Address",
    fieldType: "email",
    isRequired: true,
    sortOrder: 1,
  }),
  makeField({
    fieldKey: "phone_number",
    label: "Phone Number",
    fieldType: "phone",
    isRequired: false,
    sortOrder: 2,
  }),
  makeField({
    fieldKey: "bio",
    label: "Short Bio",
    fieldType: "long_text",
    isRequired: false,
    validationRules: {
      placeholder: "",
      helperText: "",
      defaultValue: "",
      minLength: 5,
      maxLength: 200,
      min: null,
      max: null,
    },
    sortOrder: 3,
  }),
  makeField({
    fieldKey: "experience_years",
    label: "Years of Experience",
    fieldType: "number",
    isRequired: true,
    validationRules: {
      placeholder: "",
      helperText: "",
      defaultValue: "",
      minLength: null,
      maxLength: null,
      min: 0,
      max: 50,
    },
    sortOrder: 4,
  }),
  makeField({
    fieldKey: "role",
    label: "Role",
    fieldType: "dropdown",
    isRequired: true,
    options: ["Engineer", "Designer", "Founder"],
    sortOrder: 5,
  }),
  makeField({
    fieldKey: "dietary",
    label: "Meal Preference",
    fieldType: "radio",
    isRequired: true,
    options: ["Veg", "Non-Veg", "Vegan"],
    sortOrder: 6,
  }),
  makeField({
    fieldKey: "workshops",
    label: "Workshops",
    fieldType: "checkbox",
    isRequired: true,
    options: ["AI Architecture", "Design Systems", "Postgres Locking"],
    sortOrder: 7,
  }),
  makeField({
    fieldKey: "arrival_date",
    label: "Arrival Date",
    fieldType: "date",
    isRequired: false,
    sortOrder: 8,
  }),
];

async function main() {
  console.log("Running NIPRIX Part 11 Participant Registration unit checks...\n");

  await runTest(
    "1. All nine field types validate cleanly and map participant_name/email/phone + snapshot answers",
    () => {
      const result = validateAndPreparePublicRegistration({
        enabledFields: allNineFields,
        answers: {
          full_name: "  Aarav Mehta ",
          email_address: "Aarav.Mehta@Example.COM ",
          phone_number: "+91 98765 43210",
          bio: "", // optional long_text
          experience_years: "6",
          role: "Engineer",
          dietary: "Veg",
          workshops: ["AI Architecture", "Postgres Locking"],
          arrival_date: "2027-08-20",
        },
      });
      assert.equal(result.ok, true);
      assert.equal(result.data.participantName, "Aarav Mehta");
      assert.equal(result.data.participantEmail, "aarav.mehta@example.com");
      assert.equal(result.data.participantPhone, "+91 98765 43210");
      assert.equal(result.data.rpcAnswers.length, 9);
      assert.deepEqual(result.data.rpcAnswers[7].answer, [
        "AI Architecture",
        "Postgres Locking",
      ]);
    }
  );

  await runTest(
    "2. Enforces required fields, valid email, international phone, number bounds, and ISO dates",
    () => {
      const missingReq = validateAndPreparePublicRegistration({
        enabledFields: allNineFields,
        answers: {
          full_name: "",
          email_address: "not-an-email",
          phone_number: "123",
          experience_years: "99", // > max 50
          role: "Engineer",
          dietary: "Veg",
          workshops: ["AI Architecture"],
          arrival_date: "2027-02-31", // invalid calendar date
        },
      });
      assert.equal(missingReq.ok, false);
      assert.ok(missingReq.fieldErrors.full_name);
      assert.ok(missingReq.fieldErrors.email_address);
      assert.ok(missingReq.fieldErrors.phone_number);
      assert.ok(missingReq.fieldErrors.experience_years);
      assert.ok(missingReq.fieldErrors.arrival_date);
    }
  );

  await runTest(
    "3. Rejects forged dropdown/radio/checkbox options",
    () => {
      const forgedOptions = validateAndPreparePublicRegistration({
        enabledFields: allNineFields,
        answers: {
          full_name: "Priya Nair",
          email_address: "priya@example.com",
          experience_years: "4",
          role: "AdminOverride",
          dietary: "ForbiddenOption",
          workshops: ["Injected Choice"],
        },
      });
      assert.equal(forgedOptions.ok, false);
      assert.ok(forgedOptions.fieldErrors.role);
      assert.ok(forgedOptions.fieldErrors.dietary);
      assert.ok(forgedOptions.fieldErrors.workshops);
    }
  );

  await runTest(
    "4. Rejects unknown/forged field keys and disabled fields submitted by malicious clients",
    () => {
      const disabledField = makeField({
        fieldKey: "internal_discount_code",
        label: "Internal Code",
        isEnabled: false,
      });

      const forgedRes = validateAndPreparePublicRegistration({
        enabledFields: [...allNineFields, disabledField],
        answers: {
          full_name: "Rohan Das",
          email_address: "rohan@example.com",
          experience_years: "3",
          role: "Designer",
          dietary: "Vegan",
          workshops: ["Design Systems"],
          internal_discount_code: "BYPASS",
        },
      });
      assert.equal(forgedRes.ok, false);
      assert.equal(forgedRes.code, "invalid_field");

      const unknownRes = validateAndPreparePublicRegistration({
        enabledFields: allNineFields,
        answers: {
          full_name: "Rohan Das",
          email_address: "rohan@example.com",
          experience_years: "3",
          role: "Designer",
          dietary: "Vegan",
          workshops: ["Design Systems"],
          malicious_injected_key: "payload",
        },
      });
      assert.equal(unknownRes.ok, false);
      assert.equal(unknownRes.code, "invalid_field");
    }
  );

  await runTest(
    "5. Supports custom forms without default full_name/email fields via core contact fallback",
    () => {
      const minimalCustomForm = [
        makeField({
          fieldKey: "tshirt_size",
          label: "T-Shirt Size",
          fieldType: "dropdown",
          isRequired: true,
          options: ["S", "M", "L"],
        }),
      ];

      const detection = detectCoreFormContactFields(minimalCustomForm);
      assert.equal(detection.nameField, null);
      assert.equal(detection.emailField, null);

      const missingContact = validateAndPreparePublicRegistration({
        enabledFields: minimalCustomForm,
        answers: { tshirt_size: "M" },
      });
      assert.equal(missingContact.ok, false);

      const withFallback = validateAndPreparePublicRegistration({
        enabledFields: minimalCustomForm,
        answers: { tshirt_size: "M" },
        fallbackName: "Ananya Verma",
        fallbackEmail: "ananya@example.com",
      });
      assert.equal(withFallback.ok, true);
      assert.equal(withFallback.data.participantName, "Ananya Verma");
      assert.equal(withFallback.data.participantEmail, "ananya@example.com");
      assert.equal(withFallback.data.rpcAnswers.length, 1);
    }
  );

  await runTest(
    "6. Outer public submission schema validates slug, UUID ticket ID, idempotency length, and rejects extra keys",
    () => {
      const validReq = publicRegistrationSubmissionSchema.safeParse({
        slug: "niprix-summit-2027",
        ticketCategoryId: randomUUID(),
        idempotencyKey: randomUUID(),
        honeypot: "",
        answers: { full_name: "Visitor" },
      });
      assert.equal(validReq.success, true);

      const extraPropsReq = publicRegistrationSubmissionSchema.safeParse({
        slug: "niprix-summit-2027",
        ticketCategoryId: randomUUID(),
        idempotencyKey: randomUUID(),
        status: "confirmed", // malicious attempt to inject status
        answers: {},
      });
      assert.equal(extraPropsReq.success, false);

      const badTicketId = publicRegistrationSubmissionSchema.safeParse({
        slug: "niprix-summit-2027",
        ticketCategoryId: "not-a-uuid",
        idempotencyKey: randomUUID(),
        answers: {},
      });
      assert.equal(badTicketId.success, false);
    }
  );

  await runTest(
    "7. Confirmation token validator accepts 64-hex CSPRNG tokens and rejects sequential IDs",
    () => {
      assert.equal(
        CONFIRMATION_TOKEN_REGEX.test("a".repeat(64)),
        true
      );
      assert.equal(CONFIRMATION_TOKEN_REGEX.test("12345"), false);
      assert.equal(CONFIRMATION_TOKEN_REGEX.test("../secret"), false);
    }
  );

  await runTest(
    "8. Resend email HTML builder safely escapes HTML/XSS payloads and reports truthful not_configured when keys absent",
    async () => {
      assert.equal(
        escapeEmailHtml('<script>alert("xss")</script>'),
        "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
      );

      const html = buildRegistrationConfirmationEmailHtml({
        toEmail: "guest@example.com",
        participantName: "<img src=x onerror=alert(1)>",
        registrationCode: "NIPRIX-2026-ABCD1234",
        eventName: "NIPRIX Tech Summit",
        organizationName: "NIPRIX",
        ticketCategoryName: "General",
        dateTimeLabel: "Aug 20, 2027",
        venueLabel: "New Delhi",
        confirmationUrl: "https://example.com/event/niprix/confirmation/aaaa",
      });
      assert.equal(html.includes("<img src=x"), false);
      assert.equal(html.includes("&lt;img src=x"), true);
      assert.equal(html.includes("NIPRIX-2026-ABCD1234"), true);

      const txt = buildRegistrationConfirmationEmailText({
        toEmail: "guest@example.com",
        participantName: "Guest",
        registrationCode: "NIPRIX-2026-ABCD1234",
        eventName: "NIPRIX Tech Summit",
        organizationName: "NIPRIX",
        ticketCategoryName: "General",
        dateTimeLabel: "Aug 20, 2027",
        venueLabel: "New Delhi",
        confirmationUrl: "https://example.com/event/niprix/confirmation/aaaa",
      });
      assert.equal(txt.includes("NIPRIX-2026-ABCD1234"), true);

      const prevKey = process.env.RESEND_API_KEY;
      const prevFrom = process.env.RESEND_FROM_EMAIL;
      delete process.env.RESEND_API_KEY;
      delete process.env.RESEND_FROM_EMAIL;

      const dispatch = await sendRegistrationConfirmationEmail({
        toEmail: "guest@example.com",
        participantName: "Guest",
        registrationCode: "NIPRIX-2026-ABCD1234",
        eventName: "NIPRIX Tech Summit",
        organizationName: "NIPRIX",
        ticketCategoryName: "General",
        dateTimeLabel: "Aug 20, 2027",
        venueLabel: "New Delhi",
        confirmationUrl: "https://example.com/event/niprix/confirmation/aaaa",
      });
      assert.equal(dispatch.status, "not_configured");

      if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;
      if (prevFrom !== undefined) process.env.RESEND_FROM_EMAIL = prevFrom;
    }
  );

  await runTest(
    "9. SQL migration 20261210000600 enforces event-then-ticket FOR UPDATE locking, idempotency, rate limits, and zero-PII confirmation RPC",
    () => {
      const sql = fs.readFileSync(
        path.join(
          projectRoot,
          "supabase/migrations/20261210000600_atomic_registration_and_confirmation.sql"
        ),
        "utf8"
      );

      // Consistent lock order: event locked before ticket_categories
      const eventLockIdx = sql.indexOf("FROM public.events AS e");
      const ticketLockIdx = sql.indexOf("FROM public.ticket_categories AS tc");
      assert.ok(eventLockIdx > -1 && ticketLockIdx > eventLockIdx);
      assert.equal(sql.includes("FOR UPDATE"), true);

      assert.equal(sql.includes("idx_registrations_event_idempotency"), true);
      assert.equal(sql.includes("v_event.status <> 'published'"), true);
      assert.equal(sql.includes("o.status = 'active'"), true);
      assert.equal(sql.includes("r.status <> 'cancelled'"), true);
      assert.equal(sql.includes("registration_email_deliveries"), true);
      assert.equal(sql.includes("registration_rate_limits"), true);
      assert.equal(sql.includes("REVOKE ALL ON TABLE public.registration_rate_limits FROM PUBLIC, anon, authenticated"), true);

      // Zero PII leaked in confirmation lookup RPC
      const confRpcSection = sql.slice(
        sql.indexOf("CREATE OR REPLACE FUNCTION public.get_public_registration_confirmation")
      );
      assert.equal(confRpcSection.includes("r.participant_name"), false);
      assert.equal(confRpcSection.includes("r.email"), false);
      assert.equal(confRpcSection.includes("r.phone"), false);
      assert.equal(confRpcSection.includes("registration_answers"), false);
    }
  );

  console.log(`\nParticipant Registration unit suite summary: ${passed} passed, 0 failed.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
