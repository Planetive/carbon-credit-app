import { describe, expect, it } from "vitest";
import {
  DEMO_EXPOSURE_AND_EMISSIONS,
  DEMO_PCAF_QUALITY,
  DEMO_SECTOR_EMISSIONS,
  DEMO_EMISSIONS_TREND,
  PRESENTATION_ORGANIZATION_ID,
  PRESENTATION_USER_ID,
  canUsePresentationMode,
  demoChartData,
  demoPortfolioOutstandingTotal,
} from "./demoBankingFixtures";
import type { BankingDashboardModel } from "./bankingDashboardModel";

describe("executive dashboard demo chart fixtures", () => {
  it("authorizes presentation mode only for the designated account and organization", () => {
    expect(canUsePresentationMode(PRESENTATION_USER_ID, PRESENTATION_ORGANIZATION_ID)).toBe(true);
    expect(canUsePresentationMode("another-user", PRESENTATION_ORGANIZATION_ID)).toBe(false);
    expect(canUsePresentationMode(PRESENTATION_USER_ID, "another-organization")).toBe(false);
    expect(canUsePresentationMode(null, PRESENTATION_ORGANIZATION_ID)).toBe(false);
  });

  it("keeps the PKR 825 million portfolio totals consistent", () => {
    expect(demoPortfolioOutstandingTotal()).toBe(825_000_000);
    expect(DEMO_EXPOSURE_AND_EMISSIONS.map((row) => row.financedTonnes)).toEqual([18_600, 3_600, 1_410]);
    expect(DEMO_EMISSIONS_TREND.map((row) => row.financed)).toEqual([26_150, 24_620, 23_610]);
    expect(DEMO_PCAF_QUALITY.average).toBeCloseTo(2.8667, 3);
  });

  it("shows all sample chart series in presentation mode and restores actual data when disabled", () => {
    const model = {
      sectorEmissions: [{ name: "Actual", value: 10 }],
      sectorExposure: [{ name: "Actual", value: 100 }],
      trend: [{ year: "2025", financed: 10, facilitated: null }],
      dataQuality: { average: 4, scored: 1, selected: 1, buckets: [0, 0, 0, 1, 0] as [number, number, number, number, number] },
      sectorComparison: [{ name: "Actual", exposurePkr: 100, financedTonnes: 10 }],
    } as BankingDashboardModel;
    const presentation = demoChartData(model, true);
    expect(presentation.sectorEmissions).toEqual(DEMO_SECTOR_EMISSIONS);
    expect(presentation.sectorExposure).toEqual(model.sectorExposure);
    expect(presentation.trend).toEqual(DEMO_EMISSIONS_TREND);
    expect(presentation.dataQuality).toEqual(DEMO_PCAF_QUALITY);
    expect(presentation.sectorComparison).toEqual(DEMO_EXPOSURE_AND_EMISSIONS);
    expect(presentation.comparisonAvailable).toBe(true);
    expect(demoChartData(model, false)).toEqual({
      sectorEmissions: model.sectorEmissions,
      sectorExposure: model.sectorExposure,
      trend: model.trend,
      dataQuality: model.dataQuality,
      sectorComparison: model.sectorComparison,
      comparisonAvailable: true,
    });
  });
});
