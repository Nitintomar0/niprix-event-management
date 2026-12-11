"use server";

import {
  getParticipantDetailById,
  type ParticipantDetailResult,
} from "@/lib/participants/queries";

/**
 * Loads full sanitized registration identity, ticket metadata, email delivery
 * status, and saved historical answer snapshots for an owned participant.
 */
export async function getParticipantDetailAction(input: {
  registrationId: string;
  scopedEventId?: string;
}): Promise<ParticipantDetailResult> {
  return getParticipantDetailById(input);
}
