import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const migrationsDir = path.join(root, "supabase", "migrations");

const MIGRATIONS = {
  "000500": path.join(migrationsDir, "20261210000500_public_event_availability_rpc.sql"),
  "000600": path.join(migrationsDir, "20261210000600_atomic_registration_and_confirmation.sql"),
  "000700": path.join(migrationsDir, "20261211000700_harden_registration_rpc_validation.sql"),
  "000800": path.join(migrationsDir, "20261211000800_bonus_media_templates_uploads.sql"),
  "000900": path.join(migrationsDir, "20261211000900_platform_admin_moderation_audit.sql"),
};

function readMigration(key) {
  return fs.readFileSync(MIGRATIONS[key], "utf8");
}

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

const sql5 = readMigration("000500");
const sql6 = readMigration("000600");
const sql7 = readMigration("000700");
const sql8 = readMigration("000800");
const sql9 = readMigration("000900");

test("1. All 5 pending migrations wrap cleanly in outer BEGIN; ... COMMIT; transactions", () => {
  for (const [id, sql] of Object.entries({ sql5, sql6, sql7, sql8, sql9 })) {
    assert.match(sql, /^\s*(?:--.*\n)*BEGIN;/m, `${id} must start transaction with BEGIN;`);
    assert.match(sql, /\nCOMMIT;\s*$/, `${id} must conclude transaction with COMMIT;`);
  }
});

test("2. Prerequisite and downgrade-prevention DO $$ guards exist in strict 000500->000900 order", () => {
  assert.match(sql5, /moderation_status[\s\S]*cannot overwrite newer moderation checks/i);
  assert.match(sql6, /get_public_event_ticket_summary/);
  assert.match(sql6, /submit_public_registration[\s\S]*cannot overwrite newer/i);
  assert.match(sql7, /20261210000600_atomic_registration_and_confirmation\.sql/);
  assert.match(sql7, /cannot overwrite newer file-upload or moderation hardening/i);
  assert.match(sql8, /20261211000700_harden_registration_rpc_validation\.sql/);
  assert.match(sql8, /cannot overwrite newer moderation hardening/i);
  assert.match(sql9, /20261211000800_bonus_media_templates_uploads\.sql/);
  assert.match(sql9, /reserve_participant_upload_slot/);
});

test("3. FIX 1: Safe UUID CASE WHEN casts before ::uuid conversion in can_visitor_upload_registration_file (000800 & 000900)", () => {
  for (const [label, sql] of [
    ["000800", sql8],
    ["000900", sql9],
  ]) {
    const fnMatch = sql.match(
      /CREATE OR REPLACE FUNCTION app_private\.can_visitor_upload_registration_file\(object_name text\)([\s\S]*?)\$\$;/
    );
    assert.ok(fnMatch, `${label} must define can_visitor_upload_registration_file`);
    const body = fnMatch[1];
    assert.doesNotMatch(body, /JOIN public\.events AS e\s+ON e\.id = ctx\.folders\[4\]::uuid/i);
    assert.match(body, /CASE\s+WHEN raw_ctx\.folders\[2\] ~\* '\^\[0-9a-f\]\{8\}-/i);
    assert.match(body, /CASE\s+WHEN raw_ctx\.folders\[4\] ~\* '\^\[0-9a-f\]\{8\}-/i);
    assert.match(body, /CASE\s+WHEN raw_ctx\.folders\[6\] ~\* '\^\[0-9a-f\]\{8\}-/i);
    assert.match(body, /array_length\(raw_ctx\.path_parts, 1\) = 7/);
    assert.match(body, /char_length\(object_name\) <= 500/);
  }
});

test("4. FIX 2: Safe numeric validation before integer conversion for sizeBytes & maxFileSizeMb (000800 & 000900)", () => {
  for (const [label, sql] of [
    ["000800", sql8],
    ["000900", sql9],
  ]) {
    assert.match(sql, /jsonb_typeof\(v_answer_val -> 'sizeBytes'\) <> 'number'/, `${label} checks jsonb_typeof sizeBytes`);
    assert.match(sql, /v_size_num := \(v_answer_val ->> 'sizeBytes'\)::numeric;/, `${label} parses numeric inside exception block`);
    assert.match(sql, /v_size_num <> trunc\(v_size_num\)/, `${label} rejects fractional sizeBytes`);
    assert.match(sql, /v_max_mb_num := \(v_field\.validation_rules ->> 'maxFileSizeMb'\)::numeric;/, `${label} parses maxFileSizeMb inside exception block`);
    assert.match(sql, /v_max_mb_num < 1 OR v_max_mb_num > 5/, `${label} constrains maxFileSizeMb strictly within 1..5 MB`);
  }
});

test("5. FIX 3 & FIX 4: storage.objects verification, unique file index, and upload slot rate limiting (000800 & 000900)", () => {
  assert.match(sql8, /CREATE UNIQUE INDEX IF NOT EXISTS registration_answers_unique_file_path_idx/);
  for (const [label, sql] of [
    ["000800", sql8],
    ["000900", sql9],
  ]) {
    assert.match(sql, /FROM storage\.objects AS so[\s\S]*so\.bucket_id = 'niprix-participant-uploads'/, `${label} checks storage.objects`);
    assert.match(sql, /v_storage_obj\.metadata \? 'size'/, `${label} checks authoritative object size`);
    assert.match(sql, /v_storage_obj\.metadata \? 'mimetype'/, `${label} checks authoritative MIME`);
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.reserve_participant_upload_slot\(/, `${label} defines reserve_participant_upload_slot`);
    assert.match(sql, /'upload_slot:' \|\| v_event\.id::text \|\| ':'/, `${label} stores single-use upload slot`);
    assert.match(sql, /SET attempt_count = 2[\s\S]*ANY\(v_consumed_slot_scopes\)/, `${label} marks upload slot consumed`);
  }
  assert.match(sql6, /REVOKE ALL ON TABLE public\.registration_rate_limits FROM PUBLIC, anon, authenticated;/);
});

test("6. FIX 5 & FIX 8: moderation_status='approved' in all public submission/upload entrypoints + confirmation preserved + explicit grants", () => {
  assert.match(sql9, /get_public_event_ticket_summary\(target_slug text\)[\s\S]*e\.moderation_status = 'approved'/);
  assert.match(sql9, /can_visitor_upload_registration_file\(object_name text\)[\s\S]*e\.moderation_status = 'approved'/);
  assert.match(sql9, /reserve_participant_upload_slot\([\s\S]*v_event\.moderation_status <> 'approved'/);
  assert.match(sql9, /submit_public_registration\([\s\S]*v_event\.moderation_status <> 'approved'/);
  assert.doesNotMatch(sql9, /CREATE OR REPLACE FUNCTION public\.get_public_registration_confirmation/);
  assert.match(sql9, /REVOKE ALL ON FUNCTION public\.get_public_event_ticket_summary\(text\) FROM PUBLIC, anon, authenticated;\s*GRANT EXECUTE ON FUNCTION public\.get_public_event_ticket_summary\(text\) TO anon, authenticated;/);
  assert.match(sql9, /REVOKE ALL ON FUNCTION public\.get_public_registration_confirmation\(text, text\)\s*FROM PUBLIC, anon, authenticated;\s*GRANT EXECUTE ON FUNCTION public\.get_public_registration_confirmation\(text, text\)\s*TO anon, authenticated;/);
});

test("7. FIX 6: Hardened protect_event_moderation_columns trigger, no authenticated EXECUTE, and app.admin_rpc reset", () => {
  assert.match(sql9, /v_is_admin_rpc := \(\s*current_setting\('app\.admin_rpc', true\) = 'true'\s+AND app_private\.is_platform_admin\(\)\s*\);/);
  assert.match(sql9, /v_is_direct_superuser := \(/);
  assert.match(sql9, /OLD\.moderation_status = 'taken_down'\s+AND NEW\.registration_open IS DISTINCT FROM OLD\.registration_open\s+AND NEW\.registration_open = true/);
  assert.match(sql9, /REVOKE ALL ON FUNCTION app_private\.protect_event_moderation_columns\(\) FROM PUBLIC, anon, authenticated;/);
  assert.doesNotMatch(sql9, /GRANT EXECUTE ON FUNCTION app_private\.protect_event_moderation_columns\(\) TO authenticated;/);
  assert.match(sql9, /PERFORM set_config\('app\.admin_rpc', '', true\);/);
});

test("8. FIX 7: Atomic admin_review_event_report with 500-char limit, subtransaction rollback & truthful audit metadata", () => {
  assert.match(sql9, /IF p_take_down_event AND p_status <> 'resolved' THEN/);
  assert.match(sql9, /IF v_notes IS NOT NULL AND char_length\(v_notes\) > 500 THEN/);
  assert.match(sql9, /IF char_length\(v_takedown_reason\) < 3 OR char_length\(v_takedown_reason\) > 500 THEN/);
  assert.match(sql9, /IF NOT COALESCE\(\(v_takedown_res ->> 'ok'\)::boolean, false\) THEN\s*RAISE EXCEPTION 'admin_moderate_event_failed';/);
  assert.match(sql9, /jsonb_build_object\('event_id', v_report\.event_id, 'took_down_event', v_did_take_down\)/);
});

test("9. App code reserves single-use upload slot before client Storage upload", () => {
  const actions = fs.readFileSync(path.join(root, "src/app/event/[slug]/actions.ts"), "utf8");
  const form = fs.readFileSync(path.join(root, "src/components/registration-form/DynamicRegistrationForm.tsx"), "utf8");
  const storage = fs.readFileSync(path.join(root, "src/lib/supabase/storage.ts"), "utf8");
  const pubSection = fs.readFileSync(path.join(root, "src/components/public/PublicRegistrationSection.tsx"), "utf8");

  assert.match(actions, /export async function reserveParticipantUploadSlotAction\(/);
  assert.match(actions, /\.rpc\(\s*"reserve_participant_upload_slot"/);
  assert.match(form, /reserveParticipantUploadSlotAction\(/);
  assert.match(form, /uploadUuid:\s*reservedUploadUuid/);
  assert.match(storage, /explicitFolderUuid\?: string/);
  assert.match(pubSection, /\{\s*organizationId,\s*eventId,\s*eventSlug\s*\}/);
});
