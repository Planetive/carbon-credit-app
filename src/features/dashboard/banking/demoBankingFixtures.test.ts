import { describe, expect, it } from "vitest";
import {
  DEMO_EXPOSURE_AND_EMISSIONS,
  DEMO_PCAF_QUALITY,
  DEMO_SECTOR_EMISSIONS,
  DEMO_EMISSIONS_TREND,
  demoChartData,
  demoPortfolioOutstandingTotal,
  isAuthorizedDemoWorkspace,
} from "./demoBankingFixtures";
import type { BankingDashboardModel } from "./bankingDashboardModel";

describe("executive dashboard demo chart fixtures", () => {
  it("is enabled only for an active member's marked workspace", () => {
    const approved = new Set(["demo-org"]);
    expect(isAuthorizedDemoWorkspace({
      id: "demo-org", name: "RC Demo", parent_organization_id: null,
      description: "RC_DEMO_WORKSPACE_V1 | synthetic fixtures", role: "viewer",
      permissions: {}, status: "active", is_active: true,
    }, approved)).toBe(true);
    expect(isAuthorizedDemoWorkspace(null, approved)).toBe(false);
    expect(isAuthorizedDemoWorkspace({
      id: "customer-org", name: "Customer", parent_organization_id: null,
      description: null, role: "admin", permissions: {}, status: "active", is_active: true,
    }, approved)).toBe(false);
  });

  it("keeps the PKR 825 million portfolio totals consistent", () => {
    expect(demoPortfolioOutstandingTotal()).toBe(825_000_000);
    expect(DEMO_EXPOSURE_AND_EMISSIONS.map((row) => row.financedTonnes)).toEqual([18_600, 3_600, 1_410]);
    expect(DEMO_EMISSIONS_TREND.map((row) => row.financed)).toEqual([26_150, 24_620, 23_610]);
    expect(DEMO_PCAF_QUALITY.average).toBeCloseTo(2.8667, 3);
  });

  it("fills only empty chart series and leaves actual values untouched", () => {
    const model = {
      sectorEmissions: [{ name: "Actual", value: 10 }],
      sectorExposure: [],
      trend: null,
      dataQuality: null,
      sectorComparison: [],
    } as BankingDashboardModel;
    const actual = demoChartData(model, true);
    expect(actual.sectorEmissions).toEqual(model.sectorEmissions);
    expect(actual.sectorExposure).toEqual([]);
    expect(actual.trend).toEqual(DEMO_EMISSIONS_TREND);
    expect(actual.dataQuality).toEqual(DEMO_PCAF_QUALITY);
    expect(actual.sectorComparison).toEqual(DEMO_EXPOSURE_AND_EMISSIONS);
    expect(actual.comparisonAvailable).toBe(true);
    expect(demoChartData(model, false)).toEqual({
      sectorEmissions: model.sectorEmissions,
      sectorExposure: [],
      trend: null,
      dataQuality: null,
      sectorComparison: [],
      comparisonAvailable: false,
    });
  });
});
