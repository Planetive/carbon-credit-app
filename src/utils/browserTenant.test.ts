import { afterEach, describe, expect, it } from "vitest";

import {
  recordVisibleToActiveOrganization,
  setBrowserTenantOrganization,
  tenantStorageKey,
} from "./browserTenant";

afterEach(() => {
  setBrowserTenantOrganization(null);
});

describe("browser tenant isolation", () => {
  it("keeps an unassigned draft on its own key", () => {
    expect(tenantStorageKey("electricityDraft:user:user-1")).toBe("electricityDraft:user:user-1");
  });

  it("hides another organization and unassigned rows while an organization is active", () => {
    setBrowserTenantOrganization("org-a");
    expect(tenantStorageKey("electricityDraft:user:user-1")).toBe(
      "electricityDraft:user:user-1:org-a"
    );
    expect(recordVisibleToActiveOrganization("org-a")).toBe(true);
    expect(recordVisibleToActiveOrganization("org-b")).toBe(false);
    expect(recordVisibleToActiveOrganization(null)).toBe(false);
    expect(recordVisibleToActiveOrganization(undefined)).toBe(false);
  });
});
