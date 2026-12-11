/**
 * Live Concurrency, Idempotency & Atomic Capacity Integration Suite (Part 11)
 *
 * Requires:
 *   1. Migrations `20261210000500_public_event_availability_rpc.sql` and
 *      `20261210000600_atomic_registration_and_confirmation.sql` applied in Supabase.
 *   2. Local `.env.local` with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 *      NIPRIX_STORAGE_TEST_USER_A_EMAIL, and NIPRIX_STORAGE_TEST_USER_A_PASSWORD.
 */

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const email = process.env.NIPRIX_STORAGE_TEST_USER_A_EMAIL?.trim();
const password = process.env.NIPRIX_STORAGE_TEST_USER_A_PASSWORD?.trim();

if (!url || !key || !email || !password) {
  console.log(
    "SKIPPED: Missing NEXT_PUBLIC_SUPABASE_* or NIPRIX_STORAGE_TEST_USER_A_* credentials."
  );
  process.exit(0);
}

const ownerClient = createClient(url, key, { auth: { persistSession: false } });
const anonClient = createClient(url, key, { auth: { persistSession: false } });

async function main() {
  console.log("NIPRIX Part 11 Live Database Concurrency & Idempotency Suite\n");

  const { error: signInError } = await ownerClient.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) {
    throw new Error(`Organizer sign-in failed: ${signInError.message}`);
  }

  const { data: orgRow, error: orgError } = await ownerClient
    .from("organizations")
    .select("id")
    .single();
  if (orgError || !orgRow) {
    throw new Error("Could not resolve Owner A organization.");
  }

  // Probe whether Part 11 RPC exists before creating temporary fixtures
  const { error: probeError } = await anonClient.rpc("submit_public_registration", {
    p_slug: "probe-nonexistent-event",
    p_ticket_category_id: randomUUID(),
    p_idempotency_key: "probe-key-1234",
    p_participant_name: "Probe",
    p_email: "probe@example.com",
    p_phone: null,
    p_answers: [],
    p_requester_fingerprint: null,
  });

  if (
    probeError &&
    (probeError.code === "PGRST202" ||
      probeError.code === "42883" ||
      probeError.message?.includes("submit_public_registration"))
  ) {
    console.log(
      "SKIPPED: `public.submit_public_registration` RPC is not yet applied remotely.\n" +
        "Apply migrations `20261210000500` and `20261210000600` in the Supabase SQL Editor, then re-run `npm run test:registration-concurrency`."
    );
    process.exit(0);
  }

  const testSlug = `concurrency-qa-${Date.now()}`;
  let eventId = null;

  try {
    const startAt = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
    const endAt = new Date(Date.now() + 7 * 86400 * 1000 + 3600 * 1000).toISOString();

    const { data: ev, error: evErr } = await ownerClient
      .from("events")
      .insert({
        organization_id: orgRow.id,
        name: "Part 11 Concurrency QA Event",
        slug: testSlug,
        category: "Workshop",
        start_at: startAt,
        end_at: endAt,
        timezone: "UTC",
        event_mode: "online",
        organizer_name: "QA Owner",
        organizer_email: email,
        max_capacity: 2,
        status: "published",
        registration_open: true,
      })
      .select("id")
      .single();
    if (evErr || !ev) throw new Error(`Create test event failed: ${evErr?.message}`);
    eventId = ev.id;

    // Seed form + 1 required field + 2 ticket categories (cap 1 and cap 2)
    const { data: formRow, error: fErr } = await ownerClient
      .from("registration_forms")
      .insert({
        event_id: eventId,
        title: "QA Form",
        description: "",
        is_active: true,
      })
      .select("id")
      .single();
    if (fErr || !formRow) throw new Error(`Create form failed: ${fErr?.message}`);

    const { data: fieldRow, error: fldErr } = await ownerClient
      .from("registration_fields")
      .insert({
        registration_form_id: formRow.id,
        field_key: "full_name",
        label: "Full Name",
        field_type: "short_text",
        is_required: true,
        options: [],
        validation_rules: {},
        sort_order: 0,
        is_enabled: true,
      })
      .select("id")
      .single();
    if (fldErr || !fieldRow) throw new Error(`Create field failed: ${fldErr?.message}`);

    const [cat1Res, cat2Res] = await Promise.all([
      ownerClient
        .from("ticket_categories")
        .insert({
          event_id: eventId,
          name: "Single Seat VIP",
          quantity: 1,
          sort_order: 0,
          is_active: true,
        })
        .select("id")
        .single(),
      ownerClient
        .from("ticket_categories")
        .insert({
          event_id: eventId,
          name: "General Overflow",
          quantity: 2,
          sort_order: 1,
          is_active: true,
        })
        .select("id")
        .single(),
    ]);

    if (cat1Res.error || cat2Res.error) {
      throw new Error("Create ticket categories failed.");
    }

    const vipId = cat1Res.data.id;
    const generalId = cat2Res.data.id;

    // 1. Concurrent last-seat contention on ticket_category (quantity = 1): 5 parallel calls
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        anonClient.rpc("submit_public_registration", {
          p_slug: testSlug,
          p_ticket_category_id: vipId,
          p_idempotency_key: `concurrent-${idx}-${randomUUID()}`,
          p_participant_name: `Visitor ${idx + 1}`,
          p_email: `visitor${idx + 1}@example.com`,
          p_phone: null,
          p_answers: [
            {
              registration_field_id: fieldRow.id,
              field_key: "full_name",
              answer: `Visitor ${idx + 1}`,
            },
          ],
          p_requester_fingerprint: null,
        })
      )
    );

    const payloads = results.map((r) => r.data);
    const successes = payloads.filter((p) => p?.ok === true);
    const soldOuts = payloads.filter((p) => p?.code === "ticket_sold_out");

    assert.equal(successes.length, 1, "Exactly 1 concurrent visitor claims the single VIP seat");
    assert.equal(soldOuts.length, 4, "Remaining 4 concurrent requests receive ticket_sold_out");
    console.log("  PASS  5 parallel requests for 1 category seat -> 1 confirmed, 4 rejected as ticket_sold_out");

    // 2. Concurrent idempotency replay check (same idempotency key sent 3x in parallel)
    const replayKey = `idem-replay-${randomUUID()}`;
    const replayBatch = await Promise.all(
      Array.from({ length: 3 }, () =>
        anonClient.rpc("submit_public_registration", {
          p_slug: testSlug,
          p_ticket_category_id: generalId,
          p_idempotency_key: replayKey,
          p_participant_name: "Retry Guest",
          p_email: "retry@example.com",
          p_phone: null,
          p_answers: [
            {
              registration_field_id: fieldRow.id,
              field_key: "full_name",
              answer: "Retry Guest",
            },
          ],
          p_requester_fingerprint: null,
        })
      )
    );

    const replaySuccesses = replayBatch.map((r) => r.data).filter((d) => d?.ok === true);
    assert.equal(replaySuccesses.length, 3);
    const distinctIds = new Set(replaySuccesses.map((d) => d.registration_id));
    assert.equal(distinctIds.size, 1, "Idempotent retries never reserve extra seats");
    console.log("  PASS  Parallel idempotent retries resolve to a single registration ID");

    // 3. Event ceiling check: max_capacity = 2 is now occupied (1 VIP + 1 General)
    const thirdRes = await anonClient.rpc("submit_public_registration", {
      p_slug: testSlug,
      p_ticket_category_id: generalId,
      p_idempotency_key: `overflow-${randomUUID()}`,
      p_participant_name: "Overflow Guest",
      p_email: "overflow@example.com",
      p_phone: null,
      p_answers: [
        {
          registration_field_id: fieldRow.id,
          field_key: "full_name",
          answer: "Overflow Guest",
        },
      ],
      p_requester_fingerprint: null,
    });
    assert.equal(thirdRes.data?.ok, false);
    assert.equal(thirdRes.data?.code, "event_sold_out");
    console.log("  PASS  Event-level max_capacity ceiling enforced strictly across categories");

    // 4. Confirmation RPC omits participant PII
    const token = successes[0].confirmation_token;
    const confRes = await anonClient.rpc("get_public_registration_confirmation", {
      p_slug: testSlug,
      p_confirmation_token: token,
    });
    const confRow = confRes.data?.[0];
    assert.ok(confRow);
    assert.equal("participant_name" in confRow, false);
    assert.equal("email" in confRow, false);
    assert.equal("phone" in confRow, false);
    console.log("  PASS  Confirmation RPC returns zero participant PII");
  } finally {
    if (eventId) {
      // Cancel/clean non-referenced child structures; registrations preserve ON DELETE RESTRICT
      await ownerClient
        .from("events")
        .update({ status: "cancelled", registration_open: false })
        .eq("id", eventId);
    }
  }
}

main().catch((err) => {
  console.error("Concurrency suite error:", err);
  process.exit(1);
});
