/** A saved activity held out of the official total until its source identity is resolved. */

export function heldForOverlapReview(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  return (raw as { overlap_disposition?: unknown }).overlap_disposition === "excluded_pending_review";
}
