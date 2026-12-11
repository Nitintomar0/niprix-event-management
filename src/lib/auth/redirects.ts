/**
 * Restricts post-authentication redirects strictly to safe relative internal
 * application routes, preventing open-redirect vulnerabilities.
 */
export function getSafeInternalRedirect(
  candidate: string | null | undefined,
  fallback = "/onboarding/complete"
): string {
  if (!candidate) {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://")
  ) {
    return fallback;
  }

  return trimmed;
}
