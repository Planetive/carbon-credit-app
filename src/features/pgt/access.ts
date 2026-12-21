import { PGT_MODULE_CODE } from "./types";

export type PgtModuleGrant = {
  code: string;
  entitled: boolean;
  status: string;
};

export type PgtAccessInput = {
  featureEnabled: boolean;
  grantNavigation: boolean;
  accessMode: string | null | undefined;
  modules: PgtModuleGrant[] | null;
};

/** Isolated development switch. Unset means the module stays hidden. */
export function pgtFeatureEnabled(): boolean {
  return import.meta.env.VITE_PGT_TAXONOMY_ENABLED === "1";
}

/**
 * Frontend gate for local-pilot classification UI.
 * Default off. Even when enabled, outcomes remain non-reportable.
 * Server still requires PGT_CLASSIFICATION_ENABLED=1 and org PGT permissions.
 */
export function pgtClassificationLocalPilotEnabled(
  catalogueFlag?: boolean | null,
): boolean {
  if (import.meta.env.VITE_PGT_CLASSIFICATION_ENABLED !== "1") return false;
  if (catalogueFlag === false) return false;
  return catalogueFlag === true || catalogueFlag == null;
}

/**
 * Pakistan Green Taxonomy is visible only with the feature flag, grant navigation,
 * enforced access mode, and an explicit entitlement. Legacy mode does not open it.
 * The module remains planned, so this does not require status "active".
 */
export function pgtNavigationVisible(input: PgtAccessInput): boolean {
  if (!input.featureEnabled || !input.grantNavigation || !input.modules) return false;
  if (input.accessMode !== "enforced") return false;
  return input.modules.some(
    (module) =>
      module.code === PGT_MODULE_CODE &&
      module.entitled &&
      (module.status === "planned" || module.status === "active"),
  );
}

export type PgtMembership = {
  role: string;
  userId: string | null;
  permissions: Record<string, unknown>;
};

function flag(permissions: Record<string, unknown>, key: string): boolean | undefined {
  const value = permissions[key];
  return typeof value === "boolean" ? value : undefined;
}

export function canEditPgt(membership: PgtMembership): boolean {
  const role = membership.role.toLowerCase();
  if (role === "admin" || role === "owner") return true;
  const explicit = flag(membership.permissions, "can_edit_activities");
  if (explicit !== undefined) return explicit;
  return role === "editor" || role === "user";
}

export function canApprovePgt(membership: PgtMembership): boolean {
  const role = membership.role.toLowerCase();
  if (role === "admin" || role === "owner") return true;
  return flag(membership.permissions, "can_approve") === true;
}

export function canApproveRevision(membership: PgtMembership, preparedBy: string | null): boolean {
  if (!canApprovePgt(membership) || !membership.userId || !preparedBy) return false;
  return membership.userId !== preparedBy;
}

/**
 * Demo-inclusive portfolio analytics are limited to internal Planetive accounts
 * with an active organisation membership. Client users never see the control.
 */
export function canIncludePgtDemoData(input: {
  email: string | null | undefined;
  organizationStatus: string | null | undefined;
  membershipActive: boolean;
}): boolean {
  if (!input.membershipActive) return false;
  if ((input.organizationStatus || "").toLowerCase() !== "active") return false;
  const email = (input.email || "").trim().toLowerCase();
  return email.endsWith("@planetive.org") || email.endsWith("@planetive.com");
}
