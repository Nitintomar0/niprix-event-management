import type { TicketCategoryRecord } from "@/types/tickets";

export interface TicketCategoryTemplate {
  key: string;
  name: string;
  description: string;
  defaultQuantity: number;
}

export const QUICK_ADD_TICKET_TEMPLATES: TicketCategoryTemplate[] = [
  {
    key: "general",
    name: "General",
    description: "Standard complimentary admission for general attendees.",
    defaultQuantity: 50,
  },
  {
    key: "student-pass",
    name: "Student Pass",
    description: "Complimentary pass reserved for verified students and learners.",
    defaultQuantity: 25,
  },
  {
    key: "vip",
    name: "VIP",
    description: "Priority seating and executive guest pass (complimentary).",
    defaultQuantity: 15,
  },
];

export function createClientTicketId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createTicketCategoryFromTemplate(
  template: TicketCategoryTemplate,
  eventId: string,
  sortOrder: number,
  suggestedQuantity: number
): TicketCategoryRecord {
  return {
    id: createClientTicketId(),
    eventId,
    name: template.name,
    description: template.description,
    quantity: Math.max(1, suggestedQuantity),
    sortOrder,
    isActive: true,
    registrationStartAt: null,
    registrationEndAt: null,
    activeRegistrations: 0,
    totalRegistrations: 0,
  };
}

export function createBlankTicketCategory(
  eventId: string,
  sortOrder: number,
  suggestedQuantity = 25
): TicketCategoryRecord {
  return {
    id: createClientTicketId(),
    eventId,
    name: "",
    description: "",
    quantity: Math.max(1, suggestedQuantity),
    sortOrder,
    isActive: true,
    registrationStartAt: null,
    registrationEndAt: null,
    activeRegistrations: 0,
    totalRegistrations: 0,
  };
}
