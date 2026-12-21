import type { BankingDashboardModel, NamedValue, SectorComparison, TrendPoint } from "./bankingDashboardModel";

export const PRESENTATION_USER_ID = "ae0f0ecc-0ea9-4d67-b16f-0f3e993b8de0";
export const PRESENTATION_ORGANIZATION_ID = "52d4caad-0f67-44a1-9f3b-f7783649efed";

export function canUsePresentationMode(userId: string | null | undefined, organizationId: string | null | undefined): boolean {
  return userId === PRESENTATION_USER_ID && organizationId === PRESENTATION_ORGANIZATION_ID;
}

export const DEMO_SECTOR_EMISSIONS: NamedValue[] = [
  { name: "Textiles", value: 18_600 },
  { name: "Transport", value: 3_600 },
  { name: "Renewable Energy", value: 1_410 },
];

export const DEMO_EMISSIONS_TREND: TrendPoint[] = [
  { year: "2024", financed: 26_150, facilitated: null },
  { year: "2025", financed: 24_620, facilitated: null },
  { year: "2026", financed: 23_610, facilitated: null },
];

export const DEMO_PCAF_QUALITY: NonNullable<BankingDashboardModel["dataQuality"]> = {
  average: (2.1 + 3.7 + 2.8) / 3,
  scored: 3,
  selected: 3,
  buckets: [0, 1, 1, 1, 0],
};

export const DEMO_EXPOSURE_AND_EMISSIONS: SectorComparison[] = [
  { name: "Textiles", exposurePkr: 275_000_000, financedTonnes: 18_600 },
  { name: "Transport", exposurePkr: 150_000_000, financedTonnes: 3_600 },
  { name: "Renewable Energy", exposurePkr: 400_000_000, financedTonnes: 1_410 },
];

export function demoChartData(model: BankingDashboardModel, enabled: boolean) {
  if (!enabled) {
    return {
      sectorEmissions: model.sectorEmissions,
      sectorExposure: model.sectorExposure,
      trend: model.trend,
      dataQuality: model.dataQuality,
      sectorComparison: model.sectorComparison,
      comparisonAvailable: model.sectorEmissions.length > 0 && model.sectorExposure.length > 0,
    };
  }

  return {
    sectorEmissions: DEMO_SECTOR_EMISSIONS,
    sectorExposure: model.sectorExposure,
    trend: DEMO_EMISSIONS_TREND,
    dataQuality: DEMO_PCAF_QUALITY,
    sectorComparison: DEMO_EXPOSURE_AND_EMISSIONS,
    comparisonAvailable: true,
  };
}

export function demoPortfolioOutstandingTotal(): number {
  return DEMO_EXPOSURE_AND_EMISSIONS.reduce((total, row) => total + (row.exposurePkr ?? 0), 0);
}
