import { FINANCING_REGISTER_MODULE_CODE } from "./types";

export type FinancingModuleGrant = {
  code: string;
  entitled: boolean;
  status: string;
};

export type FinancingAccessInput = {
  featureEnabled: boolean;
  grantNavigation: boolean;
  accessMode: string | null | undefined;
  modules: FinancingModuleGrant[] | null;
};

/** Isolated development switch. Unset means the register stays hidden. */
export function financingRegisterFeatureEnabled(): boolean {
  return import.meta.env.VITE_FINANCING_REGISTER_ENABLED === "1";
}

/**
 * Visible when the feature flag, grant navigation, enforced access, and either
 * an explicit financing_register entitlement or an entitled PGT / PCAF financed
 * module is present (read path). Write still requires the financing_register grant.
 */
export function financingRegisterNavigationVisible(input: FinancingAccessInput): boolean {
  if (!input.featureEnabled || !input.grantNavigation || !input.modules) return false;
  if (input.accessMode !== "enforced") return false;
  const entitled = (code: string) =>
    input.modules!.some(
      (module) =>
        module.code === code &&
        module.entitled &&
        (module.status === "planned" || module.status === "active" || module.status === "preview"),
    );
  return entitled(FINANCING_REGISTER_MODULE_CODE) || entitled("pgt_taxonomy") || entitled("pcaf_financed");
}

export function canWriteFinancingRegister(modules: FinancingModuleGrant[] | null): boolean {
  if (!modules) return false;
  return modules.some(
    (module) =>
      module.code === FINANCING_REGISTER_MODULE_CODE &&
      module.entitled &&
      (module.status === "planned" || module.status === "active"),
  );
}

export type FinancingMembership = {
  role: string;
  permissions: object;
};

export function canEditFinancing(membership: FinancingMembership): boolean {
  const role = membership.role.toLowerCase();
  if (role === "admin" || role === "owner") return true;
  const permissions = membership.permissions;
  if ("can_edit_activities" in permissions && typeof permissions.can_edit_activities === "boolean") {
    return permissions.can_edit_activities;
  }
  return role === "editor" || role === "user";
}
