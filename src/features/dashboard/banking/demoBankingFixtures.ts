import type { Organization } from "@/contexts/OrganizationContext";
import type { BankingDashboardModel, NamedValue, SectorComparison, TrendPoint } from "./bankingDashboardModel";

export const DEMO_WORKSPACE_MARKER = "RC_DEMO_WORKSPACE_V1";
const AUTHORIZED_DEMO_WORKSPACE_IDS = new Set(
  (import.meta.env.VITE_RC_DEMO_WORKSPACE_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean),
);

export function isAuthorizedDemoWorkspace(
  organization: Organization | null,
  allowedIds: ReadonlySet<string> = AUTHORIZED_DEMO_WORKSPACE_IDS,
): boolean {
  return Boolean(
    organization &&
      organization.is_active !== false &&
      organization.status === "active" &&
      allowedIds.has(organization.id) &&
      organization.description?.startsWith(DEMO_WORKSPACE_MARKER),
  );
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
    sectorEmissions: model.sectorEmissions.length ? model.sectorEmissions : DEMO_SECTOR_EMISSIONS,
    sectorExposure: model.sectorExposure,
    trend: model.trend ?? DEMO_EMISSIONS_TREND,
    dataQuality:
      model.dataQuality?.average != null ? model.dataQuality : DEMO_PCAF_QUALITY,
    sectorComparison: model.sectorComparison.some(
      (row) => row.exposurePkr != null && row.financedTonnes != null,
    )
      || (model.sectorEmissions.length > 0 && model.sectorExposure.length > 0)
      ? model.sectorComparison
      : DEMO_EXPOSURE_AND_EMISSIONS,
    comparisonAvailable:
      (model.sectorEmissions.length > 0 && model.sectorExposure.length > 0) || enabled,
  };
}

export function demoPortfolioOutstandingTotal(): number {
  return DEMO_EXPOSURE_AND_EMISSIONS.reduce((total, row) => total + (row.exposurePkr ?? 0), 0);
}
