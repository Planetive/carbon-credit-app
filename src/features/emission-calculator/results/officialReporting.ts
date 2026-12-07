/**
 * Official inventories exclude preview calculations and unverified imports.
 * The calculation itself can still be shown to the person who ran it.
 */

export function blockedFromOfficialReporting(activity: {
  method?: string | null;
  raw?: unknown;
}): boolean {
  const method = (activity.method || "").trim();
  if (method === "activity_data" || method === "market_based" || method === "purchased_cooling") {
    return true;
  }
  const raw =
    activity.raw && typeof activity.raw === "object"
      ? (activity.raw as Record<string, unknown>)
      : {};
  if (raw.generic_write === true || raw.reportable === false) return true;
  const authority = typeof raw.result_authority === "string" ? raw.result_authority : "";
  return (
    authority === "client_supplied_not_verified" ||
    authority === "preview-not-reportable"
  );
}
