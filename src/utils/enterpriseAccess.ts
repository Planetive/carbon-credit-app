/**
 * Prepared replacement for the email allowlist.
 * The allowlist remains the production control until this gate is verified.
 * VITE_ENTERPRISE_MODULE_GATE stays unset in production.
 */

export type ModuleEntitlement = {
  code: string;
  entitled: boolean;
};

export function enterpriseModuleGateEnabled(): boolean {
  return import.meta.env.VITE_ENTERPRISE_MODULE_GATE === "true";
}

/** Local workspace exercise. Unset in production. Does not remove the email allowlist. */
export function workspaceGrantNavigationEnabled(): boolean {
  return import.meta.env.VITE_WORKSPACE_GRANT_NAV === "true";
}

export function enterpriseModuleAllows(
  modules: ModuleEntitlement[] | null | undefined,
  code: string,
): boolean {
  return Boolean(modules?.some((module) => module.code === code && module.entitled));
}

export function companyRouteAllowed(
  emailAllowlist: boolean,
  modules: ModuleEntitlement[] | null | undefined,
  requiredModule?: string,
): boolean {
  if (workspaceGrantNavigationEnabled() && requiredModule) {
    return enterpriseModuleAllows(modules, requiredModule);
  }
  if (!enterpriseModuleGateEnabled()) return emailAllowlist;
  if (!emailAllowlist || !requiredModule) return false;
  return enterpriseModuleAllows(modules, requiredModule);
}
