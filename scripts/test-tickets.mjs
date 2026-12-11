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
  isRegistrationWindowOpen,
  getEventCapacitySnapshot,
  getTicketCategoryAvailability,
  validateTicketAllocation,
  canAcceptRegistration,
} = loadTsModule("src/lib/tickets/capacity.ts");

const {
  saveTicketsWorkspaceSchema,
  ticketCategoryInputSchema,
  normalizeTicketCategoryName,
  MAX_TICKET_CATEGORIES_PER_EVENT,
} = loadTsModule("src/lib/tickets/validation.ts");

const {
  QUICK_ADD_TICKET_TEMPLATES,
  createTicketCategoryFromTemplate,
  createBlankTicketCategory,
} = loadTsModule("src/lib/tickets/defaults.ts");

const {
  wallClockToUtcIso,
  utcIsoToWallClock,
  MAX_PG_INTEGER,
} = loadTsModule("src/lib/events/validation.ts");

let passed = 0;

function runTest(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log("Running NIPRIX Part 9 Ticket Categories & Capacity unit checks...\n");

const EVENT_ID = randomUUID();

const baseEvent = {
  id: EVENT_ID,
  name: "NIPRIX Annual Summit",
  slug: "niprix-annual-summit",
  status: "published",
  registrationOpen: true,
  timezone: "Asia/Kolkata",
  startAt: "2027-06-15T04:30:00.000Z",
  endAt: "2027-06-15T12:30:00.000Z",
  registrationStartAt: "2027-05-01T00:00:00.000Z",
  registrationEndAt: "2027-06-14T18:29:00.000Z",
  maxCapacity: 100,
  nonCancelledRegistrations: 30,
};

function makeCategory(overrides = {}) {
  return {
    id: randomUUID(),
    eventId: EVENT_ID,
    name: "General",
    description: "Standard access pass",
    quantity: 50,
    sortOrder: 0,
    isActive: true,
    registrationStartAt: null,
    registrationEndAt: null,
    activeRegistrations: 10,
    totalRegistrations: 12,
    ...overrides,
  };
}

runTest("1. Quick-add templates only contain free pass definitions (General, Student Pass, VIP)", () => {
  assert.equal(QUICK_ADD_TICKET_TEMPLATES.length, 3);
  const names = QUICK_ADD_TICKET_TEMPLATES.map((t) => t.name);
  assert.deepEqual(names, ["General", "Student Pass", "VIP"]);

  const vipTemplate = QUICK_ADD_TICKET_TEMPLATES.find((t) => t.key === "vip");
  assert.ok(vipTemplate);
  const vip = createTicketCategoryFromTemplate(vipTemplate, EVENT_ID, 2, 25);
  assert.equal(vip.name, "VIP");
  assert.equal(vip.quantity, 25);
  assert.equal("price" in vip, false);
});

runTest("2. Schema rejects blank names, decimals, zero/negative quantities, and PG int overflow", () => {
  assert.equal(
    ticketCategoryInputSchema.safeParse({
      id: randomUUID(),
      name: "   ",
      description: "",
      quantity: 10,
      sortOrder: 0,
      isActive: true,
      registrationStartAt: null,
      registrationEndAt: null,
    }).success,
    false
  );

  assert.equal(
    ticketCategoryInputSchema.safeParse({
      id: randomUUID(),
      name: "General",
      description: "",
      quantity: 10.5,
      sortOrder: 0,
      isActive: true,
      registrationStartAt: null,
      registrationEndAt: null,
    }).success,
    false
  );

  assert.equal(
    ticketCategoryInputSchema.safeParse({
      id: randomUUID(),
      name: "General",
      description: "",
      quantity: 0,
      sortOrder: 0,
      isActive: true,
      registrationStartAt: null,
      registrationEndAt: null,
    }).success,
    false
  );

  assert.equal(
    ticketCategoryInputSchema.safeParse({
      id: randomUUID(),
      name: "General",
      description: "",
      quantity: MAX_PG_INTEGER + 1,
      sortOrder: 0,
      isActive: true,
      registrationStartAt: null,
      registrationEndAt: null,
    }).success,
    false
  );
});

runTest("3. Schema enforces case-insensitive unique category names & event registration window order", () => {
  const dupRes = saveTicketsWorkspaceSchema.safeParse({
    eventId: EVENT_ID,
    timezone: "Asia/Kolkata",
    registrationStartAt: "2027-05-01T00:00:00.000Z",
    registrationEndAt: "2027-06-01T00:00:00.000Z",
    categories: [
      {
        id: "tmp-1",
        name: "Student Pass",
        description: "",
        quantity: 20,
        sortOrder: 0,
        isActive: true,
        registrationStartAt: null,
        registrationEndAt: null,
      },
      {
        id: "tmp-2",
        name: "  STUDENT PASS ",
        description: "",
        quantity: 20,
        sortOrder: 1,
        isActive: true,
        registrationStartAt: null,
        registrationEndAt: null,
      },
    ],
  });
  assert.equal(dupRes.success, false);
  assert.equal(
    normalizeTicketCategoryName("  STUDENT PASS "),
    "student pass"
  );

  const invertedWindow = saveTicketsWorkspaceSchema.safeParse({
    eventId: EVENT_ID,
    timezone: "UTC",
    registrationStartAt: "2027-06-10T10:00:00.000Z",
    registrationEndAt: "2027-06-10T10:00:00.000Z",
    categories: [],
  });
  assert.equal(invertedWindow.success, false);
});

runTest("4. Event allocation validator blocks sum of active quantities exceeding max_capacity", () => {
  const res = validateTicketAllocation({
    maxCapacity: 100,
    nonCancelledEventRegistrations: 20,
    categories: [
      makeCategory({ name: "General", quantity: 70, activeRegistrations: 10 }),
      makeCategory({ name: "VIP", quantity: 35, activeRegistrations: 5 }),
    ],
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes("exceeds the event maximum capacity")));

  // Inactive category does not count toward active allocation sum
  const okWithInactive = validateTicketAllocation({
    maxCapacity: 100,
    nonCancelledEventRegistrations: 20,
    categories: [
      makeCategory({ name: "General", quantity: 70, activeRegistrations: 10 }),
      makeCategory({
        name: "Early Bird",
        quantity: 50,
        isActive: false,
        activeRegistrations: 10,
      }),
    ],
  });
  assert.equal(okWithInactive.valid, true);
  assert.equal(okWithInactive.totalAllocatedActive, 70);
  assert.equal(okWithInactive.remainingUnallocated, 30);
});

runTest("5. Validator prevents category quantity below active non-cancelled registrations & prevents lowering capacity below occupied", () => {
  const belowCategoryOccupied = validateTicketAllocation({
    maxCapacity: 100,
    nonCancelledEventRegistrations: 25,
    categories: [
      makeCategory({
        name: "General",
        quantity: 12,
        activeRegistrations: 15,
        totalRegistrations: 18,
      }),
    ],
  });
  assert.equal(belowCategoryOccupied.valid, false);
  assert.ok(
    belowCategoryOccupied.errors.some((e) =>
      e.includes("cannot be lower than its 15 existing active registration")
    )
  );

  const belowEventOccupied = validateTicketAllocation({
    maxCapacity: 25,
    nonCancelledEventRegistrations: 30,
    categories: [],
  });
  assert.equal(belowEventOccupied.valid, false);
  assert.ok(
    belowEventOccupied.errors.some((e) =>
      e.includes("cannot be lower than existing non-cancelled registrations (30)")
    )
  );
});

runTest("6. Category remaining seats are strictly bounded by event remaining seats", () => {
  const gen = makeCategory({
    name: "General",
    quantity: 60,
    activeRegistrations: 30, // raw category remaining = 30
  });
  const vip = makeCategory({
    name: "VIP",
    quantity: 40,
    activeRegistrations: 35, // raw category remaining = 5
  });

  const snapshot = getEventCapacitySnapshot(
    { ...baseEvent, maxCapacity: 100, nonCancelledRegistrations: 92 },
    [gen, vip],
    new Date("2027-05-15T12:00:00.000Z")
  );

  assert.equal(snapshot.remainingCapacity, 8);
  assert.equal(snapshot.totalAllocatedActive, 100);
  assert.equal(snapshot.unallocatedCapacity, 0);

  const genAvail = getTicketCategoryAvailability(gen, snapshot, {
    now: new Date("2027-05-15T12:00:00.000Z"),
  });
  // Raw category has 30 seats, but event only has 8 remaining -> capped at 8
  assert.equal(genAvail.remainingSeats, 8);
  assert.equal(genAvail.status, "open");

  const vipAvail = getTicketCategoryAvailability(vip, snapshot, {
    now: new Date("2027-05-15T12:00:00.000Z"),
  });
  // Raw category has 5 seats < event 8 remaining -> capped at 5
  assert.equal(vipAvail.remainingSeats, 5);
});

runTest("7. Cancelled registrations do NOT occupy seats (capacity reflects nonCancelled only)", () => {
  // Category had 15 total registrations, 5 cancelled => 10 occupied out of 12
  const cat = makeCategory({
    quantity: 12,
    activeRegistrations: 10,
    totalRegistrations: 15,
  });
  const snapshot = getEventCapacitySnapshot(
    { ...baseEvent, maxCapacity: 50, nonCancelledRegistrations: 10 },
    [cat],
    new Date("2027-05-15T12:00:00.000Z")
  );
  const avail = getTicketCategoryAvailability(cat, snapshot, {
    now: new Date("2027-05-15T12:00:00.000Z"),
  });
  assert.equal(avail.remainingSeats, 2);
  assert.equal(avail.status, "open");
});

runTest("8. Registration window timestamps enforce before-start, inside-window, and after-end boundaries", () => {
  const start = "2027-05-01T10:00:00.000Z";
  const end = "2027-05-10T10:00:00.000Z";

  assert.equal(
    isRegistrationWindowOpen({
      registrationStartAt: start,
      registrationEndAt: end,
      now: new Date("2027-05-01T09:59:59.000Z"),
    }).status,
    "not_started"
  );

  assert.equal(
    isRegistrationWindowOpen({
      registrationStartAt: start,
      registrationEndAt: end,
      now: new Date("2027-05-01T10:00:00.000Z"),
    }).status,
    "open"
  );

  assert.equal(
    isRegistrationWindowOpen({
      registrationStartAt: start,
      registrationEndAt: end,
      now: new Date("2027-05-10T10:00:01.000Z"),
    }).status,
    "closed"
  );

  // Category-level override narrows window relative to event window
  const catEarlyBird = makeCategory({
    registrationStartAt: "2027-05-01T00:00:00.000Z",
    registrationEndAt: "2027-05-05T00:00:00.000Z",
  });
  const snapshot = getEventCapacitySnapshot(
    baseEvent,
    [catEarlyBird],
    new Date("2027-05-06T00:00:00.000Z")
  );
  const avail = getTicketCategoryAvailability(catEarlyBird, snapshot, {
    now: new Date("2027-05-06T00:00:00.000Z"),
  });
  assert.equal(avail.status, "closed");
});

runTest("9. Timezone conversion converts IANA wall-clock timestamps accurately (Asia/Kolkata & America/New_York)", () => {
  const istUtc = wallClockToUtcIso("2027-05-01T14:30", "Asia/Kolkata");
  assert.equal(istUtc, "2027-05-01T09:00:00.000Z");
  assert.equal(utcIsoToWallClock(istUtc, "Asia/Kolkata"), "2027-05-01T14:30");

  // EDT in summer (UTC-4)
  const nyUtc = wallClockToUtcIso("2027-07-01T09:00", "America/New_York");
  assert.equal(nyUtc, "2027-07-01T13:00:00.000Z");
});

runTest("10. canAcceptRegistration rejects draft, registration_open=false, disabled, sold_out, and foreign-event categories", () => {
  const cat = makeCategory({ quantity: 20, activeRegistrations: 5 });
  const now = new Date("2027-05-15T12:00:00.000Z");

  assert.equal(
    canAcceptRegistration({
      event: baseEvent,
      category: cat,
      allCategoriesForSnapshot: [cat],
      now,
    }).allowed,
    true
  );

  assert.equal(
    canAcceptRegistration({
      event: { ...baseEvent, status: "draft" },
      category: cat,
      allCategoriesForSnapshot: [cat],
      now,
    }).status,
    "event_closed"
  );

  assert.equal(
    canAcceptRegistration({
      event: { ...baseEvent, registrationOpen: false },
      category: cat,
      allCategoriesForSnapshot: [cat],
      now,
    }).status,
    "event_closed"
  );

  assert.equal(
    canAcceptRegistration({
      event: baseEvent,
      category: { ...cat, isActive: false },
      allCategoriesForSnapshot: [cat],
      now,
    }).status,
    "disabled"
  );

  assert.equal(
    canAcceptRegistration({
      event: baseEvent,
      category: { ...cat, activeRegistrations: 20 },
      allCategoriesForSnapshot: [{ ...cat, activeRegistrations: 20 }],
      now,
    }).status,
    "sold_out"
  );

  // Cross-event category isolation
  assert.equal(
    canAcceptRegistration({
      event: baseEvent,
      category: { ...cat, eventId: randomUUID() },
      allCategoriesForSnapshot: [cat],
      now,
    }).allowed,
    false
  );
});

runTest("11. Category list max bound rejects > MAX_TICKET_CATEGORIES_PER_EVENT", () => {
  const tooMany = Array.from(
    { length: MAX_TICKET_CATEGORIES_PER_EVENT + 1 },
    (_, i) => ({
      id: `tmp-${i}`,
      name: `Tier ${i + 1}`,
      description: "",
      quantity: 1,
      sortOrder: i,
      isActive: true,
      registrationStartAt: null,
      registrationEndAt: null,
    })
  );
  const res = saveTicketsWorkspaceSchema.safeParse({
    eventId: EVENT_ID,
    timezone: "UTC",
    registrationStartAt: null,
    registrationEndAt: null,
    categories: tooMany,
  });
  assert.equal(res.success, false);
});

runTest("12. Client blank ticket helper generates free category defaults safely", () => {
  const custom = createBlankTicketCategory(EVENT_ID, 1, 30);
  assert.ok(custom.id.length > 0);
  assert.equal(custom.eventId, EVENT_ID);
  assert.equal(custom.quantity, 30);
  assert.equal(custom.isActive, true);
  assert.equal(custom.activeRegistrations, 0);
  assert.equal(custom.totalRegistrations, 0);
});

console.log(`\nTicket Categories & Capacity unit suite summary: ${passed} passed, 0 failed.`);
