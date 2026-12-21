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
    expect(inventory).toMatchObject({ title: "Operational GHG Inventory", path: null });
    expect(inventory?.children?.map((child) => child.path)).toEqual([
      "/emission-calculator-epa",
      "/emission-calculator-uk",
    ]);
    expect(portfolio).toMatchObject({ title: "Portfolio Carbon Accounting", section: "portfolio" });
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
    expect(titles(ctx({ userType: "financial_institution" }))).toEqual(
      expect.arrayContaining([
        "Executive Dashboard",
        "Operational GHG Inventory",
        "Portfolio Carbon Accounting",
        "Climate Risk Analysis",
        "ESG Readiness Assessment",
        "Monitoring & Verification",
        "Sustainability Reporting",
      ]),
    );
  });

  it("shows Portfolio Carbon Accounting only for a financial institution that is not restricted", () => {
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
    expect(granted).not.toContain("workspace");
    expect(granted).not.toContain("workspace-setup");
    expect(granted).toContain("workspace-admin");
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

  it("keeps Organization Settings under Administration for grant navigation users", () => {
    const groups = buildNavigation(ctx({ grantNavigation: true, grantedModules: [stationary] }));
    expect(groups.find((group) => group.id === "administration")?.items).toMatchObject([
      { id: "workspace-admin", title: "Organization Settings", path: "/workspace/admin" },
    ]);
    expect(groups.find((group) => group.id === "operations")?.items.map((item) => item.id)).not.toContain("workspace-admin");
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
    expect(labels.toLowerCase()).not.toContain("pakistan green");
    expect(titles(ctx({ grantNavigation: true, grantedModules: [stationary, operations] })).join(" ").toLowerCase()).not.toContain("climate risk");
  });

  it("adds Pakistan Green Taxonomy under Sustainable Finance and leaves Portfolio Carbon Accounting in place", () => {
    const groups = buildNavigation(ctx({ userType: "financial_institution", showPgt: true }));
    const carbon = groups.find((group) => group.id === "carbon");
    const sustainable = groups.find((group) => group.id === "sustainable-finance");
    expect(carbon?.items.map((item) => item.title)).toContain("Portfolio Carbon Accounting");
    expect(sustainable?.label).toBe("Sustainable Finance & Risk");
    expect(sustainable?.items.map((item) => item.id)).toEqual(["pgt-taxonomy", "climate-risk"]);
    expect(sustainable?.items[0]).toMatchObject({
      id: "pgt-taxonomy",
      title: "Pakistan Green Taxonomy",
      path: "/pgt-taxonomy",
    });
    expect(buildBreadcrumbs("/pgt-taxonomy/catalogue", undefined, "financial_institution").map((crumb) => crumb.label)).toEqual([
      "Sustainable Finance & Risk",
      "Pakistan Green Taxonomy",
      "Activity Catalogue",
    ]);
    expect(buildBreadcrumbs("/pgt-taxonomy/portfolio", undefined, "financial_institution").map((crumb) => crumb.label)).toEqual([
      "Sustainable Finance & Risk",
      "Pakistan Green Taxonomy",
      "Portfolio Analytics",
    ]);
    expect(buildBreadcrumbs("/pgt-taxonomy/methodology", undefined, "financial_institution").map((crumb) => crumb.label)).toEqual([
      "Sustainable Finance & Risk",
      "Pakistan Green Taxonomy",
      "Assessment Methodology",
    ]);
    expect(titles(ctx())).toContain("GHG Inventory");
    expect(titles(ctx())).not.toContain("Operational GHG Inventory");
    expect(titles(ctx())).not.toContain("Portfolio Carbon Accounting");
  });

  it("opens Climate Risk Analysis from the banking sidebar and keeps the existing route", () => {
    const climate = buildNavigation(ctx({ userType: "financial_institution" }))
      .flatMap((group) => group.items)
      .find((item) => item.id === "climate-risk");
    expect(climate).toMatchObject({ title: "Climate Risk Analysis", path: "/scenario-building" });
    expect(climate && isItemActive(climate, "/scenario-building")).toBe(true);
    expect(climate && isItemActive(climate, "/climate-risk-results")).toBe(true);
    expect(ids(ctx({ userType: "corporate" }))).not.toContain("climate-risk");
  });

  it("marks the active dashboard section without treating every dashboard visit as portfolio accounting", () => {
    const portfolio = buildNavigation(ctx({ userType: "financial_institution" }))
      .flatMap((group) => group.items)
      .find((item) => item.id === "portfolio");
    const overview = buildNavigation(ctx())
      .flatMap((group) => group.items)
      .find((item) => item.id === "overview");
    expect(portfolio && isItemActive(portfolio, "/dashboard", "overview")).toBe(false);
    expect(portfolio && isItemActive(portfolio, "/dashboard", "portfolio")).toBe(true);
    expect(overview && isItemActive(overview, "/dashboard", "overview")).toBe(true);
    expect(buildBreadcrumbs("/dashboard", "portfolio", "financial_institution").map((crumb) => crumb.label)).toEqual([
      "Executive Dashboard",
      "Portfolio Carbon Accounting",
    ]);
    expect(
      ids(ctx({ userType: "financial_institution", email: "asghar.hayat@marienergies.com.pk" })),
    ).not.toContain("climate-risk");
  });
});
