"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createParticipantUploadSignedUrl } from "@/lib/supabase/storage";
import { isUploadedFileAnswer } from "@/lib/registration-form/validation";
import {
  getParticipantDetailById,
  type ParticipantDetailResult,
} from "@/lib/participants/queries";

const uuidSchema = z.string().uuid("Invalid identifier.");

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

export type ParticipantFileSignedUrlResult =
  | { ok: true; signedUrl: string; fileName: string }
  | { ok: false; error: string };

/**
 * Generates a short-lived signed download URL for an uploaded participant form
 * attachment belonging strictly to the authenticated active organization.
 */
export async function getParticipantFileSignedUrlAction(input: {
  registrationId: string;
  answerId: string;
  scopedEventId?: string;
}): Promise<ParticipantFileSignedUrlResult> {
  if (
    !uuidSchema.safeParse(input.registrationId).success ||
    !uuidSchema.safeParse(input.answerId).success
  ) {
    return { ok: false, error: "Invalid attachment request." };
  }

  const detailRes = await getParticipantDetailById({
    registrationId: input.registrationId,
    scopedEventId: input.scopedEventId,
  });

  if (!detailRes.ok) {
    return {
      ok: false,
      error:
        detailRes.kind === "restricted"
          ? "Your organization workspace is currently restricted."
          : "You do not have permission to access this registration attachment.",
    };
  }

  const matchingAnswer = detailRes.participant.answers.find(
    (ans) => ans.id === input.answerId
  );

  if (
    !matchingAnswer ||
    matchingAnswer.fieldType !== "file" ||
    !isUploadedFileAnswer(matchingAnswer.answer)
  ) {
    return {
      ok: false,
      error: "Uploaded file attachment was not found on this registration.",
    };
  }

  const supabase = await createClient();
  const signedRes = await createParticipantUploadSignedUrl(
    supabase,
    detailRes.participant.eventId,
    matchingAnswer.answer.path,
    60
  );

  if (!signedRes.ok) {
    return { ok: false, error: signedRes.error };
  }

  return {
    ok: true,
    signedUrl: signedRes.signedUrl,
    fileName: matchingAnswer.answer.fileName,
  };
}
