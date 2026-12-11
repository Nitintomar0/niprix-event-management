import QRCode from "qrcode";

/**
 * Builds the non-PII verification payload encoded into the confirmation pass QR
 * code. Prefers the canonical confirmation URL when origin is known, falling
 * back safely to the relative path or unique registration code.
 */
export function buildConfirmationQrPayload(input: {
  origin?: string | null;
  eventSlug: string;
  confirmationPath?: string;
  registrationCode: string;
}): string {
  const cleanOrigin = (input.origin ?? "").trim().replace(/\/+$/, "");
  const cleanPath = (input.confirmationPath ?? "").trim();

  if (cleanOrigin && cleanPath.startsWith("/")) {
    return `${cleanOrigin}${cleanPath}`;
  }

  if (cleanPath.startsWith("/")) {
    return cleanPath;
  }

  return `${input.registrationCode}:${input.eventSlug}`;
}

export async function generateQrCodeDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#10192A",
      light: "#FFFFFF",
    },
  });
}
