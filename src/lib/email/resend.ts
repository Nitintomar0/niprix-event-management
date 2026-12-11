import { Resend } from "resend";

export interface RegistrationEmailPayload {
  toEmail: string;
  participantName: string;
  registrationCode: string;
  eventName: string;
  organizationName: string;
  ticketCategoryName: string;
  dateTimeLabel: string;
  venueLabel: string;
  confirmationUrl: string;
}

export type RegistrationEmailDispatchResult =
  | { status: "sent"; messageId: string | null }
  | { status: "not_configured"; reason: string }
  | { status: "failed"; error: string };

/**
 * Escapes HTML special characters to neutralize injection in email templates.
 */
export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const SIMPLE_EMAIL_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const NAMED_SENDER_REGEX = /^([^<>]{1,80})<\s*([^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)\s*>$/;

/**
 * Validates and normalizes `RESEND_FROM_EMAIL` supporting either a plain address
 * (`events@domain.com`) or named sender (`NIPRIX Events <events@domain.com>`).
 */
export function normalizeResendFromEmail(
  raw: string | undefined | null
): string | null {
  const trimmed = (raw ?? "")
    .replace(/[\r\n\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^['"]|['"]$/g, "")
    .trim();

  if (!trimmed) return null;

  if (SIMPLE_EMAIL_REGEX.test(trimmed)) {
    return trimmed;
  }

  const namedMatch = NAMED_SENDER_REGEX.exec(trimmed);
  if (namedMatch) {
    const displayName = (namedMatch[1] ?? "").replace(/["<>]/g, "").trim();
    const email = (namedMatch[2] ?? "").trim();
    if (SIMPLE_EMAIL_REGEX.test(email)) {
      return displayName ? `${displayName} <${email}>` : email;
    }
  }

  return null;
}

/**
 * Sanitizes Resend SDK / HTTP error messages before persistence so no API
 * keys, tokens, or multi-line stack traces enter database records.
 */
export function sanitizeEmailProviderError(raw: string | undefined | null): string {
  const cleaned = (raw ?? "")
    .replace(/re_[A-Za-z0-9_]+/g, "[redacted-key]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return "Email provider returned an unspecified delivery error.";
  }

  return cleaned.slice(0, 220);
}

export function isResendConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() &&
      normalizeResendFromEmail(process.env.RESEND_FROM_EMAIL)
  );
}

export function buildRegistrationConfirmationEmailHtml(
  payload: RegistrationEmailPayload
): string {
  const safeName = escapeEmailHtml(payload.participantName);
  const safeCode = escapeEmailHtml(payload.registrationCode);
  const safeEvent = escapeEmailHtml(payload.eventName);
  const safeOrg = escapeEmailHtml(payload.organizationName);
  const safeTicket = escapeEmailHtml(payload.ticketCategoryName);
  const safeDate = escapeEmailHtml(payload.dateTimeLabel);
  const safeVenue = escapeEmailHtml(payload.venueLabel);
  const safeUrl = escapeEmailHtml(payload.confirmationUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Registration Confirmed — ${safeEvent}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#10192A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF8F4;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E4E1DA;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#10192A 0%,#172338 55%,#273B66 100%);padding:28px 32px;color:#FFFFFF;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#CFD7F2;">
                NIPRIX EVENT MANAGEMENT
              </div>
              <h1 style="margin:10px 0 4px;font-size:24px;line-height:1.25;font-weight:600;color:#FFFFFF;">
                You&rsquo;re registered for ${safeEvent}
              </h1>
              <p style="margin:0;font-size:13px;color:#E6EAF7;">
                Hosted by ${safeOrg}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#10192A;">
                Hi ${safeName},
              </p>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475467;">
                Your complimentary registration is confirmed. Present your Registration ID below or open your pass link anytime.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF8F4;border:1px solid #E4E1DA;border-radius:12px;margin-bottom:24px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#667085;">
                      Registration ID
                    </div>
                    <div style="margin-top:4px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:18px;font-weight:700;color:#172338;">
                      ${safeCode}
                    </div>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;border-top:1px solid #E4E1DA;padding-top:14px;font-size:13px;">
                      <tr>
                        <td style="padding:4px 0;color:#667085;width:130px;">Pass Tier</td>
                        <td style="padding:4px 0;font-weight:600;color:#10192A;">${safeTicket} (Free)</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;color:#667085;">Date &amp; Time</td>
                        <td style="padding:4px 0;font-weight:600;color:#10192A;">${safeDate}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;color:#667085;">Location</td>
                        <td style="padding:4px 0;font-weight:600;color:#10192A;">${safeVenue}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 24px;">
                <tr>
                  <td style="background-color:#465BC5;border-radius:10px;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;">
                      View Confirmation Pass
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:12px;line-height:1.5;color:#667085;">
                Keep this email for check-in. If you did not submit this registration, please contact the event organizer directly.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#F5F2EB;border-top:1px solid #E4E1DA;font-size:11px;color:#667085;text-align:center;">
              NIPRIX Event Management · Automated Pass Confirmation
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildRegistrationConfirmationEmailText(
  payload: RegistrationEmailPayload
): string {
  return [
    `NIPRIX Event Management — Registration Confirmed`,
    ``,
    `Hi ${payload.participantName},`,
    `Your registration for ${payload.eventName} (hosted by ${payload.organizationName}) is confirmed.`,
    ``,
    `Registration ID: ${payload.registrationCode}`,
    `Pass Tier: ${payload.ticketCategoryName} (Free)`,
    `Date & Time: ${payload.dateTimeLabel}`,
    `Location: ${payload.venueLabel}`,
    ``,
    `View Confirmation Pass: ${payload.confirmationUrl}`,
  ].join("\n");
}

/**
 * Dispatches a confirmation email through Resend on the server only.
 * Never throws or rolls back a committed registration if email delivery fails.
 */
export async function sendRegistrationConfirmationEmail(
  payload: RegistrationEmailPayload
): Promise<RegistrationEmailDispatchResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = normalizeResendFromEmail(process.env.RESEND_FROM_EMAIL);

  if (!apiKey || !fromEmail) {
    return {
      status: "not_configured",
      reason:
        "Email service credentials (RESEND_API_KEY and valid RESEND_FROM_EMAIL) are not configured.",
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [payload.toEmail],
      subject: `Confirmed: ${payload.eventName} (${payload.registrationCode})`,
      html: buildRegistrationConfirmationEmailHtml(payload),
      text: buildRegistrationConfirmationEmailText(payload),
    });

    if (error) {
      return {
        status: "failed",
        error: sanitizeEmailProviderError(error.message),
      };
    }

    return {
      status: "sent",
      messageId: data?.id ?? null,
    };
  } catch (err) {
    return {
      status: "failed",
      error: sanitizeEmailProviderError(
        err instanceof Error
          ? err.message
          : "Unexpected error while sending confirmation email."
      ),
    };
  }
}
