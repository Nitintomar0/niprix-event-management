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
      if (fs.existsSync(path.join(target, "index.ts"))) {
        return loadTsModule(path.join(target, "index.ts"));
      }
    }
    if (specifier.startsWith(".")) {
      const base = path.dirname(resolved);
      const target = path.resolve(base, specifier);
      if (fs.existsSync(`${target}.ts`)) return loadTsModule(`${target}.ts`);
      if (fs.existsSync(target)) return loadTsModule(target);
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
  saveLandingPageSchema,
  builderSectionSchema,
  builderThemeSchema,
  extractMediaPathsFromPageData,
  getContrastRatio,
  getReadableForeground,
  isSafeHttpUrl,
  isValidHexColor,
  normalizeBuilderSection,
  normalizeBuilderTheme,
} = loadTsModule("src/lib/page-builder/validation.ts");

const {
  createDefaultInitialSections,
  createDefaultThemeConfig,
} = loadTsModule("src/lib/page-builder/defaults.ts");

const { isValidEventMediaPathForOwner } = loadTsModule(
  "src/lib/supabase/storage.ts"
);

let passed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}`);
    throw error;
  }
}

const orgId = randomUUID();
const otherOrgId = randomUUID();
const eventId = randomUUID();
const otherEventId = randomUUID();
const pageId = randomUUID();

const sampleEvent = {
  name: "NIPRIX Engineering Forum",
  description: "Annual architecture & product summit.",
  eventMode: "offline",
  venueName: "BIEC Hall 2",
  venueAddress: "Tumkur Road, Bengaluru",
  organizerName: "NIPRIX Events",
  organizerEmail: "events@niprix.test",
  organizerPhone: "+91 98765 43210",
  eventBannerPath: `organizations/${orgId}/events/${eventId}/banner-initial.webp`,
};

runTest("1. Default template & 7 required sections initialize cleanly", () => {
  const theme = createDefaultThemeConfig(sampleEvent);
  const sections = createDefaultInitialSections(sampleEvent);

  assert.equal(theme.bannerPath, sampleEvent.eventBannerPath);
  assert.equal(sections.length, 7);
  assert.deepEqual(
    sections.map((s) => s.sectionType),
    ["about", "schedule", "speakers", "sponsors", "venue", "faqs", "contact"]
  );
  assert.deepEqual(
    sections.map((s) => s.sortOrder),
    [0, 1, 2, 3, 4, 5, 6]
  );

  const venueSection = sections.find((s) => s.sectionType === "venue");
  assert.equal(venueSection?.content.venueName, "BIEC Hall 2");
  const contactSection = sections.find((s) => s.sectionType === "contact");
  assert.equal(contactSection?.content.email, "events@niprix.test");
});

runTest("2. Appearance hex color, font, and contrast validation", () => {
  assert.equal(isValidHexColor("#172338"), true);
  assert.equal(isValidHexColor("#FFF"), false);
  assert.equal(isValidHexColor("rgb(0,0,0)"), false);

  const badTheme = builderThemeSchema.safeParse({
    primaryColor: "navy",
    accentColor: "#465BC5",
    backgroundColor: "#FAF8F4",
    textColor: "#10192A",
    fontFamily: "comic-sans",
    heroHeading: "Summit",
    heroDescription: "Desc",
    bannerPath: null,
  });
  assert.equal(badTheme.success, false);

  const ratio = getContrastRatio("#FAF8F4", "#10192A");
  assert.ok(ratio > 10, `Expected high contrast ratio, got ${ratio}`);
  assert.equal(getReadableForeground("#10192A"), "#FAF8F4");
  assert.equal(getReadableForeground("#FAF8F4"), "#10192A");
});

runTest("3. Safe URL rejection for XSS schemes (javascript:, data:)", () => {
  assert.equal(isSafeHttpUrl(""), true);
  assert.equal(isSafeHttpUrl("https://niprix.example.com/map"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,<script>alert(1)</script>"), false);

  const badSpeaker = builderSectionSchema.safeParse({
    id: randomUUID(),
    sectionType: "speakers",
    title: "Speakers",
    sortOrder: 0,
    isVisible: true,
    content: {
      subtitle: "Guest speakers",
      items: [
        {
          id: "sp-1",
          name: "Ananya",
          role: "Architect",
          bio: "Systems engineer",
          imagePath: null,
          profileUrl: "javascript:alert(1)",
        },
      ],
    },
  });
  assert.equal(badSpeaker.success, false);
});

runTest("4. Complete saveLandingPageSchema validation & section ordering", () => {
  const sections = createDefaultInitialSections(sampleEvent);
  const theme = createDefaultThemeConfig(sampleEvent);

  const validSave = saveLandingPageSchema.safeParse({
    eventId,
    pageId,
    templateKey: "niprix-modern",
    heading: "NIPRIX Engineering Forum",
    description: "Join product leaders and engineers.",
    highlights: ["Keynote sessions", "Hands-on workshops"],
    theme,
    sections,
  });
  assert.equal(validSave.success, true);

  const emptyHeading = saveLandingPageSchema.safeParse({
    eventId,
    pageId,
    templateKey: "niprix-modern",
    heading: " ",
    description: "",
    highlights: [],
    theme,
    sections,
  });
  assert.equal(emptyHeading.success, false);

  const normalizedTheme = normalizeBuilderTheme(
    { primaryColor: "bad", fontFamily: "instrument-serif", bannerPath: null },
    sampleEvent
  );
  assert.equal(normalizedTheme.primaryColor, "#172338");
  assert.equal(normalizedTheme.fontFamily, "instrument-serif");
  assert.equal(normalizedTheme.bannerPath, null);

  const normalizedUnknown = normalizeBuilderSection({
    id: randomUUID(),
    section_type: "unknown_type",
    title: "Invalid",
    sort_order: 0,
    is_visible: true,
    content: {},
  });
  assert.equal(normalizedUnknown, null);
});

runTest("5. Event media path extraction & strict ownership validation", () => {
  const bannerPath = `organizations/${orgId}/events/${eventId}/page-banner-1.webp`;
  const speakerPath = `organizations/${orgId}/events/${eventId}/section-image-2.png`;
  const sponsorPath = `organizations/${orgId}/events/${eventId}/section-image-3.jpg`;
  const venuePath = `organizations/${orgId}/events/${eventId}/section-image-4.webp`;

  const sections = createDefaultInitialSections(sampleEvent).map((sec) => {
    if (sec.sectionType === "speakers") {
      return {
        ...sec,
        content: {
          ...sec.content,
          items: [
            {
              id: "sp-1",
              name: "Rohan",
              role: "Lead",
              bio: "",
              imagePath: speakerPath,
              profileUrl: "",
            },
          ],
        },
      };
    }
    if (sec.sectionType === "sponsors") {
      return {
        ...sec,
        content: {
          ...sec.content,
          items: [
            {
              id: "sn-1",
              name: "Acme",
              tier: "Gold",
              logoPath: sponsorPath,
              websiteUrl: "",
            },
          ],
        },
      };
    }
    if (sec.sectionType === "venue") {
      return {
        ...sec,
        content: { ...sec.content, imagePath: venuePath },
      };
    }
    return sec;
  });

  const extracted = extractMediaPathsFromPageData({ bannerPath }, sections);
  assert.deepEqual(
    extracted.sort(),
    [bannerPath, speakerPath, sponsorPath, venuePath].sort()
  );

  assert.equal(isValidEventMediaPathForOwner(bannerPath, orgId, eventId), true);
  assert.equal(
    isValidEventMediaPathForOwner(
      `organizations/${otherOrgId}/events/${eventId}/hack.png`,
      orgId,
      eventId
    ),
    false
  );
  assert.equal(
    isValidEventMediaPathForOwner(
      `organizations/${orgId}/events/${otherEventId}/hack.png`,
      orgId,
      eventId
    ),
    false
  );
  assert.equal(
    isValidEventMediaPathForOwner(
      `organizations/${orgId}/events/${eventId}/nested/hack.png`,
      orgId,
      eventId
    ),
    false
  );
  assert.equal(
    isValidEventMediaPathForOwner(
      `organizations/${orgId}/events/${eventId}/../branding/logo.png`,
      orgId,
      eventId
    ),
    false
  );
});

console.log(`\nPage Builder unit suite summary: ${passed} passed, 0 failed.`);
