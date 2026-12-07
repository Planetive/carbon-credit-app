/** Browser drafts are keyed by the active organization. Unassigned drafts stay unassigned. */

let organizationId: string | null = null;

export function setBrowserTenantOrganization(next: string | null | undefined): void {
  organizationId = next ? String(next) : null;
}

export function browserTenantOrganization(): string | null {
  return organizationId;
}

export function tenantStorageKey(base: string, explicitOrganizationId?: string | null): string {
  const organization = explicitOrganizationId === undefined
    ? organizationId
    : explicitOrganizationId;
  return organization ? `${base}:${organization}` : base;
}

/** An active organization sees only rows stamped with that organization. */
export function recordVisibleToActiveOrganization(organizationIdOnRecord: unknown): boolean {
  if (!organizationId) return true;
  return String(organizationIdOnRecord ?? "") === organizationId;
}
