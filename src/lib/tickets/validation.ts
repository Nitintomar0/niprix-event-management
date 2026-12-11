import { z } from "zod";
import {
  MAX_PG_INTEGER,
  isValidIanaTimeZone,
} from "@/lib/events/validation";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_TICKET_CATEGORIES_PER_EVENT = 25;
export const MAX_TICKET_NAME_LENGTH = 80;
export const MAX_TICKET_DESCRIPTION_LENGTH = 300;

export function normalizeTicketCategoryName(name: string): string {
  return name.trim().toLowerCase();
}

const optionalIsoDatetimeSchema = z
  .string()
  .trim()
  .datetime({ offset: true, message: "Invalid registration timestamp." })
  .nullable();

export const ticketCategoryInputSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    name: z
      .string()
      .trim()
      .min(1, "Category name is required.")
      .max(
        MAX_TICKET_NAME_LENGTH,
        `Category name must be ${MAX_TICKET_NAME_LENGTH} characters or fewer.`
      ),
    description: z
      .string()
      .trim()
      .max(
        MAX_TICKET_DESCRIPTION_LENGTH,
        `Description must be ${MAX_TICKET_DESCRIPTION_LENGTH} characters or fewer.`
      ),
    quantity: z
      .number({ message: "Quantity must be a valid whole number." })
      .int("Quantity must be a whole number (no decimals).")
      .min(1, "Quantity must be at least 1.")
      .max(
        MAX_PG_INTEGER,
        `Quantity must be ${MAX_PG_INTEGER.toLocaleString()} or fewer.`
      ),
    sortOrder: z.number().int().min(0).max(100),
    isActive: z.boolean(),
    registrationStartAt: optionalIsoDatetimeSchema,
    registrationEndAt: optionalIsoDatetimeSchema,
  })
  .superRefine((cat, ctx) => {
    if (
      cat.registrationStartAt &&
      cat.registrationEndAt &&
      new Date(cat.registrationEndAt) < new Date(cat.registrationStartAt)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationEndAt"],
        message: `Category "${cat.name}" closing time must be on or after its opening time.`,
      });
    }
  });

export const saveTicketsWorkspaceSchema = z
  .object({
    eventId: z.string().regex(UUID_REGEX, "Invalid event identifier."),
    timezone: z
      .string()
      .trim()
      .min(1, "Event timezone is required.")
      .refine(isValidIanaTimeZone, "Select a valid IANA timezone."),
    registrationStartAt: optionalIsoDatetimeSchema,
    registrationEndAt: optionalIsoDatetimeSchema,
    categories: z
      .array(ticketCategoryInputSchema)
      .max(
        MAX_TICKET_CATEGORIES_PER_EVENT,
        `Maximum ${MAX_TICKET_CATEGORIES_PER_EVENT} ticket categories allowed per event.`
      ),
  })
  .superRefine((data, ctx) => {
    if (
      data.registrationStartAt &&
      data.registrationEndAt &&
      new Date(data.registrationEndAt) <= new Date(data.registrationStartAt)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationEndAt"],
        message:
          "Registration closing date/time must be strictly after opening date/time.",
      });
    }

    const seenNames = new Set<string>();
    for (let i = 0; i < data.categories.length; i += 1) {
      const cat = data.categories[i];
      if (!cat) continue;
      const lower = normalizeTicketCategoryName(cat.name);
      if (seenNames.has(lower)) {
        ctx.addIssue({
          code: "custom",
          path: ["categories", i, "name"],
          message: `Duplicate ticket category name "${cat.name.trim()}". Names must be unique per event.`,
        });
      }
      seenNames.add(lower);
    }
  });

export type SaveTicketsWorkspacePayload = z.infer<
  typeof saveTicketsWorkspaceSchema
>;
