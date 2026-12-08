import { beforeEach, describe, expect, it } from "vitest";
import { assertLegacyPortfolio, rowsForActiveOrganization, setBrowserTenantOrganization } from "@/utils/browserTenant";

describe("organization portfolio scope", () => {
  beforeEach(() => {
    setBrowserTenantOrganization(null);
  });

  it("keeps only the active organization's rows", () => {
    setBrowserTenantOrganization("org-a");
    const rows = rowsForActiveOrganization([
      { id: "a", organization_id: "org-a" },
      { id: "b", organization_id: "org-b" },
      { id: "unstamped", organization_id: null },
    ]);
    expect(rows.map((row) => row.id)).toEqual(["a"]);
  });

  it("hides stamped rows when no organization is selected", () => {
    const rows = rowsForActiveOrganization([
      { id: "a", organization_id: "org-a" },
      { id: "unstamped", organization_id: null },
    ]);
    expect(rows.map((row) => row.id)).toEqual(["unstamped"]);
  });

  it("refuses the user-scoped portfolio while an organization is selected", () => {
    setBrowserTenantOrganization("org-a");
    expect(() => assertLegacyPortfolio()).toThrow(/organization API/);
  });

  it("allows the legacy portfolio only when no organization is selected", () => {
    expect(() => assertLegacyPortfolio()).not.toThrow();
  });
});
