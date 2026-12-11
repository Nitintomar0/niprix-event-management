import { ensureUniqueFieldKey } from "@/lib/registration-form/validation";
import type {
  RegistrationFieldConfig,
  RegistrationFieldType,
} from "@/types/registration-form";

export type FieldLibraryCategory =
  | "basic"
  | "contact"
  | "choice"
  | "additional";

export interface FieldTypeCatalogEntry {
  type: RegistrationFieldType;
  category: FieldLibraryCategory;
  label: string;
  description: string;
  defaultLabel: string;
  defaultPlaceholder: string;
  defaultOptions: string[];
}

export const FIELD_LIBRARY_CATEGORIES: Array<{
  key: FieldLibraryCategory;
  label: string;
}> = [
  { key: "basic", label: "Basic Information" },
  { key: "contact", label: "Contact Information" },
  { key: "choice", label: "Choice Fields" },
  { key: "additional", label: "Additional Information" },
];

export const FIELD_TYPE_CATALOG: FieldTypeCatalogEntry[] = [
  {
    type: "short_text",
    category: "basic",
    label: "Short Text",
    description: "Single-line text for names, titles, or short answers",
    defaultLabel: "Short Answer",
    defaultPlaceholder: "Enter your response",
    defaultOptions: [],
  },
  {
    type: "long_text",
    category: "basic",
    label: "Long Text",
    description: "Multiline textarea for bios, expectations, or notes",
    defaultLabel: "Additional Notes",
    defaultPlaceholder: "Write a detailed response...",
    defaultOptions: [],
  },
  {
    type: "number",
    category: "basic",
    label: "Number",
    description: "Numeric input with optional min/max validation",
    defaultLabel: "Number",
    defaultPlaceholder: "Enter a number",
    defaultOptions: [],
  },
  {
    type: "email",
    category: "contact",
    label: "Email",
    description: "Validated email input for attendee correspondence",
    defaultLabel: "Email Address",
    defaultPlaceholder: "you@example.com",
    defaultOptions: [],
  },
  {
    type: "phone",
    category: "contact",
    label: "Phone",
    description: "International phone input with format validation",
    defaultLabel: "Phone Number",
    defaultPlaceholder: "+91 98765 43210",
    defaultOptions: [],
  },
  {
    type: "dropdown",
    category: "choice",
    label: "Dropdown",
    description: "Single-select menu with custom configurable options",
    defaultLabel: "Select Option",
    defaultPlaceholder: "Choose an option",
    defaultOptions: ["Option 1", "Option 2"],
  },
  {
    type: "radio",
    category: "choice",
    label: "Radio",
    description: "Visible single-choice radio buttons",
    defaultLabel: "Single Choice",
    defaultPlaceholder: "",
    defaultOptions: ["Option A", "Option B"],
  },
  {
    type: "checkbox",
    category: "choice",
    label: "Checkbox",
    description: "Multiple-choice checkboxes (min 1 if required)",
    defaultLabel: "Select All That Apply",
    defaultPlaceholder: "",
    defaultOptions: ["Choice 1", "Choice 2"],
  },
  {
    type: "date",
    category: "additional",
    label: "Date",
    description: "Calendar date picker with valid date validation",
    defaultLabel: "Date",
    defaultPlaceholder: "",
    defaultOptions: [],
  },
  {
    type: "file",
    category: "additional",
    label: "File Upload",
    description: "Collect PDF documents, IDs, resumes, or images securely",
    defaultLabel: "Supporting Document",
    defaultPlaceholder: "",
    defaultOptions: [],
  },
];

export interface PresetFieldTemplate {
  key: string;
  label: string;
  fieldType: RegistrationFieldType;
  isRequired: boolean;
  placeholder: string;
  helperText: string;
  options: string[];
  min?: number | null;
  max?: number | null;
}

export const PRESET_FIELD_TEMPLATES: PresetFieldTemplate[] = [
  {
    key: "full_name",
    label: "Full Name",
    fieldType: "short_text",
    isRequired: true,
    placeholder: "Enter your full name",
    helperText: "",
    options: [],
  },
  {
    key: "email_address",
    label: "Email Address",
    fieldType: "email",
    isRequired: true,
    placeholder: "you@example.com",
    helperText: "Event updates and registration details will be sent here.",
    options: [],
  },
  {
    key: "phone_number",
    label: "Phone Number",
    fieldType: "phone",
    isRequired: true,
    placeholder: "+91 98765 43210",
    helperText: "Include your country code for international numbers.",
    options: [],
  },
  {
    key: "college_university",
    label: "College / University",
    fieldType: "short_text",
    isRequired: false,
    placeholder: "e.g. Indian Institute of Science",
    helperText: "",
    options: [],
  },
  {
    key: "course_branch",
    label: "Course / Branch",
    fieldType: "short_text",
    isRequired: false,
    placeholder: "e.g. B.Tech Computer Science",
    helperText: "",
    options: [],
  },
  {
    key: "year_of_study",
    label: "Year of Study",
    fieldType: "dropdown",
    isRequired: false,
    placeholder: "Select your current year",
    helperText: "",
    options: ["First Year", "Second Year", "Third Year", "Fourth Year"],
  },
  {
    key: "company",
    label: "Company",
    fieldType: "short_text",
    isRequired: false,
    placeholder: "Organization or employer name",
    helperText: "",
    options: [],
  },
  {
    key: "designation",
    label: "Designation",
    fieldType: "short_text",
    isRequired: false,
    placeholder: "e.g. Senior Product Engineer",
    helperText: "",
    options: [],
  },
  {
    key: "age",
    label: "Age",
    fieldType: "number",
    isRequired: false,
    placeholder: "e.g. 24",
    helperText: "",
    options: [],
    min: 1,
    max: 120,
  },
  {
    key: "gender",
    label: "Gender",
    fieldType: "radio",
    isRequired: false,
    placeholder: "",
    helperText: "",
    options: ["Female", "Male", "Non-binary", "Prefer not to say"],
  },
  {
    key: "address",
    label: "Address",
    fieldType: "long_text",
    isRequired: false,
    placeholder: "Street address, city, postal code",
    helperText: "",
    options: [],
  },
];

export function createClientFieldId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `fld-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createFieldFromType(
  fieldType: RegistrationFieldType,
  sortOrder: number,
  existingKeys: Iterable<string>
): RegistrationFieldConfig {
  const catalogItem =
    FIELD_TYPE_CATALOG.find((item) => item.type === fieldType) ??
    FIELD_TYPE_CATALOG[0];

  const label = catalogItem?.defaultLabel ?? "Custom Field";
  return {
    id: createClientFieldId(),
    fieldKey: ensureUniqueFieldKey(label, existingKeys),
    label,
    fieldType,
    isRequired: false,
    options: [...(catalogItem?.defaultOptions ?? [])],
    validationRules: {
      placeholder: catalogItem?.defaultPlaceholder ?? "",
      helperText: "",
      defaultValue: "",
      minLength: null,
      maxLength: null,
      min: null,
      max: null,
      allowedFileTypes:
        fieldType === "file"
          ? ["application/pdf", "image/jpeg", "image/png", "image/webp"]
          : null,
      maxFileSizeMb: fieldType === "file" ? 5 : null,
    },
    sortOrder,
    isEnabled: true,
    answerCount: 0,
  };
}

export function createFieldFromPreset(
  preset: PresetFieldTemplate,
  sortOrder: number,
  existingKeys: Iterable<string>
): RegistrationFieldConfig {
  return {
    id: createClientFieldId(),
    fieldKey: ensureUniqueFieldKey(preset.key, existingKeys),
    label: preset.label,
    fieldType: preset.fieldType,
    isRequired: preset.isRequired,
    options: [...preset.options],
    validationRules: {
      placeholder: preset.placeholder,
      helperText: preset.helperText,
      defaultValue: "",
      minLength: null,
      maxLength: null,
      min: preset.min ?? null,
      max: preset.max ?? null,
    },
    sortOrder,
    isEnabled: true,
    answerCount: 0,
  };
}

export function createDefaultRegistrationFields(): RegistrationFieldConfig[] {
  const starterKeys = ["full_name", "email_address", "phone_number"];
  return starterKeys.map((key, index) => {
    const preset = PRESET_FIELD_TEMPLATES.find((item) => item.key === key);
    if (!preset) {
      return createFieldFromType("short_text", index, []);
    }
    return createFieldFromPreset(preset, index, []);
  });
}
