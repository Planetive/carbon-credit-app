import { afterEach, describe, expect, it, vi } from "vitest";

import {
  activityMatchesSelectedFacility,
  recordVisibleToActiveOrganization,
  setBrowserDraftWritable,
  setBrowserTenantOrganization,
  tenantStorageKey,
  writeOrganizationDraft,
} from "./browserTenant";

afterEach(() => {
  setBrowserTenantOrganization(null);
  setBrowserDraftWritable(true);
  vi.unstubAllGlobals();
});

describe("browser tenant isolation", () => {
  it("hides another organization's records when no organization is selected", () => {
    setBrowserTenantOrganization(null);
    expect(recordVisibleToActiveOrganization("org-a")).toBe(false);
    expect(recordVisibleToActiveOrganization(null)).toBe(true);
  });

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

  it("keeps an unassigned activity off a selected site", () => {
    expect(activityMatchesSelectedFacility(null, null)).toBe(true);
    expect(activityMatchesSelectedFacility("site-1", null)).toBe(true);
    expect(activityMatchesSelectedFacility("site-1", "site-1")).toBe(true);
    expect(activityMatchesSelectedFacility(null, "site-1")).toBe(false);
    expect(activityMatchesSelectedFacility("site-2", "site-1")).toBe(false);
  });

  it("does not let a viewer replace another organization's draft", () => {
    const memory = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    });
    setBrowserTenantOrganization("org-a");
    writeOrganizationDraft("esg-note", "chemical draft");
    setBrowserDraftWritable(false);
    expect(writeOrganizationDraft("esg-note", "viewer change")).toBe(false);
    expect(localStorage.getItem(tenantStorageKey("esg-note"))).toBe("chemical draft");
    setBrowserTenantOrganization("org-b");
    setBrowserDraftWritable(true);
    writeOrganizationDraft("esg-note", "finance draft");
    setBrowserTenantOrganization("org-a");
    expect(localStorage.getItem(tenantStorageKey("esg-note"))).toBe("chemical draft");
  });
});
