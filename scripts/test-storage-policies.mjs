#!/usr/bin/env node

/**
 * NIPRIX Event Management — Supabase Storage Integration Test Suite
 *
 * Tests `niprix-event-media` Storage RLS policies end-to-end through the real
 * `@supabase/supabase-js` Storage SDK and Auth API (upload, list, move, remove,
 * and public HTTP GET download), avoiding direct SQL writes on `storage.objects`
 * and preserving Supabase's `protect_delete()` trigger.
 *
 * Usage:
 *   npm run test:storage
 */

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { deflateSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";

const BUCKET_ID = "niprix-event-media";

const REQUIRED_ENV_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NIPRIX_STORAGE_TEST_USER_A_EMAIL",
  "NIPRIX_STORAGE_TEST_USER_A_PASSWORD",
  "NIPRIX_STORAGE_TEST_USER_B_EMAIL",
  "NIPRIX_STORAGE_TEST_USER_B_PASSWORD",
];

/**
 * Loads local `.env.local` / `.env` files into `process.env` without overriding
 * variables already provided by the shell environment.
 */
function loadLocalEnvFiles() {
  const cwd = process.cwd();
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.join(cwd, filename);
    if (!fs.existsSync(filePath)) continue;

    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const normalized = trimmed.startsWith("export ")
        ? trimmed.slice("export ".length).trim()
        : trimmed;

      const eqIndex = normalized.indexOf("=");
      if (eqIndex <= 0) continue;

      const key = normalized.slice(0, eqIndex).trim();
      let value = normalized.slice(eqIndex + 1).trim();

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  }
}

/**
 * Computes IEEE 802.3 CRC-32 checksum for PNG chunk encoding.
 * @param {Buffer} data
 * @returns {number}
 */
function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Wraps a PNG chunk type and payload with length and CRC-32.
 * @param {string} type
 * @param {Buffer} payload
 * @returns {Buffer}
 */
function createPngChunk(type, payload) {
  const typeBuffer = Buffer.from(type, "ascii");
  const lengthBuffer = Buffer.alloc(4);
  lengthBuffer.writeUInt32BE(payload.length, 0);

  const crcInput = Buffer.concat([typeBuffer, payload]);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lengthBuffer, typeBuffer, payload, crcBuffer]);
}

/**
 * Generates a valid 1x1 RGBA PNG image in memory for `image/png` uploads.
 * @returns {Buffer}
 */
function createTinyPngBuffer() {
  const signature = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0); // width = 1
  ihdr.writeUInt32BE(1, 4); // height = 1
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Single pixel row: filter byte (0) + RGBA (23, 35, 56, 255)
  const scanline = Buffer.from([0x00, 0x17, 0x23, 0x38, 0xff]);
  const idat = deflateSync(scanline);

  return Buffer.concat([
    signature,
    createPngChunk("IHDR", ihdr),
    createPngChunk("IDAT", idat),
    createPngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function createAnonClient(url, key) {
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function splitObjectPath(objectPath) {
  const lastSlash = objectPath.lastIndexOf("/");
  if (lastSlash === -1) {
    return { folder: "", fileName: objectPath };
  }
  return {
    folder: objectPath.slice(0, lastSlash),
    fileName: objectPath.slice(lastSlash + 1),
  };
}

async function listFolder(client, folder) {
  const { data, error } = await client.storage.from(BUCKET_ID).list(folder, {
    limit: 100,
  });
  return { data: data ?? [], error };
}

async function objectExistsInFolder(client, objectPath) {
  const { folder, fileName } = splitObjectPath(objectPath);
  const { data, error } = await listFolder(client, folder);
  if (error) {
    throw new Error(
      `Failed to verify folder "${folder}" while checking "${fileName}": ${error.message}`
    );
  }
  return data.some((entry) => entry.name === fileName);
}

function assertCondition(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function createTempEvent(client, orgId, label, runId) {
  const now = Date.now();
  const startAt = new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
  const endAt = new Date(now + 8 * 24 * 60 * 60 * 1000).toISOString();
  const slug = `storage-test-${label}-${runId}`.toLowerCase();

  const { data, error } = await client
    .from("events")
    .insert({
      organization_id: orgId,
      name: `NIPRIX Storage Test ${label.toUpperCase()} (${runId})`,
      slug,
      category: "Conference",
      start_at: startAt,
      end_at: endAt,
      event_mode: "online",
      organizer_name: "NIPRIX QA Runner",
      organizer_email: `qa-${label}@niprix-test.local`,
      max_capacity: 50,
    })
    .select("id")
    .single();

  if (error || !data?.id) {
    throw new Error(
      `Failed to create temporary event for Org ${label.toUpperCase()}: ${error?.message ?? "missing id"}`
    );
  }

  return data.id;
}

async function main() {
  loadLocalEnvFiles();

  const missingVars = REQUIRED_ENV_VARS.filter(
    (name) => !process.env[name] || !process.env[name].trim()
  );

  if (missingVars.length > 0) {
    console.error("Missing required environment variables for Storage tests:");
    for (const name of missingVars) {
      console.error(`  - ${name}`);
    }
    console.error(
      "\nSee docs/STORAGE_SETUP.md for local test account and environment setup."
    );
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL.trim();
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.trim();
  const emailA = process.env.NIPRIX_STORAGE_TEST_USER_A_EMAIL.trim();
  const passwordA = process.env.NIPRIX_STORAGE_TEST_USER_A_PASSWORD;
  const emailB = process.env.NIPRIX_STORAGE_TEST_USER_B_EMAIL.trim();
  const passwordB = process.env.NIPRIX_STORAGE_TEST_USER_B_PASSWORD;

  const clientA = createAnonClient(supabaseUrl, supabaseKey);
  const clientB = createAnonClient(supabaseUrl, supabaseKey);
  const anonClient = createAnonClient(supabaseUrl, supabaseKey);

  const pngBytes = createTinyPngBuffer();
  const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`;

  const cleanupPathsA = new Set();
  const cleanupPathsB = new Set();
  let eventAId = null;
  let eventBId = null;

  let passed = 0;
  let failed = 0;

  async function runTest(name, fn) {
    try {
      await fn();
      passed += 1;
      console.log(`PASS  ${name}`);
    } catch (err) {
      failed += 1;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`FAIL  ${name}\n      -> ${msg}`);
    }
  }

  try {
    console.log(
      `NIPRIX Event Management — Storage SDK Integration Suite (bucket: ${BUCKET_ID})`
    );
    console.log("Authenticating Owner A and Owner B test accounts...");

    const signInA = await clientA.auth.signInWithPassword({
      email: emailA,
      password: passwordA,
    });
    if (signInA.error || !signInA.data.user) {
      throw new Error(
        `Owner A sign-in failed: ${signInA.error?.message ?? "no user returned"}`
      );
    }

    const signInB = await clientB.auth.signInWithPassword({
      email: emailB,
      password: passwordB,
    });
    if (signInB.error || !signInB.data.user) {
      throw new Error(
        `Owner B sign-in failed: ${signInB.error?.message ?? "no user returned"}`
      );
    }

    assertCondition(
      signInA.data.user.id !== signInB.data.user.id,
      "Test User A and Test User B must be two distinct Supabase Auth accounts."
    );

    const { data: orgA, error: orgAError } = await clientA
      .from("organizations")
      .select("id, organization_name, status")
      .single();

    if (orgAError || !orgA?.id) {
      throw new Error(
        `Unable to load Owner A organization: ${orgAError?.message ?? "not found"}`
      );
    }
    assertCondition(
      orgA.status === "active",
      `Owner A organization must have status "active" (found "${orgA.status}").`
    );

    const { data: orgB, error: orgBError } = await clientB
      .from("organizations")
      .select("id, organization_name, status")
      .single();

    if (orgBError || !orgB?.id) {
      throw new Error(
        `Unable to load Owner B organization: ${orgBError?.message ?? "not found"}`
      );
    }
    assertCondition(
      orgB.status === "active",
      `Owner B organization must have status "active" (found "${orgB.status}").`
    );
    assertCondition(
      orgA.id !== orgB.id,
      "Owner A and Owner B must belong to separate organizations."
    );

    eventAId = await createTempEvent(clientA, orgA.id, "a", runId);
    eventBId = await createTempEvent(clientB, orgB.id, "b", runId);
    const missingEventId = randomUUID();

    console.log(
      `Fixtures ready: orgA=${orgA.id}, orgB=${orgB.id}, eventA=${eventAId}, eventB=${eventBId}\n`
    );

    const brandingPathA = `organizations/${orgA.id}/branding/logo-${runId}.png`;
    const movedBrandingPathA = `organizations/${orgA.id}/branding/logo-moved-${runId}.png`;
    const bannerPathA = `organizations/${orgA.id}/events/${eventAId}/banner-${runId}.png`;
    const brandingPathB = `organizations/${orgB.id}/branding/logo-${runId}.png`;

    // 1. Owner A can upload branding image (+ Public HTTP GET smoke verification)
    await runTest(
      "1. Owner A can upload branding image & download via public URL HTTP GET",
      async () => {
        const { data, error } = await clientA.storage
          .from(BUCKET_ID)
          .upload(brandingPathA, pngBytes, {
            contentType: "image/png",
            upsert: false,
          });
        assertCondition(!error, `Upload error: ${error?.message}`);
        assertCondition(
          data?.path === brandingPathA,
          `Unexpected path: ${data?.path}`
        );
        cleanupPathsA.add(brandingPathA);

        const { data: urlData } = anonClient.storage
          .from(BUCKET_ID)
          .getPublicUrl(brandingPathA);
        assertCondition(
          Boolean(urlData?.publicUrl),
          "Failed to generate public URL"
        );

        const response = await fetch(urlData.publicUrl);
        assertCondition(
          response.ok,
          `Public HTTP GET failed with status ${response.status}`
        );
        const downloaded = Buffer.from(await response.arrayBuffer());
        assertCondition(
          downloaded.equals(pngBytes),
          "Downloaded bytes did not match uploaded PNG"
        );
      }
    );

    // 2. Owner A can upload a banner to an event they own
    await runTest(
      "2. Owner A can upload a banner to an event they own",
      async () => {
        const { data, error } = await clientA.storage
          .from(BUCKET_ID)
          .upload(bannerPathA, pngBytes, {
            contentType: "image/png",
            upsert: false,
          });
        assertCondition(!error, `Upload error: ${error?.message}`);
        assertCondition(
          data?.path === bannerPathA,
          `Unexpected path: ${data?.path}`
        );
        cleanupPathsA.add(bannerPathA);
      }
    );

    // 3. Owner B can upload their own image
    await runTest("3. Owner B can upload their own branding image", async () => {
      const { data, error } = await clientB.storage
        .from(BUCKET_ID)
        .upload(brandingPathB, pngBytes, {
          contentType: "image/png",
          upsert: false,
        });
      assertCondition(!error, `Upload error: ${error?.message}`);
      assertCondition(
        data?.path === brandingPathB,
        `Unexpected path: ${data?.path}`
      );
      cleanupPathsB.add(brandingPathB);
    });

    // 4. Anonymous visitor cannot upload
    await runTest("4. Anonymous visitor cannot upload", async () => {
      const anonPath = `organizations/${orgA.id}/branding/anon-blocked-${runId}.png`;
      const { error } = await anonClient.storage
        .from(BUCKET_ID)
        .upload(anonPath, pngBytes, {
          contentType: "image/png",
          upsert: false,
        });
      assertCondition(Boolean(error), "Expected anonymous upload to fail");

      const exists = await objectExistsInFolder(clientA, anonPath);
      assertCondition(!exists, "Unintended file exists after blocked anon upload");
    });

    // 5. Owner A cannot upload to Owner B's organization folder
    await runTest(
      "5. Owner A cannot upload to Owner B's organization folder",
      async () => {
        const crossOrgPath = `organizations/${orgB.id}/branding/hijack-${runId}.png`;
        const { error } = await clientA.storage
          .from(BUCKET_ID)
          .upload(crossOrgPath, pngBytes, {
            contentType: "image/png",
            upsert: false,
          });
        assertCondition(Boolean(error), "Expected cross-org upload to fail");

        const exists = await objectExistsInFolder(clientB, crossOrgPath);
        assertCondition(
          !exists,
          "Unintended file exists in Owner B folder after blocked upload"
        );
      }
    );

    // 6. Owner A cannot upload to a nonexistent event ID
    await runTest(
      "6. Owner A cannot upload to a nonexistent event ID",
      async () => {
        const missingEvtPath = `organizations/${orgA.id}/events/${missingEventId}/banner-${runId}.png`;
        const { error } = await clientA.storage
          .from(BUCKET_ID)
          .upload(missingEvtPath, pngBytes, {
            contentType: "image/png",
            upsert: false,
          });
        assertCondition(
          Boolean(error),
          "Expected upload to nonexistent event ID to fail"
        );

        const exists = await objectExistsInFolder(clientA, missingEvtPath);
        assertCondition(
          !exists,
          "Unintended file exists for nonexistent event ID"
        );
      }
    );

    // 7. Owner A cannot upload using Owner B's event ID
    await runTest(
      "7. Owner A cannot upload using Owner B's event ID",
      async () => {
        const otherEvtPath = `organizations/${orgA.id}/events/${eventBId}/banner-${runId}.png`;
        const { error } = await clientA.storage
          .from(BUCKET_ID)
          .upload(otherEvtPath, pngBytes, {
            contentType: "image/png",
            upsert: false,
          });
        assertCondition(
          Boolean(error),
          "Expected upload referencing Owner B's event ID to fail"
        );

        const exists = await objectExistsInFolder(clientA, otherEvtPath);
        assertCondition(
          !exists,
          "Unintended file exists referencing Owner B's event ID"
        );
      }
    );

    // 8. Owner A can list their own files
    await runTest("8. Owner A can list their own files", async () => {
      const hasBranding = await objectExistsInFolder(clientA, brandingPathA);
      const hasBanner = await objectExistsInFolder(clientA, bannerPathA);
      assertCondition(hasBranding, "Owner A could not list own branding file");
      assertCondition(hasBanner, "Owner A could not list own event banner");
    });

    // 9. Owner A cannot list Owner B's private objects through authenticated listing
    await runTest(
      "9. Owner A cannot list Owner B's objects through authenticated listing",
      async () => {
        const { folder, fileName } = splitObjectPath(brandingPathB);
        const { data, error } = await listFolder(clientA, folder);
        if (!error) {
          const leaked = data.some((item) => item.name === fileName);
          assertCondition(
            !leaked,
            "Owner A was able to list Owner B's object in Storage API"
          );
        }
      }
    );

    // 10. Owner A can update/move their own file
    await runTest("10. Owner A can move their own file", async () => {
      const { error } = await clientA.storage
        .from(BUCKET_ID)
        .move(brandingPathA, movedBrandingPathA);
      assertCondition(!error, `Move error: ${error?.message}`);

      cleanupPathsA.delete(brandingPathA);
      cleanupPathsA.add(movedBrandingPathA);

      const oldExists = await objectExistsInFolder(clientA, brandingPathA);
      const newExists = await objectExistsInFolder(clientA, movedBrandingPathA);
      assertCondition(!oldExists, "Source object still exists after move()");
      assertCondition(newExists, "Destination object missing after move()");
    });

    // 11. Owner A cannot move a file into Owner B's folder
    await runTest(
      "11. Owner A cannot move a file into Owner B's folder",
      async () => {
        const crossMoveTarget = `organizations/${orgB.id}/branding/moved-hijack-${runId}.png`;
        const { error } = await clientA.storage
          .from(BUCKET_ID)
          .move(movedBrandingPathA, crossMoveTarget);
        assertCondition(
          Boolean(error),
          "Expected cross-organization move() to fail"
        );

        const stillInA = await objectExistsInFolder(
          clientA,
          movedBrandingPathA
        );
        const leakedToB = await objectExistsInFolder(clientB, crossMoveTarget);
        assertCondition(
          stillInA,
          "Owner A source object unexpectedly disappeared after blocked move()"
        );
        assertCondition(
          !leakedToB,
          "Unintended file created in Owner B folder after blocked move()"
        );
      }
    );

    // 12. Anonymous visitor cannot delete Owner A's object
    await runTest(
      "12. Anonymous visitor cannot delete Owner A's object",
      async () => {
        const { data, error } = await anonClient.storage
          .from(BUCKET_ID)
          .remove([movedBrandingPathA]);

        if (!error) {
          const removedList = data ?? [];
          assertCondition(
            removedList.length === 0,
            "Anonymous remove() reported deleted object(s)"
          );
        }

        const stillExists = await objectExistsInFolder(
          clientA,
          movedBrandingPathA
        );
        assertCondition(
          stillExists,
          "Owner A's object was deleted by anonymous visitor"
        );
      }
    );

    // 13. Owner A can delete their own object through Storage API
    await runTest(
      "13. Owner A can delete their own object through Storage API",
      async () => {
        const { data, error } = await clientA.storage
          .from(BUCKET_ID)
          .remove([movedBrandingPathA]);
        assertCondition(!error, `Remove error: ${error?.message}`);
        assertCondition(
          Array.isArray(data) && data.length === 1,
          `Expected remove() to confirm 1 deleted object, got ${Array.isArray(data) ? data.length : typeof data}`
        );
        cleanupPathsA.delete(movedBrandingPathA);

        const stillExists = await objectExistsInFolder(
          clientA,
          movedBrandingPathA
        );
        assertCondition(!stillExists, "Object still exists after remove()");
      }
    );

    // 14. Owner A cannot delete Owner B's object
    await runTest("14. Owner A cannot delete Owner B's object", async () => {
      const { data, error } = await clientA.storage
        .from(BUCKET_ID)
        .remove([brandingPathB]);

      if (!error) {
        const removedList = data ?? [];
        assertCondition(
          removedList.length === 0,
          "Cross-org remove() reported deleted object(s)"
        );
      }

      const stillExistsInB = await objectExistsInFolder(
        clientB,
        brandingPathB
      );
      assertCondition(
        stillExistsInB,
        "Owner A was able to delete Owner B's object"
      );
    });
  } finally {
    console.log("\nCleaning up temporary Storage objects and test events...");

    if (cleanupPathsA.size > 0) {
      const { error } = await clientA.storage
        .from(BUCKET_ID)
        .remove([...cleanupPathsA]);
      if (error) {
        console.warn(`Cleanup warning (Org A storage): ${error.message}`);
      }
    }

    if (cleanupPathsB.size > 0) {
      const { error } = await clientB.storage
        .from(BUCKET_ID)
        .remove([...cleanupPathsB]);
      if (error) {
        console.warn(`Cleanup warning (Org B storage): ${error.message}`);
      }
    }

    if (eventAId) {
      const { error } = await clientA
        .from("events")
        .delete()
        .eq("id", eventAId);
      if (error) {
        console.warn(`Cleanup warning (Org A event): ${error.message}`);
      }
    }

    if (eventBId) {
      const { error } = await clientB
        .from("events")
        .delete()
        .eq("id", eventBId);
      if (error) {
        console.warn(`Cleanup warning (Org B event): ${error.message}`);
      }
    }

    await clientA.auth.signOut().catch(() => {});
    await clientB.auth.signOut().catch(() => {});
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`Fatal error in Storage test suite: ${msg}`);
  process.exit(1);
});
