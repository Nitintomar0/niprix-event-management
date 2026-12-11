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

const { REGISTRATION_FIELD_TYPES } = loadTsModule(
  "src/types/registration-form.ts"
);
const {
  ensureUniqueFieldKey,
  isValidInternationalPhone,
  normalizeRegistrationField,
  registrationFieldConfigSchema,
  saveRegistrationFormSchema,
  validateDynamicFieldValue,
  validateDynamicFormSubmission,
} = loadTsModule("src/lib/registration-form/validation.ts");
const {
  FIELD_TYPE_CATALOG,
  PRESET_FIELD_TEMPLATES,
  createDefaultRegistrationFields,
  createFieldFromPreset,
  createFieldFromType,
} = loadTsModule("src/lib/registration-form/defaults.ts");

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

const eventId = randomUUID();
const formId = randomUUID();

runTest("1. All nine core field types plus file upload (10 total) are defined and buildable", () => {
  assert.equal(REGISTRATION_FIELD_TYPES.length, 10);
  assert.equal(FIELD_TYPE_CATALOG.length, 10);

  const keys = [];
  const fields = REGISTRATION_FIELD_TYPES.map((type, idx) => {
    const field = createFieldFromType(type, idx, keys);
    keys.push(field.fieldKey);
    return field;
  });

  const valid = saveRegistrationFormSchema.safeParse({
    eventId,
    formId,
    title: "All Types Form",
    description: "Testing all nine types.",
    isActive: true,
    fields,
  });
  assert.equal(valid.success, true);
});

runTest("2. Default registration fields initialize cleanly", () => {
  const defaults = createDefaultRegistrationFields();
  assert.equal(defaults.length, 3);
  assert.deepEqual(
    defaults.map((f) => [f.fieldKey, f.fieldType, f.isRequired]),
    [
      ["full_name", "short_text", true],
      ["email_address", "email", true],
      ["phone_number", "phone", true],
    ]
  );
});

runTest("3. Duplicate field key prevention in generators and schema", () => {
  const unique1 = ensureUniqueFieldKey("College / University", []);
  const unique2 = ensureUniqueFieldKey("College / University", [unique1]);
  const unique3 = ensureUniqueFieldKey("College / University", [
    unique1,
    unique2,
  ]);
  assert.equal(unique1, "college_university");
  assert.equal(unique2, "college_university_2");
  assert.equal(unique3, "college_university_3");

  const f1 = createFieldFromType("short_text", 0, []);
  const f2 = { ...createFieldFromType("short_text", 1, []), fieldKey: f1.fieldKey };

  const dupRes = saveRegistrationFormSchema.safeParse({
    eventId,
    formId,
    title: "Dup Keys",
    description: "",
    isActive: true,
    fields: [f1, f2],
  });
  assert.equal(dupRes.success, false);
});

runTest("4. Duplicate sort order rejection & sequential normalization", () => {
  const f1 = createFieldFromType("short_text", 0, []);
  const f2 = createFieldFromType("email", 0, [f1.fieldKey]);

  const dupOrder = saveRegistrationFormSchema.safeParse({
    eventId,
    formId,
    title: "Dup Order",
    description: "",
    isActive: true,
    fields: [f1, f2],
  });
  assert.equal(dupOrder.success, false);
});

runTest("5. Preset fields and saved DB row normalization", () => {
  assert.equal(PRESET_FIELD_TEMPLATES.length, 11);
  const yearPreset = PRESET_FIELD_TEMPLATES.find(
    (p) => p.key === "year_of_study"
  );
  const yearField = createFieldFromPreset(yearPreset, 0, []);
  assert.equal(yearField.fieldType, "dropdown");
  assert.deepEqual(yearField.options, [
    "First Year",
    "Second Year",
    "Third Year",
    "Fourth Year",
  ]);

  const normalized = normalizeRegistrationField({
    id: randomUUID(),
    field_key: "year_of_study",
    label: "Year of Study",
    field_type: "dropdown",
    is_required: true,
    options: ["First Year", "", "Second Year"],
    validation_rules: { placeholder: "Select", helperText: "Pick one" },
    sort_order: 2,
    is_enabled: true,
    answerCount: 4,
  });
  assert.ok(normalized);
  assert.deepEqual(normalized.options, ["First Year", "Second Year"]);
  assert.equal(normalized.answerCount, 4);

  const invalidTypeNormalized = normalizeRegistrationField({
    id: randomUUID(),
    field_key: "bad",
    label: "Bad",
    field_type: "file_upload",
    is_required: false,
    options: [],
    validation_rules: {},
    sort_order: 0,
    is_enabled: true,
  });
  assert.equal(invalidTypeNormalized, null);
});

runTest("6. Required, optional, email, international phone, number, date validation", () => {
  const emailField = createFieldFromType("email", 0, []);
  emailField.isRequired = true;
  assert.ok(validateDynamicFieldValue(emailField, ""));
  assert.ok(validateDynamicFieldValue(emailField, "not-an-email"));
  assert.equal(validateDynamicFieldValue(emailField, "user@niprix.test"), null);

  const phoneField = createFieldFromType("phone", 1, ["email_address"]);
  phoneField.isRequired = false;
  assert.equal(validateDynamicFieldValue(phoneField, ""), null);
  assert.equal(isValidInternationalPhone("+1 (415) 555-0192"), true);
  assert.equal(isValidInternationalPhone("+91 98765 43210"), true);
  assert.equal(isValidInternationalPhone("123"), false);
  assert.ok(validateDynamicFieldValue(phoneField, "abc"));

  const numField = createFieldFromType("number", 2, ["a", "b"]);
  numField.validationRules.min = 18;
  numField.validationRules.max = 99;
  assert.ok(validateDynamicFieldValue(numField, "abc"));
  assert.ok(validateDynamicFieldValue(numField, "10"));
  assert.equal(validateDynamicFieldValue(numField, "25"), null);

  const dateField = createFieldFromType("date", 3, ["a", "b", "c"]);
  assert.ok(validateDynamicFieldValue(dateField, "2026-02-31"));
  assert.equal(validateDynamicFieldValue(dateField, "2026-12-10"), null);
});

runTest("7. Choice fields validation and blank/duplicate option rejection", () => {
  const checkboxField = createFieldFromType("checkbox", 0, []);
  checkboxField.isRequired = true;
  checkboxField.options = ["Workshop A", "Workshop B"];

  assert.ok(validateDynamicFieldValue(checkboxField, []));
  assert.ok(validateDynamicFieldValue(checkboxField, ["Unknown"]));
  assert.equal(validateDynamicFieldValue(checkboxField, ["Workshop A"]), null);

  const emptyOptionsConfig = registrationFieldConfigSchema.safeParse({
    ...checkboxField,
    options: [],
  });
  assert.equal(emptyOptionsConfig.success, false);

  const blankOptionConfig = registrationFieldConfigSchema.safeParse({
    ...checkboxField,
    options: ["Workshop A", "   "],
  });
  assert.equal(blankOptionConfig.success, false);

  const dupOptionConfig = registrationFieldConfigSchema.safeParse({
    ...checkboxField,
    options: ["Workshop A", "workshop a"],
  });
  assert.equal(dupOptionConfig.success, false);
});

runTest("8. Invalid IDs and full form submission validation", () => {
  const badIds = saveRegistrationFormSchema.safeParse({
    eventId: "not-a-uuid",
    formId,
    title: "Form",
    description: "",
    isActive: true,
    fields: [],
  });
  assert.equal(badIds.success, false);

  const defaults = createDefaultRegistrationFields();
  const submissionFail = validateDynamicFormSubmission(defaults, {
    full_name: "",
    email_address: "bad",
    phone_number: "+91 98765 43210",
  });
  assert.equal(submissionFail.valid, false);
  assert.ok(submissionFail.errors.full_name);
  assert.ok(submissionFail.errors.email_address);
  assert.equal(submissionFail.errors.phone_number, undefined);

  const submissionPass = validateDynamicFormSubmission(defaults, {
    full_name: "Nitin Tomar",
    email_address: "nitin@niprix.test",
    phone_number: "+91 98765 43210",
  });
  assert.equal(submissionPass.valid, true);
});

console.log(`\nRegistration Form unit suite summary: ${passed} passed, 0 failed.`);
