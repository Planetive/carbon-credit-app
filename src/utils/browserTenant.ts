/** Browser drafts are keyed by the active organization. Unassigned drafts stay unassigned. */

let organizationId: string | null = null;
let draftWritable = true;

export function setBrowserDraftWritable(next: boolean): void {
  draftWritable = next;
}

export function organizationDraftWritable(): boolean {
  return draftWritable;
}

/** A viewer can read an organization draft and cannot replace it. */
export function writeOrganizationDraft(base: string, value: string): boolean {
  if (!draftWritable) return false;
  localStorage.setItem(tenantStorageKey(base), value);
  return true;
}

export function setBrowserTenantOrganization(next: string | null | undefined): void {
  organizationId = next ? String(next) : null;
}

export function browserTenantOrganization(): string | null {
  return organizationId;
}

export const WORKSPACE_FACILITY_KEY = "workspaceFacility";

/** A selected site id, or null for the whole organization. */
export function readSelectedFacilityId(): string | null {
  if (typeof window === "undefined") return null;
  const value = window.sessionStorage.getItem(tenantStorageKey(WORKSPACE_FACILITY_KEY));
  if (!value || value === "organization") return null;
  return value;
}

/** Whole-organization view keeps every row, including rows with no site. */
export function activityMatchesSelectedFacility(
  recordFacilityId: string | null | undefined,
  selectedFacilityId: string | null,
): boolean {
  if (!selectedFacilityId) return true;
  return recordFacilityId === selectedFacilityId;
}

export function tenantStorageKey(base: string, explicitOrganizationId?: string | null): string {
  const organization = explicitOrganizationId === undefined
    ? organizationId
    : explicitOrganizationId;
  return organization ? `${base}:${organization}` : base;
}

/** An active organization sees only its own rows. With no organization selected, another organization's rows stay hidden. */
export function recordVisibleToActiveOrganization(organizationIdOnRecord: unknown): boolean {
  const stamped = organizationIdOnRecord == null || String(organizationIdOnRecord) === ""
    ? ""
    : String(organizationIdOnRecord);
  if (!organizationId) return stamped === "";
  return stamped === organizationId;
}

export function rowsForActiveOrganization<T extends { organization_id?: string | null }>(rows: T[]): T[] {
  const active = browserTenantOrganization();
  if (!active) return rows.filter((row) => !row.organization_id);
  return rows.filter((row) => row.organization_id === active);
}

export function assertLegacyPortfolio(): void {
  if (browserTenantOrganization()) {
    throw new Error("This organization portfolio is available only through the organization API.");
  }
}
