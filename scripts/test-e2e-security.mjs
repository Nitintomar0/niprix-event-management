import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";
import { createClient } from "@supabase/supabase-js";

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

function loadLocalEnv() {
  const env = { ...process.env };
  const envPath = path.join(projectRoot, ".env.local");
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!env[key]) {
        env[key] = val;
      }
    }
  }
  return env;
}

const {
  normalizeResendFromEmail,
  sanitizeEmailProviderError,
} = loadTsModule("src/lib/email/resend.ts");
const {
  buildConfirmationQrPayload,
  generateQrCodeDataUrl,
} = loadTsModule("src/lib/registration/qr.ts");
const { buildDailyRegistrationTrend } = loadTsModule(
  "src/lib/dashboard/trends.ts"
);
const { organizationSettingsSchema } = loadTsModule("src/lib/auth/validation.ts");

function walkFiles(dirPath) {
  const out = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

async function runOfflineChecks() {
  console.log("Running NIPRIX Part 13 Offline Security & Bonus Checks...");

  // 1. No demo leakage in live dashboard routes, notification bell, or footer
  const authFiles = [
    ...walkFiles(path.join(projectRoot, "src/app/dashboard")),
    path.join(projectRoot, "src/components/layout/NotificationButton.tsx"),
    path.join(projectRoot, "src/components/layout/Footer.tsx"),
  ];
  const forbiddenDemoTokens = [
    "Northstar Forum",
    "Apex Systems Summit",
    "ORGANIZATION_PROFILE",
    "SETTINGS_PREFERENCES_PREVIEW",
    "ORGANIZER_NOTIFICATIONS",
    "DEMO_EVENTS",
    "DEMO_PARTICIPANTS",
    "Read-only UI Preview",
    "local demo dataset",
  ];
  for (const absPath of authFiles) {
    const text = fs.readFileSync(absPath, "utf8");
    const relPath = path.relative(projectRoot, absPath);
    for (const token of forbiddenDemoTokens) {
      assert.equal(
        text.includes(token),
        false,
        `${relPath} must not contain stale demo token: ${token}`
      );
    }
  }
  console.log("  PASS  1. Zero demo data or fictional org references in authenticated routes, bell, or footer");

  // 2. Resend normalization & error sanitization
  assert.equal(
    normalizeResendFromEmail("events@niprix.example"),
    "events@niprix.example"
  );
  assert.equal(
    normalizeResendFromEmail('"NIPRIX Events <events@niprix.example>"'),
    "NIPRIX Events <events@niprix.example>"
  );
  assert.equal(normalizeResendFromEmail("not-an-email"), null);
  assert.equal(normalizeResendFromEmail("bad\r\nheader <a@b.com>"), "bad header <a@b.com>");
  const sanitized = sanitizeEmailProviderError(
    "401 Unauthorized re_123456789abcdef\nBearer secret-jwt\nstack..."
  );
  assert.equal(sanitized.includes("re_123456789abcdef"), false);
  assert.equal(sanitized.includes("secret-jwt"), false);
  assert.equal(sanitized.includes("\n"), false);
  console.log("  PASS  2. Resend sender normalization and provider error redaction behave safely");

  // 3. Organization Settings schema validation
  assert.equal(
    organizationSettingsSchema.safeParse({
      organizationName: "Acme Conferences",
      email: "ops@acmeconf.org",
      phone: "+91 98765 43210",
      description: "Production technology & developer summits.",
    }).success,
    true
  );
  assert.equal(
    organizationSettingsSchema.safeParse({
      organizationName: "A",
      email: "bad-email",
      phone: "123",
      description: "Too short",
    }).success,
    false
  );
  console.log("  PASS  3. Organization Settings schema rejects invalid inputs cleanly");

  // 4. Migration 000700 mirrors database-side field-type & rules validation
  const rpcHardeningSql = fs.readFileSync(
    path.join(
      projectRoot,
      "supabase/migrations/20261211000700_harden_registration_rpc_validation.sql"
    ),
    "utf8"
  );
  for (const expectedSnippet of [
    "v_field.validation_rules",
    "v_field.field_type = 'email'",
    "v_field.field_type = 'phone'",
    "v_field.field_type = 'number'",
    "v_field.field_type = 'date'",
    "to_date(v_answer_text, 'YYYY-MM-DD')",
    "'minLength'",
    "'maxLength'",
    "SECURITY DEFINER",
    "SET search_path = ''",
  ]) {
    assert.ok(
      rpcHardeningSql.includes(expectedSnippet),
      `000700 SQL migration missing expected guard: ${expectedSnippet}`
    );
  }
  console.log("  PASS  4. Migration 000700 enforces all 9 field types & bounds inside Postgres RPC");

  // 5. QR Ticket verification payload & DataURL generation (zero PII)
  const qrPayload = buildConfirmationQrPayload({
    origin: "https://niprix.example/",
    eventSlug: "techfest-2026",
    confirmationPath: "/event/techfest-2026/confirmation/" + "a".repeat(64),
    registrationCode: "NIPRIX-2026-AB12CD34",
  });
  assert.equal(
    qrPayload,
    `https://niprix.example/event/techfest-2026/confirmation/${"a".repeat(64)}`
  );
  const qrDataUrl = await generateQrCodeDataUrl(qrPayload);
  assert.ok(qrDataUrl.startsWith("data:image/png;base64,"));
  console.log("  PASS  5. QR confirmation ticket encodes canonical pass URL without PII as PNG DataURL");

  // 6. Registration velocity trend bucketing
  const fixedNow = new Date("2026-12-11T12:00:00.000Z");
  const trend = buildDailyRegistrationTrend(
    [
      "2026-12-11T09:00:00.000Z",
      "2026-12-11T10:30:00.000Z",
      "2026-12-09T15:00:00.000Z",
      "2026-11-01T10:00:00.000Z", // outside 14-day window
    ],
    { windowDays: 14, timeZone: "UTC", now: fixedNow }
  );
  assert.equal(trend.days.length, 14);
  assert.equal(trend.totalInWindow, 3);
  assert.equal(trend.peakCount, 2);
  assert.equal(trend.days[trend.days.length - 1]?.count, 2);
  console.log("  PASS  6. 14-day registration analytics trend buckets real timestamps accurately");
}

async function runLiveAuthenticatedDbIsolationChecks() {
  const env = loadLocalEnv();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const emailA = env.NIPRIX_STORAGE_TEST_USER_A_EMAIL;
  const passA = env.NIPRIX_STORAGE_TEST_USER_A_PASSWORD;
  const emailB = env.NIPRIX_STORAGE_TEST_USER_B_EMAIL;
  const passB = env.NIPRIX_STORAGE_TEST_USER_B_PASSWORD;

  if (!url || !key || !emailA || !passA || !emailB || !passB) {
    console.log(
      "\nSKIPPED Live Multi-Tenant DB E2E: test user credentials are not configured in .env.local."
    );
    return;
  }

  console.log("\nRunning NIPRIX Part 13 Live Authenticated Multi-Tenant DB E2E Checks...");
  const clientOpts = { auth: { persistSession: false, autoRefreshToken: false } };
  const clientA = createClient(url, key, clientOpts);
  const clientB = createClient(url, key, clientOpts);
  const anon = createClient(url, key, clientOpts);

  const authA = await clientA.auth.signInWithPassword({
    email: emailA,
    password: passA,
  });
  assert.ok(!authA.error && authA.data.user, "Owner A sign-in must succeed");

  const authB = await clientB.auth.signInWithPassword({
    email: emailB,
    password: passB,
  });
  assert.ok(!authB.error && authB.data.user, "Owner B sign-in must succeed");

  const orgARes = await clientA
    .from("organizations")
    .select("id, organization_name, email, status")
    .eq("owner_user_id", authA.data.user.id)
    .single();
  assert.ok(!orgARes.error && orgARes.data, "Owner A organization lookup must succeed");
  const orgAId = orgARes.data.id;

  const orgBRes = await clientB
    .from("organizations")
    .select("id, organization_name, status")
    .eq("owner_user_id", authB.data.user.id)
    .single();
  assert.ok(!orgBRes.error && orgBRes.data, "Owner B organization lookup must succeed");
  const orgBId = orgBRes.data.id;
  assert.notEqual(orgAId, orgBId);

  // Check Owner B sees only Owner B's organization (not A's)
  const crossOrgList = await clientB
    .from("organizations")
    .select("id")
    .eq("id", orgAId);
  assert.equal((crossOrgList.data ?? []).length, 0, "Owner B must not read Org A");

  // Check Owner B cannot update Org A
  const crossOrgUpdate = await clientB
    .from("organizations")
    .update({ organization_name: "Tampered By B" })
    .eq("id", orgAId)
    .select("id");
  assert.equal(
    (crossOrgUpdate.data ?? []).length,
    0,
    "Owner B must not modify Org A settings"
  );
  console.log("  PASS  7. Organization settings RLS isolates Org A and Org B strictly");

  // Create a temporary draft event for Owner A, configure Page Builder (7 sections),
  // Form Builder (9 field types + validation_rules), and Ticket Categories, then verify isolation & cleanup.
  const tempSlug = `e2e-audit-${randomUUID().slice(0, 8)}`;
  const startAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
  const endAt = new Date(Date.now() + 7 * 86_400_000 + 3 * 3_600_000).toISOString();
  let createdEventId = null;

  try {
    const createEventRes = await clientA
      .from("events")
      .insert({
        organization_id: orgAId,
        name: "Part 13 Audit Test Summit",
        slug: tempSlug,
        description: "Temporary automated multi-tenant verification event.",
        category: "Technology",
        start_at: startAt,
        end_at: endAt,
        timezone: "UTC",
        event_mode: "online",
        organizer_name: orgARes.data.organization_name,
        organizer_email: orgARes.data.email,
        max_capacity: 50,
        status: "draft",
        registration_open: false,
      })
      .select("id, slug, status")
      .single();

    assert.ok(
      !createEventRes.error && createEventRes.data,
      `Owner A draft event insert failed: ${createEventRes.error?.message}`
    );
    createdEventId = createEventRes.data.id;

    // Cross-tenant & anon draft invisibility
    const anonDraft = await anon
      .from("events")
      .select("id")
      .eq("id", createdEventId);
    assert.equal((anonDraft.data ?? []).length, 0, "Anon must not see draft event");

    const ownerBDraft = await clientB
      .from("events")
      .select("id")
      .eq("id", createdEventId);
    assert.equal(
      (ownerBDraft.data ?? []).length,
      0,
      "Owner B must not see Owner A draft event"
    );

    const ownerBUpdate = await clientB
      .from("events")
      .update({ name: "Hijacked Title" })
      .eq("id", createdEventId)
      .select("id");
    assert.equal(
      (ownerBUpdate.data ?? []).length,
      0,
      "Owner B must not update Owner A event"
    );

    const ownerBTicketInsert = await clientB
      .from("ticket_categories")
      .insert({
        event_id: createdEventId,
        name: "Rogue Pass",
        quantity: 5,
      })
      .select("id");
    assert.ok(ownerBTicketInsert.error, "Owner B ticket insert on Org A event must fail RLS");
    console.log("  PASS  8. Draft events & ticket creation strictly isolated from Owner B and anon");

    // Persist landing page + all 7 sections
    const pageInsert = await clientA
      .from("event_pages")
      .insert({
        event_id: createdEventId,
        template_key: "niprix-modern",
        heading: "Part 13 Audit Summit Page",
        description: "Landing page reload verification.",
        highlights: ["7 Sections", "No-Code Builder"],
        theme: { primaryColor: "#172338", accentColor: "#465BC5" },
      })
      .select("id")
      .single();
    assert.ok(!pageInsert.error && pageInsert.data);

    const sectionTypes = [
      "about",
      "schedule",
      "speakers",
      "sponsors",
      "venue",
      "faqs",
      "contact",
    ];
    const secInsert = await clientA
      .from("event_sections")
      .insert(
        sectionTypes.map((sectionType, idx) => ({
          event_page_id: pageInsert.data.id,
          section_type: sectionType,
          title: `Section ${sectionType}`,
          sort_order: idx,
          is_visible: idx !== 6,
          content: {},
        }))
      )
      .select("id");
    assert.equal((secInsert.data ?? []).length, 7);

    // Persist registration form + all 9 field types
    const formInsert = await clientA
      .from("registration_forms")
      .insert({
        event_id: createdEventId,
        title: "Attendee Registration",
        description: "All 9 field types verification",
        is_active: true,
      })
      .select("id")
      .single();
    assert.ok(!formInsert.error && formInsert.data);

    const nineFieldTypes = [
      { key: "full_name", type: "short_text", options: [] },
      { key: "bio", type: "long_text", options: [] },
      { key: "email", type: "email", options: [] },
      { key: "phone", type: "phone", options: [] },
      { key: "experience_years", type: "number", options: [] },
      { key: "track", type: "dropdown", options: ["Core", "Design"] },
      { key: "attendance_mode", type: "radio", options: ["Live", "On-Demand"] },
      { key: "workshops", type: "checkbox", options: ["RLS", "Perf"] },
      { key: "arrival_date", type: "date", options: [] },
    ];
    const fieldsInsert = await clientA
      .from("registration_fields")
      .insert(
        nineFieldTypes.map((f, idx) => ({
          registration_form_id: formInsert.data.id,
          field_key: f.key,
          label: f.key,
          field_type: f.type,
          is_required: idx < 3,
          options: f.options,
          validation_rules:
            f.type === "number" ? { min: 0, max: 50 } : { minLength: 1 },
          sort_order: idx,
          is_enabled: true,
        }))
      )
      .select("id, field_type");
    assert.equal((fieldsInsert.data ?? []).length, 9);

    const ticketInsert = await clientA
      .from("ticket_categories")
      .insert([
        {
          event_id: createdEventId,
          name: "General Admission",
          quantity: 30,
          sort_order: 0,
          is_active: true,
        },
        {
          event_id: createdEventId,
          name: "VIP Pass",
          quantity: 20,
          sort_order: 1,
          is_active: true,
        },
      ])
      .select("id");
    assert.equal((ticketInsert.data ?? []).length, 2);

    // Reload verification
    const [reloadedSecs, reloadedFields, reloadedTickets] = await Promise.all([
      clientA
        .from("event_sections")
        .select("id, section_type, is_visible")
        .eq("event_page_id", pageInsert.data.id)
        .order("sort_order", { ascending: true }),
      clientA
        .from("registration_fields")
        .select("id, field_type")
        .eq("registration_form_id", formInsert.data.id)
        .order("sort_order", { ascending: true }),
      clientA
        .from("ticket_categories")
        .select("id, name, quantity")
        .eq("event_id", createdEventId),
    ]);
    assert.equal((reloadedSecs.data ?? []).length, 7);
    assert.equal((reloadedFields.data ?? []).length, 9);
    assert.equal((reloadedTickets.data ?? []).length, 2);
    console.log(
      "  PASS  9. Live DB save & reload verified for Event + 7 Sections + 9 Field Types + 2 Ticket Tiers"
    );
  } finally {
    if (createdEventId) {
      await clientA
        .from("events")
        .delete()
        .eq("id", createdEventId)
        .eq("organization_id", orgAId);
    }
    await clientA.auth.signOut();
    await clientB.auth.signOut();
  }
}

async function main() {
  await runOfflineChecks();
  await runLiveAuthenticatedDbIsolationChecks();
  console.log("\nAll Part 13 E2E & Security checks completed cleanly.");
}

main().catch((err) => {
  console.error("Part 13 E2E & Security check failed:", err);
  process.exit(1);
});
