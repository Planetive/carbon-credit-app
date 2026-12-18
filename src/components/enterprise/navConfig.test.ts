import { describe, expect, it } from "vitest";
import { buildBreadcrumbs, buildNavigation, isItemActive, type NavContext } from "./navConfig";

const stationary = {
  code: "corporate_stationary",
  name: "Stationary",
  status: "active",
  entitled: true,
};

const operations = {
  code: "industrial_operations",
  name: "Industrial operations",
  status: "active",
  entitled: true,
};

function ctx(partial: Partial<NavContext> = {}): NavContext {
  return {
    userType: "corporate",
    email: "planner@example.com",
    grantNavigation: false,
    grantedModules: null,
    ...partial,
  };
}

function ids(context: NavContext): string[] {
  return buildNavigation(context).flatMap((group) => group.items.map((item) => item.id));
}

function titles(context: NavContext): string[] {
  return buildNavigation(context).flatMap((group) => group.items.map((item) => item.title));
}

describe("enterprise navigation", () => {
  it("renames existing destinations and keeps their routes", () => {
    const items = buildNavigation(ctx({ userType: "financial_institution" })).flatMap((group) => group.items);
    const overview = items.find((item) => item.id === "overview");
    const inventory = items.find((item) => item.id === "emissions");
    const portfolio = items.find((item) => item.id === "portfolio");
    const projects = items.find((item) => item.id === "projects");
    expect(overview).toMatchObject({ title: "Executive Dashboard", path: "/dashboard", section: "overview" });
    expect(inventory).toMatchObject({ title: "GHG Inventory", path: null });
    expect(inventory?.children?.map((child) => child.path)).toEqual([
      "/emission-calculator-epa",
      "/emission-calculator-uk",
    ]);
    expect(portfolio).toMatchObject({ title: "PCAF Accounting", section: "portfolio" });
    expect(projects).toMatchObject({ title: "Project & Asset Register", section: "projects" });
    expect(titles(ctx())).toEqual(
      expect.arrayContaining([
        "ESG Management",
        "ESG Assessment",
        "MRV",
        "Value Chain Management",
        "Reporting & Disclosures",
        "Rethink Intelligence",
      ]),
    );
  });

  it("shows PCAF Accounting only for a financial institution that is not restricted", () => {
    expect(ids(ctx({ userType: "financial_institution" }))).toContain("portfolio");
    expect(ids(ctx({ userType: "corporate" }))).not.toContain("portfolio");
    expect(
      ids(ctx({ userType: "financial_institution", email: "asghar.hayat@marienergies.com.pk" })),
    ).not.toContain("portfolio");
  });

  it("hides MRV and value chain when grant navigation is on, and keeps authorised calculators", () => {
    const granted = ids(ctx({ grantNavigation: true, grantedModules: [stationary] }));
    expect(granted).not.toContain("asset-monitoring");
    expect(granted).not.toContain("supply-chain-intel");
    expect(granted).not.toContain("drafts");
    expect(granted).toContain("emissions");
    expect(granted).toContain("workspace");
  });

  it("hides GHG Inventory when grant navigation has no calculator module", () => {
    expect(ids(ctx({ grantNavigation: true, grantedModules: [] }))).not.toContain("emissions");
    expect(ids(ctx({ grantNavigation: true, grantedModules: null }))).not.toContain("emissions");
  });

  it("shows operations only when that module is authorised", () => {
    expect(ids(ctx({ grantNavigation: true, grantedModules: [stationary] }))).not.toContain("operations");
    expect(ids(ctx({ grantNavigation: true, grantedModules: [operations] }))).toContain("operations");
    expect(ids(ctx({ grantNavigation: false, grantedModules: [operations] }))).not.toContain("operations");
  });

  it("does not add taxonomy unless the entitled module is explicitly shown", () => {
    const labels = titles(
      ctx({
        userType: "financial_institution",
        grantNavigation: true,
        grantedModules: [stationary, operations],
      }),
    ).join(" ");
    expect(labels.toLowerCase()).not.toContain("taxonomy");
    expect(labels.toLowerCase()).not.toContain("climate risk");
    expect(labels.toLowerCase()).not.toContain("pakistan green");
  });

  it("adds Pakistan Green Taxonomy under Sustainable Finance and leaves PCAF Accounting in place", () => {
    const groups = buildNavigation(ctx({ userType: "financial_institution", showPgt: true }));
    const carbon = groups.find((group) => group.id === "carbon");
    const sustainable = groups.find((group) => group.id === "sustainable-finance");
    expect(carbon?.items.map((item) => item.title)).toContain("PCAF Accounting");
    expect(sustainable?.label).toBe("Sustainable Finance");
    expect(sustainable?.items[0]).toMatchObject({
      id: "pgt-taxonomy",
      title: "Pakistan Green Taxonomy",
      path: "/pgt-taxonomy",
    });
    expect(buildBreadcrumbs("/pgt-taxonomy/catalogue").map((crumb) => crumb.label)).toEqual([
      "Sustainable Finance",
      "Pakistan Green Taxonomy",
      "Catalogue",
    ]);
  });

  it("marks the active dashboard section without treating every dashboard visit as PCAF", () => {
    const portfolio = buildNavigation(ctx({ userType: "financial_institution" }))
      .flatMap((group) => group.items)
      .find((item) => item.id === "portfolio");
    const overview = buildNavigation(ctx())
      .flatMap((group) => group.items)
      .find((item) => item.id === "overview");
    expect(portfolio && isItemActive(portfolio, "/dashboard", "overview")).toBe(false);
    expect(portfolio && isItemActive(portfolio, "/dashboard", "portfolio")).toBe(true);
    expect(overview && isItemActive(overview, "/dashboard", "overview")).toBe(true);
    expect(buildBreadcrumbs("/dashboard", "portfolio").map((crumb) => crumb.label)).toEqual([
      "Executive Dashboard",
      "PCAF Accounting",
    ]);
  });
});
