interface PostgrestErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
}

/**
 * Returns true when Supabase/PostgreSQL rejects a query/mutation because
 * an optional forward-migration column has not been applied yet.
 */
export function isMissingColumnError(
  error: PostgrestErrorLike | null | undefined
): boolean {
  if (!error) return false;
  const code = String(error.code ?? "").toUpperCase();
  if (code === "42703" || code === "PGRST204") {
    return true;
  }
  const msg = String(error.message ?? "").toLowerCase();
  return (
    (msg.includes("column") && msg.includes("does not exist")) ||
    (msg.includes("could not find") && msg.includes("column"))
  );
}

/**
 * Returns true when a forward-migration table, view, or RPC does not yet
 * exist in the connected remote PostgreSQL database.
 */
export function isMissingRelationOrFunctionError(
  error: PostgrestErrorLike | null | undefined
): boolean {
  if (!error) return false;
  const code = String(error.code ?? "").toUpperCase();
  if (
    code === "42P01" ||
    code === "42883" ||
    code === "PGRST205" ||
    code === "PGRST202"
  ) {
    return true;
  }
  const msg = String(error.message ?? "").toLowerCase();
  return (
    (msg.includes("relation") && msg.includes("does not exist")) ||
    (msg.includes("function") && msg.includes("does not exist")) ||
    msg.includes("could not find the table") ||
    msg.includes("could not find the function")
  );
}
