import { afterEach, describe, expect, it, vi } from "vitest";

import {
  companyRouteAllowed,
  enterpriseModuleAllows,
  workspaceGrantNavigationEnabled,
  workspaceMemberAllowed,
} from "./enterpriseAccess";

describe("enterprise module gate", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("keeps the email allowlist in control while the gate is off", () => {
    vi.stubEnv("VITE_ENTERPRISE_MODULE_GATE", "");
    expect(companyRouteAllowed(true, [], "corporate_stationary")).toBe(true);
    expect(companyRouteAllowed(false, [{ code: "corporate_stationary", entitled: true }])).toBe(false);
  });

  it("requires the module entitlement when the gate is on", () => {
    vi.stubEnv("VITE_ENTERPRISE_MODULE_GATE", "true");
    const modules = [{ code: "corporate_stationary", entitled: true }];
    expect(companyRouteAllowed(true, modules, "corporate_stationary")).toBe(true);
    expect(companyRouteAllowed(true, modules, "corporate_mobile")).toBe(false);
    expect(enterpriseModuleAllows(modules, "corporate_stationary")).toBe(true);
  });

  it("uses grants for local workspace navigation without removing the allowlist", () => {
    vi.stubEnv("VITE_ENTERPRISE_MODULE_GATE", "");
    vi.stubEnv("VITE_WORKSPACE_GRANT_NAV", "true");
    expect(workspaceGrantNavigationEnabled()).toBe(true);
    const modules = [{ code: "corporate_stationary", entitled: true }];
    expect(companyRouteAllowed(false, modules, "corporate_stationary")).toBe(true);
    expect(companyRouteAllowed(false, modules, "corporate_mobile")).toBe(false);
    expect(companyRouteAllowed(true, null)).toBe(true);
  });

  it("opens a workspace page for a member and keeps the allowlist when the flag is unset", () => {
    vi.stubEnv("VITE_ENTERPRISE_MODULE_GATE", "");
    vi.stubEnv("VITE_WORKSPACE_GRANT_NAV", "");
    expect(workspaceMemberAllowed(true, false)).toBe(false);
    expect(workspaceMemberAllowed(false, true)).toBe(true);
    vi.stubEnv("VITE_WORKSPACE_GRANT_NAV", "true");
    expect(workspaceMemberAllowed(false, true)).toBe(false);
    expect(workspaceMemberAllowed(true, false)).toBe(true);
  });
});
