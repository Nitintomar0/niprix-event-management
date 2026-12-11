export const REGISTRATION_FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "dropdown",
  "radio",
  "checkbox",
  "date",
  "file",
] as const;

export type RegistrationFieldType = (typeof REGISTRATION_FIELD_TYPES)[number];

export const ALLOWED_PARTICIPANT_FILE_MIMES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedParticipantFileMime =
  (typeof ALLOWED_PARTICIPANT_FILE_MIMES)[number];

export interface UploadedFileAnswer {
  path: string;
  fileName: string;
  mimeType: AllowedParticipantFileMime;
  sizeBytes: number;
}

export const CHOICE_FIELD_TYPES = ["dropdown", "radio", "checkbox"] as const;
export type ChoiceFieldType = (typeof CHOICE_FIELD_TYPES)[number];

export interface FieldValidationRules {
  placeholder: string;
  helperText: string;
  defaultValue: string;
  minLength?: number | null;
  maxLength?: number | null;
  min?: number | null;
  max?: number | null;
  allowedFileTypes?: AllowedParticipantFileMime[] | null;
  maxFileSizeMb?: number | null;
}

export interface RegistrationFieldConfig {
  id: string;
  fieldKey: string;
  label: string;
  fieldType: RegistrationFieldType;
  isRequired: boolean;
  options: string[];
  validationRules: FieldValidationRules;
  sortOrder: number;
  isEnabled: boolean;
  answerCount?: number;
}

export interface RegistrationFormDefinition {
  id: string;
  eventId: string;
  title: string;
  description: string;
  isActive: boolean;
  fields: RegistrationFieldConfig[];
}

export interface RegistrationFormEventContext {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  slug: string;
  category: string;
  dateLabel: string;
  timeLabel: string;
  eventMode: "online" | "offline";
  venueName: string | null;
  status: "draft" | "published" | "cancelled";
}

export type DynamicAnswerValue =
  | string
  | string[]
  | UploadedFileAnswer
  | null;
