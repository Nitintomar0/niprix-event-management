import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSafeInternalRedirect } from "@/lib/auth/redirects";

/**
 * Handles Supabase Auth PKCE email confirmation / magic-link code exchange
 * and redirects safely to internal onboarding or dashboard routes.
 */
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const authError = requestUrl.searchParams.get("error");
  const safeNext = getSafeInternalRedirect(
    requestUrl.searchParams.get("next"),
    "/onboarding/complete"
  );

  if (authError) {
    return NextResponse.redirect(
      new URL("/login?error=verification_failed", requestUrl.origin)
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?error=missing_code", requestUrl.origin)
    );
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        new URL("/login?error=invalid_code", requestUrl.origin)
      );
    }

    return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
  } catch {
    return NextResponse.redirect(
      new URL("/login?error=verification_failed", requestUrl.origin)
    );
  }
}
