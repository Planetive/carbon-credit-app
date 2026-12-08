import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { USE_JWT_AUTH } from "@/api/config";
import { getMyProfile } from "@/api/profile";
import type { EpaIpccResultsData, EmissionCategoryTotal } from "@/lib/epaIpccResults";
import { officialExportTotals, reportableScope2Rows, stationaryReportHtml, verifiedScope1GasCo2eKg, withReportableTotals } from "@/features/emission-calculator/results/resultsExport";
import { boundaryRationale, dedupeActions, driverCaption, inventoryShare, missingScopeNote, partialComplianceSentence } from "@/features/emission-calculator/results/reportInterpretation";
import { groupScope1LegacyTotals } from "@/features/emission-calculator/scope1/activity-based/legacyMapping";
import {
  loadLegacyCategoryDetailRows,
  safeListLegacyTable,
} from "@/integrations/supabase/ghgEntryAggregates";
import { listEmissionHistoryTrendRows } from "@/integrations/supabase/emissionHistoryClient";

export type EmissionReportFuelFramework = "uk" | "epa";

export interface FullEmissionReportExportOptions {
  user: User | null;
  results: EpaIpccResultsData;
  isMariUser: boolean;
  fuelFramework: EmissionReportFuelFramework;
  submittedAt?: string;
  fileName?: string;
  facilityBoundary?: string;
  organizationName?: string;
  activityAnswers?: Record<string, boolean | null | undefined>;
}

export function mapEmissionResultsPageToCalculatorShape(
  breakdown: { key: string; label: string; value: number }[],
  scope2Breakdown: { key: string; label: string; value: number }[],
  scope3Breakdown: { key: string; label: string; value: number }[]
): EpaIpccResultsData {
  const s1Key: Record<string, string> = {
    epa_mobile: "mobile",
    epa_on_road_gas: "onroad_gas",
    epa_on_road_diesel: "onroad_diesel",
    epa_non_road: "nonroad",
  };
  const scope1: EmissionCategoryTotal[] = breakdown.map((b) => ({
    key: s1Key[b.key] ?? b.key,
    label: b.label,
    value: b.value,
  }));

  const s2Key: Record<string, string> = {
    scope2_electricity: "electricity",
    epa_heat_steam: "heatsteam",
    scope2_heatsteam: "heatsteam",
  };
  const scope2: EmissionCategoryTotal[] = scope2Breakdown.map((b) => ({
    key: s2Key[b.key] ?? b.key,
    label: b.label,
    value: b.value,
  }));

  const s3Key: Record<string, string> = {
    scope3_purchased_goods: "purchased_goods",
    scope3_capital_goods: "capital_goods",
    scope3_fuel_energy: "fuel_energy",
    scope3_upstream_transport: "upstream_transport",
    scope3_waste_generated: "waste",
    scope3_business_travel: "business_travel",
    scope3_employee_commuting: "employee_commuting",
    scope3_investments: "investments",
    scope3_downstream_transport: "downstream_transport",
    scope3_end_of_life: "end_of_life",
    scope3_processing_sold: "processing_sold",
    scope3_use_of_sold: "use_of_sold",
    scope3_facilitated: "facilitated",
  };
  const scope3: EmissionCategoryTotal[] = scope3Breakdown.map((b) => ({
    key: s3Key[b.key] ?? b.key.replace(/^scope3_/, ""),
    label: b.label,
    value: b.value,
  }));

  const t1 = scope1.reduce((s, r) => s + r.value, 0);
  const t2 = scope2.reduce((s, r) => s + r.value, 0);
  const t3 = scope3.reduce((s, r) => s + r.value, 0);
  return {
    scope1,
    scope1ByActivity: groupScope1LegacyTotals(scope1),
    scope2,
    scope3,
    totals: { scope1: t1, scope2: t2, scope3: t3, grand: t1 + t2 + t3 },
  };
}


const formatKg = (value: number) =>
  value.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 });

const formatTonnes = (value: number) =>
  (value / 1000).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 });

type HistoryTrendRow = {
  created_at?: string | null;
  scope1_emissions?: number | null;
  scope2_emissions?: number | null;
  scope3_emissions?: number | null;
};

async function loadEmissionHistoryTrendRows(userId: string): Promise<HistoryTrendRow[]> {
  return listEmissionHistoryTrendRows(userId);
}

async function loadReportProfile(user: User): Promise<{
  company: string;
  headerName: string;
}> {
  let company = "Organization";
  let headerName = user.email?.split("@")[0] || "User";

  if (USE_JWT_AUTH) {
    try {
      const profile = await getMyProfile();
      if (profile.organization_name?.trim()) company = profile.organization_name.trim();
      if (profile.display_name?.trim()) headerName = profile.display_name.trim();
      return { company, headerName };
    } catch {
      // fall through to Supabase / metadata
    }
  }

  const { data: profileData } = await (supabase as any)
    .from("profiles")
    .select("display_name, organization_name")
    .eq("user_id", user.id)
    .maybeSingle();
  const resolvedDisplayName =
    profileData?.display_name?.trim() ||
    user.user_metadata?.full_name?.trim() ||
    user.user_metadata?.name?.trim();
  const resolvedOrganizationName =
    profileData?.organization_name?.trim() || user.user_metadata?.organization_name?.trim();
  if (resolvedOrganizationName) company = resolvedOrganizationName;
  if (resolvedDisplayName) headerName = resolvedDisplayName;
  return { company, headerName };
}

const escapeHtml = (unsafe: string): string =>
  unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const getReportCSS = (): string => `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500&family=DM+Sans:wght@300;400;500;700&display=swap');

  * { box-sizing: border-box; margin: 0; padding: 0; }
  .report { width: 800px; font-family: 'DM Sans', Arial, sans-serif; color: #1f2a23; background: #fff; --space-1: 8px; --space-2: 16px; line-height: 1.5; }

  /* Cover page (styled like provided sample) */
  .cover { width: 800px; height: 1131px; background: #d9e0e3; position: relative; overflow: hidden; page-break-after: always; }
  .cover-border-top { position: absolute; top: 0; left: 0; width: 100%; height: 30px; background: #0c4a3f; }
  .cover-border-bottom { position: absolute; bottom: 0; left: 0; width: 100%; height: 30px; background: #0c4a3f; }
  .cover-border-left { position: absolute; top: 0; left: 0; width: 30px; height: 100%; background: #0c4a3f; }
  .cover-border-right { position: absolute; top: 0; right: 0; width: 30px; height: 100%; background: #0c4a3f; }
  .cover-inner { position: absolute; top: 30px; right: 30px; bottom: 30px; left: 30px; padding: 28px 30px 34px; }
  .cover-header { display: flex; justify-content: space-between; align-items: center; min-height: 96px; }
  .cover-logo-wrap { display: flex; align-items: center; margin-top: 0; width: 360px; height: 96px; overflow: hidden; }
  .cover-logo-wrap img {
    height: 120px;
    width: auto;
    max-width: none;
    display: block;
    object-fit: contain;
    transform: scale(2.6) translate(-18px, 6px);
    transform-origin: left center;
  }
  .cover-year {
    font-family: 'Playfair Display', serif;
    font-size: 34px;
    color: #0A3D2E;
    height: 96px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    line-height: 1;
  }
  .cover-body { margin-top: 190px; padding-left: 20px; }
  .cover-title { font-family: 'Playfair Display', serif; font-size: 62px; line-height: 1.04; letter-spacing: -0.6px; color: #0A3D2E; margin-bottom: 26px; }
  .cover-company { font-family: 'Playfair Display', serif; font-size: 42px; color: #0A3D2E; margin-bottom: 8px; }
  .cover-period { font-family: 'Playfair Display', serif; font-size: 34px; color: #0A3D2E; margin-bottom: 18px; }
  .cover-description { font-size: 14px; color: #526158; line-height: 1.7; max-width: 560px; }
  .cover-footer { position: absolute; right: 20px; bottom: 8px; left: 20px; font-size: 10px; color: #3d4b42; text-align: center; }

  /* Inner summary page */
  .inner-page { width: 800px; min-height: 1131px; background: #fff; page-break-after: always; position: relative; }
  .page-header { background: #0c4a3f; color: #fff; padding: 14px 34px; display: flex; justify-content: space-between; align-items: center; }
  .page-header-logo { font-family: 'Playfair Display', serif; font-size: 16px; }
  .page-header-meta { font-size: 11px; opacity: 0.85; }
  .page-content { padding: 30px 34px 66px; }
  .page-title { font-family: 'Playfair Display', serif; font-size: 34px; color: #0A3D2E; margin-bottom: var(--space-1); }
  .page-divider { height: 1px; background: #9cb0a6; margin-bottom: var(--space-2); }
  .summary-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: var(--space-2); }
  .summary-card { border: 1px solid #dce6df; background: #f4f8f5; border-radius: 10px; padding: 12px; text-align: center; }
  .summary-card-label { font-size: 10px; color: #0A3D2E; text-transform: uppercase; margin-bottom: 6px; font-weight: 700; letter-spacing: 0.4px; }
  .summary-card-value { font-size: 20px; font-weight: 700; color: #0A3D2E; }
  .summary-card-unit { font-size: 10px; color: #6a7a72; margin-top: 2px; }
  .summary-card.total { background: #fff2f2; border-color: #f2c8c8; }
  .summary-card.total .summary-card-label, .summary-card.total .summary-card-value { color: #9b2f2f; }
  .scope-section { border: 1px solid #d9e3dd; border-radius: 8px; overflow: hidden; margin-bottom: var(--space-2); }
  .scope-header { background: #0A3D2E; padding: 8px 12px; }
  .scope-header-text { font-size: 11px; color: #fff; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; }
  .scope-row, .scope-subtotal, .grand-total { display: flex; justify-content: space-between; align-items: center; }
  .scope-row { padding: 9px 12px; font-size: 12px; border-top: 1px solid #edf3ef; color: #264435; }
  .scope-row.shaded { background: #f8fbf9; }
  .scope-subtotal { padding: 10px 12px; font-size: 12px; font-weight: 700; color: #0A3D2E; background: #f0f7f3; border-top: 1px solid #d7e4dc; }
  .grand-total { margin-top: 14px; background: #15392c; color: #fff; border-radius: 8px; padding: 12px 14px; font-weight: 700; }
  .grand-total-label { font-size: 12px; letter-spacing: 0.4px; }
  .grand-total-value { font-size: 13px; }
  .page-number {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 20px;
    text-align: center;
    font-size: 10px;
    color: #6c7e74;
  }
  .toc-title { font-family: 'Playfair Display', serif; font-size: 30px; color: #0A3D2E; margin-bottom: var(--space-2); }
  .toc-list { margin: 0; padding: 0; list-style: none; border-top: 1px solid #d8e3dd; }
  .toc-item { display: flex; justify-content: space-between; align-items: center; padding: 10px 2px; border-bottom: 1px solid #e8efeb; font-size: 14px; color: #274739; }
  .about-box { margin-top: 24px; border: 1px solid #d9e5df; border-radius: 10px; background: #f8fbf9; padding: 14px 16px; }
  .about-title { font-size: 16px; font-weight: 700; color: #0A3D2E; margin-bottom: 8px; }
  .about-text { font-size: 12px; color: #355244; line-height: 1.65; }
  .section-title { font-family: 'Playfair Display', serif; font-size: 30px; color: #0A3D2E; margin-bottom: var(--space-1); }
  .subsection-title { font-size: 18px; font-weight: 700; color: #0A3D2E; margin-top: var(--space-1); margin-bottom: var(--space-1); }
  .section-title + .subsection-title { margin-top: var(--space-1); }
  .body-text { font-size: 12px; color: #2f4a3d; line-height: 1.65; margin-bottom: var(--space-2); }
  .bullet-list {
    margin: 0 0 10px 0;
    padding: 0;
    list-style: none;
  }
  .bullet-list li {
    font-size: 12px;
    color: #2f4a3d;
    line-height: 1.55;
    margin-bottom: 6px;
    padding-left: 18px;
    position: relative;
  }
  .bullet-list li::before {
    content: "•";
    position: absolute;
    left: 4px;
    top: 0;
    color: #0A3D2E;
    font-size: 13px;
    line-height: 1.45;
  }
  .methodology-figure { margin-top: 10px; border: 1px solid #d9e5df; border-radius: 10px; padding: 8px; background: #fff; }
  .methodology-figure img { width: 100%; max-height: 430px; object-fit: contain; display: block; }
  .figure-caption { font-size: 10px; color: #5b6f64; margin-top: 8px; text-align: center; }
  .op-table { width: 100%; border-collapse: collapse; margin-top: var(--space-1); margin-bottom: var(--space-2); border: 1px solid #cfded5; }
  .op-table th { background: #0A3D2E; color: #fff; text-align: left; font-size: 10px; letter-spacing: 0.35px; text-transform: uppercase; padding: 8px; }
  .op-table td { border-top: 1px solid #dce8e1; padding: 7px 8px; font-size: 11px; color: #2f4a3d; vertical-align: top; line-height: 1.45; }
  .op-group td { background: #edf5f1; font-weight: 700; color: #0A3D2E; border-top: 1px solid #cfe0d7; }
  .op-subhead { font-weight: 700; color: #0A3D2E; }
  .exec-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 12px; margin-bottom: 14px; }
  .exec-card { border: 1px solid #dce7e1; border-radius: 10px; background: #fbfdfc; padding: 12px; }
  .exec-card-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.35px; color: #0A3D2E; margin-bottom: 8px; }
  .exec-kpi { font-size: 24px; font-weight: 700; color: #0A3D2E; margin-bottom: 10px; }
  .scope-bar { margin-bottom: 8px; }
  .scope-bar-top { display: flex; justify-content: space-between; font-size: 11px; color: #2b4a3c; margin-bottom: 4px; }
  .scope-bar-track { height: 7px; width: 100%; border-radius: 999px; background: #e7efea; overflow: hidden; }
  .scope-bar-fill { height: 100%; border-radius: 999px; }
  .insights-list { margin: 0; padding: 0; list-style: none; }
  .insights-list li {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 12px;
    color: #2f4a3d;
    line-height: 1.55;
    margin-bottom: 8px;
  }
  .insights-list li::before {
    content: "•";
    color: #274739;
    font-weight: 700;
    line-height: 1.55;
    flex: 0 0 8px;
    text-align: center;
  }
  .actions-table { width: 100%; border-collapse: collapse; border: 1px solid #dce5df; border-radius: 10px; overflow: hidden; table-layout: auto; }
  .actions-table th { text-align: left; font-size: 11px; color: #fff; background: #0A3D2E; padding: 9px 10px; letter-spacing: 0.4px; text-transform: uppercase; }
  .actions-table td { font-size: 12px; color: #2f4a3d; padding: 10px; border-top: 1px solid #edf3ef; vertical-align: middle; }
  .actions-table th:nth-child(2), .actions-table th:nth-child(3),
  .actions-table td:nth-child(2), .actions-table td:nth-child(3) {
    white-space: nowrap;
    text-align: center;
    width: 96px;
  }
  .actions-table th:nth-child(4),
  .actions-table td:nth-child(4) {
    white-space: nowrap;
    width: 118px;
  }
  .actions-table td:first-child {
    line-height: 1.45;
  }
  .pill-cell {
    padding: 8px 10px !important;
    height: 44px;
    vertical-align: middle;
  }
  .pill-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 28px;
    width: 100%;
  }
  .badge {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 72px;
    min-height: 26px;
    padding: 5px 12px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
    box-sizing: border-box;
    vertical-align: middle;
    margin: 0 auto;
    position: relative;
    top: -1px;
  }
  .badge-impact-high { color: #9b2f2f; background: #fce8e8; }
  .badge-impact-medium { color: #7a4a07; background: #fff3dc; }
  .badge-effort-low { color: #0f6d45; background: #e3f8ee; }
  .badge-effort-medium { color: #755b13; background: #fdf5db; }
  .inventory-table, .trend-table, .scope3-table { width: 100%; border-collapse: collapse; border: 1px solid #d6e3dc; margin-top: var(--space-1); margin-bottom: var(--space-2); }
  .inventory-table th, .trend-table th, .scope3-table th { background: #0A3D2E; color: #fff; text-align: left; font-size: 11px; padding: 9px; }
  .inventory-table td, .trend-table td, .scope3-table td { border-top: 1px solid #e5ede9; font-size: 12px; color: #2f4a3d; padding: 8px 9px; }
  .inventory-table td.num, .trend-table td.num, .scope3-table td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .chip-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 10px; }
  .chip-card { border: 1px solid #dce8e1; border-radius: 10px; background: #f7fbf9; padding: 10px; }
  .chip-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; color: #0A3D2E; font-weight: 700; }
  .chip-value { font-size: 18px; color: #0A3D2E; font-weight: 700; margin-top: 4px; }
  .insight-box { border: 1px solid #d6e6de; background: #f3faf6; border-left: 4px solid #0A3D2E; border-radius: 8px; padding: 10px 12px; margin-top: 12px; }
  .insight-text { font-size: 12px; color: #274739; line-height: 1.55; }
  .chart-bars { margin-top: 12px; margin-bottom: 14px; }
  .chart-row { margin-bottom: 9px; }
  .chart-meta { display: flex; justify-content: space-between; font-size: 11px; color: #2d4b3d; margin-bottom: 4px; }
  .chart-track { width: 100%; height: 8px; background: #e5efea; border-radius: 999px; overflow: hidden; }
  .chart-fill { height: 100%; border-radius: 999px; }
  .donut-wrap { display: flex; align-items: center; gap: 14px; margin-top: 10px; }
  .donut {
    width: 122px; height: 122px; border-radius: 50%;
    background: conic-gradient(#ef4444 0 var(--s1), #f59e0b var(--s1) calc(var(--s1) + var(--s2)), #2563eb calc(var(--s1) + var(--s2)) 100%);
    position: relative;
  }
  .donut::after { content: ""; position: absolute; inset: 24px; background: #fff; border-radius: 50%; }
  .legend { display: grid; gap: 5px; }
  .legend-item { display: flex; align-items: center; gap: 8px; font-size: 11px; color: #2b4a3c; }
  .dot { width: 10px; height: 10px; border-radius: 999px; display: inline-block; }

  /* Back cover */
  .back-cover { width: 800px; height: 1131px; background: #123b2f; display: flex; align-items: flex-end; justify-content: flex-end; padding: 56px 62px; }
  .powered-by-label { color: rgba(255,255,255,0.72); font-size: 15px; text-align: right; }
  .powered-by-name { color: #fff; font-family: 'Playfair Display', serif; font-size: 26px; text-align: right; margin-top: 2px; }
`;

export async function exportFullEmissionReportPdf(opts: FullEmissionReportExportOptions): Promise<void> {
  const user = opts.user;
  const sourceResults = opts.results;
  const results = withReportableTotals(sourceResults);
  const stationaryHtml = stationaryReportHtml(sourceResults);
  const exportStatus = officialExportTotals(sourceResults);
  const inventoryIncomplete = exportStatus.incomplete;
      const html2canvas = (await import("html2canvas")).default;
      const { default: jsPDF } = await import("jspdf");
      const isMariUser = opts.isMariUser;
      const fuelFramework = opts.fuelFramework;
      const downloadFileName = opts.fileName;

      const historicalByYear: Record<number, { scope1: number; scope2: number; scope3: number; total: number }> = {};
      if (user?.id) {
        const historyRows = await loadEmissionHistoryTrendRows(user.id);

        historyRows.forEach((row) => {
          if (fuelFramework === "epa") return;
          const dt = row?.created_at ? new Date(row.created_at) : null;
          if (!dt || Number.isNaN(dt.getTime())) return;
          const year = dt.getFullYear();
          if (historicalByYear[year]) return;
          const s1 = Number(row?.scope1_emissions || 0);
          const s2 = Number(row?.scope2_emissions || 0);
          const s3 = Number(row?.scope3_emissions || 0);
          historicalByYear[year] = { scope1: s1, scope2: s2, scope3: s3, total: s1 + s2 + s3 };
        });
      }

      const gasTotalsKg: Record<"CO2" | "CH4" | "N2O" | "CO2e", number> = { CO2: 0, CH4: 0, N2O: 0, CO2e: 0 };
      const epaAnnual = fuelFramework === "epa" && Boolean(sourceResults.stationaryVerified);
      let verifiedGasNote = "";
      let refrigerantCo2eKg = 0;
      if (epaAnnual) {
        if (exportStatus.scope1Kg != null) {
          const verifiedGases = verifiedScope1GasCo2eKg(sourceResults);
          if (verifiedGases) {
            gasTotalsKg.CO2 = verifiedGases.CO2;
            gasTotalsKg.CH4 = verifiedGases.CH4;
            gasTotalsKg.N2O = verifiedGases.N2O;
            refrigerantCo2eKg = verifiedGases.refrigerantCo2eKg;
            verifiedGasNote =
              "Verified Scope 1 gas CO2e. Refrigerant CO2e is fluorinated-gas CO2e, not CO2 mass. Leaked refrigerant kilograms are not included. Legacy refrigerant, legacy mobile, and historical vehicle rows are not included. Biogenic CO2 is not included.";
          }
        }
      } else if ((isMariUser || fuelFramework === "epa") && user?.id) {
        const [
          onRoadGasRows,
          onRoadDieselRows,
          nonRoadRows,
          roadVehicleRows,
          usaRows,
          altFuelRows,
          ventingRows,
        ] = await Promise.all([
          safeListLegacyTable("scope1_epa_on_road_gasoline_entries", user.id),
          safeListLegacyTable("scope1_epa_on_road_diesel_alt_fuel_entries", user.id),
          safeListLegacyTable("scope1_epa_non_road_vehicle_entries", user.id),
          safeListLegacyTable("ipcc_scope3_road_transport_vehicle_type_entries", user.id),
          safeListLegacyTable("ipcc_scope3_usa_gasoline_diesel_entries", user.id),
          safeListLegacyTable("ipcc_scope3_alternative_fuel_entries", user.id),
          safeListLegacyTable("ipcc_scope1_venting_entries", user.id),
        ]);

        const addBySelection = (rows: any[] | null | undefined) => {
          (rows || []).forEach((row: any) => {
            const val = Number(row?.emissions || 0);
            if (!Number.isFinite(val) || val <= 0) return;
            const selection = String(row?.emission_selection || "").toLowerCase();
            if (selection === "co2_only") gasTotalsKg.CO2 += val;
            else if (selection === "ch4_only") gasTotalsKg.CH4 += val;
            else if (selection === "n2o_only" || selection === "no2_only") gasTotalsKg.N2O += val;
            else gasTotalsKg.CO2e += val;
          });
        };

        addBySelection(onRoadGasRows);
        addBySelection(onRoadDieselRows);
        addBySelection(nonRoadRows);
        addBySelection(roadVehicleRows);
        addBySelection(usaRows);
        addBySelection(altFuelRows);

        ventingRows.forEach((row: any) => {
          const breakdown = row?.result?.breakdown;
          if (!Array.isArray(breakdown)) return;
          breakdown.forEach((b: any) => {
            const gas = String(b?.gas || "").toUpperCase();
            const co2eKg = Number(b?.co2eKg || 0);
            if (!Number.isFinite(co2eKg) || co2eKg <= 0) return;
            if (gas === "CO2") gasTotalsKg.CO2 += co2eKg;
            else if (gas === "CH4") gasTotalsKg.CH4 += co2eKg;
            else if (gas === "N2O" || gas === "NO2") gasTotalsKg.N2O += co2eKg;
            else gasTotalsKg.CO2e += co2eKg;
          });
        });
      }

      const generatedAt = new Date();
      const loadedProfile = user?.id
        ? await loadReportProfile(user)
        : { company: "Organization", headerName: "User" };
      const company = opts.organizationName?.trim() || loadedProfile.company;
      const activityAnswer = (code: string) => opts.activityAnswers?.[code];
      const applicabilityLabel = (answer: boolean | null | undefined) =>
        answer === false ? "Rationale to Exclude" : "Applicability";
      const processAnswer = activityAnswer("pta");
      const heatAnswer = activityAnswer("buy_heat");
      const processRationale = boundaryRationale("Process emissions", processAnswer, true);
      const heatRationale = boundaryRationale("Purchased heat", heatAnswer);
      const unaskedCategory =
        "This category was not asked on its own. A general value-chain answer does not decide it. It is not recorded here and is not a verified zero.";
      const partialInventory = exportStatus.inventory === "partial" || exportStatus.incomplete;
      const accordance = partialInventory
        ? "Uses Greenhouse Gas Protocol category methods for the sources that are recorded. It does not claim that this inventory meets the full requirements of those standards."
        : "Has been prepared in accordance with the requirements of the Greenhouse Gas Protocol reporting standards (Corporate Accounting and Reporting Standard, 2004; Corporate Value Chain Accounting and Reporting Standard, 2011).";
      const completenessPrinciple = partialInventory
        ? "Completeness: A complete inventory accounts for every relevant source. Sources omitted from this export are identified and are not treated as verified zeros."
        : "Completeness: The calculation captures all emitted GHGs. If any emission sources are omitted, clear and detailed justifications are given.";
      const quantifiedObjective = partialInventory
        ? "Show recorded Scope 1 quantities. Scopes that are not recorded are not treated as zero."
        : "Quantify emissions across Scope 1, Scope 2, and relevant Scope 3 categories.";
      const selectedReportingYear = sourceResults.annualReporting?.reportingYear ?? null;
      const facilityBoundary = (opts.facilityBoundary || "Whole organization").trim() || "Whole organization";
      const periodBase =
        fuelFramework === "epa" && selectedReportingYear
          ? String(selectedReportingYear)
          : generatedAt.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      const period = `${periodBase} · ${facilityBoundary}`;
      const year =
        fuelFramework === "epa" && selectedReportingYear
          ? String(selectedReportingYear)
          : String(generatedAt.getFullYear());
      const nextIterationStart = new Date(generatedAt);
      nextIterationStart.setDate(nextIterationStart.getDate() + 1);
      let reportPeriodStart = `01/01/${year}`;
      let reportPeriodEnd = generatedAt.toLocaleDateString("en-GB");
      let nextIterationStartText = nextIterationStart.toLocaleDateString("en-GB");
      const fmt = (n: number) => String(Math.round((n / 1000) * 1000000) / 1000000);
      const scope1AnnualKg = epaAnnual ? exportStatus.scope1Kg : results.totals.scope1;
      const scope2AnnualKg = epaAnnual ? exportStatus.scope2Kg : results.totals.scope2;
      // Same verified Scope 3 aggregation as dashboard / CSV (null when unavailable).
      const scope3AnnualKg = exportStatus.scope3Kg;
      const grandAnnualKg = epaAnnual
        ? exportStatus.grandKg
        : scope1AnnualKg == null || scope2AnnualKg == null
          ? null
          : scope1AnnualKg + scope2AnnualKg + (scope3AnnualKg ?? 0);
      const annualText = (kg: number | null, emptyLabel: string) => (kg == null ? emptyLabel : fmt(kg));
      const scope2Text = annualText(scope2AnnualKg, "Not recorded");
      const scope3Text = annualText(scope3AnnualKg, "Legacy excluded");
      if (epaAnnual && selectedReportingYear) {
        reportPeriodStart = `reporting year ${year}`;
        reportPeriodEnd = `only records whose stored period is in ${year}`;
        nextIterationStartText = "the next selected reporting year";
      }
      const scope1Text = annualText(scope1AnnualKg, "Unavailable");
      const biogenicSentence = epaAnnual
        ? `${exportStatus.biogenicLabel}. GWP AR5. This quantity is not included in Scope 1 or the total.`
        : "";
      const grandText = annualText(
        grandAnnualKg,
        exportStatus.inventory === "partial" ? "Partial" : "Unavailable"
      );
      const pct = (value: number, total: number) => (total > 0 ? ((value / total) * 100).toFixed(1) : "0.0");
      const pctDisplay = (value: number, total: number) => {
        if (total <= 0) return "0.0";
        const p = (value / total) * 100;
        if (p > 0 && p < 0.1) return "<0.1";
        return p.toFixed(1);
      };
      const pctBarWidth = (value: number, total: number) => {
        if (total <= 0) return "0";
        const p = (value / total) * 100;
        if (p > 0 && p < 0.5) return "0.5";
        return p.toFixed(1);
      };
      const dominantScope = [
        { name: "Scope 1", value: scope1AnnualKg ?? 0 },
        { name: "Scope 2", value: scope2AnnualKg ?? 0 },
        { name: "Scope 3", value: scope3AnnualKg ?? 0 },
      ].sort((a, b) => b.value - a.value)[0];
      const topScope3Drivers = [...results.scope3]
        .filter((r) => r.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, 2)
        .map((r) => r.label)
        .join(" and ");
      const scope1Share = inventoryShare(scope1AnnualKg, grandAnnualKg);
      const scope2Share = inventoryShare(scope2AnnualKg, grandAnnualKg);
      const scope3Share = inventoryShare(scope3AnnualKg, grandAnnualKg);
      const totalShare = grandAnnualKg == null ? "—" : "100.0%";
      const verifiedScope2 = scope2AnnualKg != null ? reportableScope2Rows(results) : null;
      const scope2Source = verifiedScope2 ?? results.scope2;
      const allRows = [
        ...results.scope1.map((r) => ({ scope: "Scope 1", label: r.label, value: r.value })),
        ...scope2Source.map((r) => ({ scope: "Scope 2", label: r.label, value: r.value })),
        ...(scope3AnnualKg == null ? [] : results.scope3.map((r) => ({ scope: "Scope 3", label: r.label, value: r.value }))),
      ].filter((r) => r.value > 0);

      const classifyBucket = (label: string, scope: string) => {
        const v = label.toLowerCase();
        if (/waste|end.?of.?life/.test(v)) return "Waste";
        if (/transport|travel|commut|vehicle|mobile|logistics|on-road|non-road/.test(v)) return "Transport";
        if (/purchased goods|capital|materials|services|processing|use of sold|investments/.test(v)) return "Materials";
        if (scope === "Scope 2" || /electricity|fuel|heat|steam|power|energy/.test(v)) return "Energy";
        return "Energy";
      };

      const bucketTotals = allRows.reduce(
        (acc, row) => {
          const key = classifyBucket(row.label, row.scope);
          acc[key] += row.value;
          return acc;
        },
        { Energy: 0, Transport: 0, Materials: 0, Waste: 0 }
      );

      const scope1Rows = [...results.scope1].filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
      const scope2Rows = [...scope2Source].filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
      const scope3Sorted = [...results.scope3].filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
      const topCount = Math.max(1, Math.ceil(scope3Sorted.length * 0.2));
      const topShare = scope3Sorted.slice(0, topCount).reduce((sum, r) => sum + r.value, 0);
      const topSharePct = pct(topShare, results.totals.scope3);

      const monthLabel = (dateValue: string) => {
        const dt = new Date(dateValue);
        if (Number.isNaN(dt.getTime())) return dateValue;
        return dt.toLocaleDateString(undefined, { month: "short", year: "numeric" });
      };

      const extractRowKg = (row: any): number => {
        const direct = Number(row?.emissions ?? row?.total_emissions_kg ?? row?.co2e_kg ?? 0);
        if (Number.isFinite(direct) && direct > 0) return direct;
        const resultObj = row?.result || {};
        const fromResult = Number(
          resultObj?.totalCO2e_kg ??
          resultObj?.total_co2e_kg ??
          resultObj?.co2e_kg ??
          resultObj?.emissions_kg ??
          0
        );
        return Number.isFinite(fromResult) && fromResult > 0 ? fromResult : 0;
      };

      const ipccMonthlySources = [
        ...(epaAnnual ? [] : [{ label: "Vehicular", table: "ipcc_scope1_vehicular_entries" }]),
        { label: "Kitchen", table: "ipcc_scope1_kitchen_entries" },
        { label: "Power", table: "ipcc_scope1_power_entries" },
        { label: "Heating", table: "ipcc_scope1_heating_entries" },
      ];

      const ipccMonthlyRows = user?.id
        ? (
            await Promise.all(
              ipccMonthlySources.map(async (source) => {
                const data = await safeListLegacyTable(source.table, user.id, {
                  order: { column: "month_start", ascending: false },
                });

                const monthly = data
                  .filter((row) => row?.month_start)
                  .map((row) => ({
                    monthStart: String(row.month_start),
                    kg: extractRowKg(row),
                  }))
                  .filter((row) => row.kg > 0)
                  .slice(0, 12)
                  .sort((a, b) => new Date(a.monthStart).getTime() - new Date(b.monthStart).getTime());

                return { label: source.label, monthly };
              })
            )
          ).filter((row) => row.monthly.length > 0)
        : [];

      const logisticsDriver = allRows
        .filter((r) => /transport|travel|commut|logistics|vehicle|mobile|on-road|non-road/i.test(r.label))
        .reduce((sum, r) => sum + r.value, 0);
      const supplyChainDriver = allRows
        .filter((r) => /purchased goods|capital|services|processing|use of sold|investments/i.test(r.label))
        .reduce((sum, r) => sum + r.value, 0);
      const energyKg =
        scope1AnnualKg == null && scope2AnnualKg == null
          ? null
          : Math.max(0, (scope1AnnualKg ?? 0) + (scope2AnnualKg ?? 0) - logisticsDriver);
      const supplyKg = scope3AnnualKg == null ? null : supplyChainDriver;
      const logisticsKg = logisticsDriver > 0 ? logisticsDriver : null;

      const currentYearNum = generatedAt.getFullYear();
      const prevYear1 = currentYearNum - 1;
      const prevYear2 = currentYearNum - 2;
      const hasPreviousYearValues =
        Boolean(historicalByYear[prevYear1]) || Boolean(historicalByYear[prevYear2]);
      const y1 = historicalByYear[prevYear2];
      const y2 = historicalByYear[prevYear1];
      const gasRows = [
        { gas: "CO2", value: gasTotalsKg.CO2 },
        { gas: "CH4", value: gasTotalsKg.CH4 },
        { gas: "N2O", value: gasTotalsKg.N2O },
        { gas: "CO2e (other/mixed)", value: gasTotalsKg.CO2e },
        { gas: "Fluorinated gases / refrigerant CO2e", value: refrigerantCo2eKg },
      ].filter((r) => r.value > 0);
      const gasGrand = gasRows.reduce((sum, r) => sum + r.value, 0);
      const hasGasBreakdown = (isMariUser || fuelFramework === "epa") && gasGrand > 0;

      const topScope1Category = [...results.scope1].filter((r) => r.value > 0).sort((a, b) => b.value - a.value)[0];
      const topScope2Category = scope2Rows[0];
      const upstreamScope3Rows = [...results.scope3]
        .filter((r) => ["purchased_goods", "capital_goods", "fuel_energy", "upstream_transport", "waste", "business_travel", "employee_commuting"].includes(r.key) && r.value > 0)
        .sort((a, b) => b.value - a.value);
      const downstreamScope3Rows = [...results.scope3]
        .filter((r) => ["investments", "downstream_transport", "end_of_life", "processing_sold", "use_of_sold", "facilitated"].includes(r.key) && r.value > 0)
        .sort((a, b) => b.value - a.value);
      const topScope3UpstreamCategory = upstreamScope3Rows[0];
      const topScope3DownstreamCategory = downstreamScope3Rows[0];
      const topDriverName = [
        { name: "energy operations", value: energyKg ?? 0 },
        { name: "supply chain activities", value: supplyKg ?? 0 },
        { name: "logistics and mobility", value: logisticsKg ?? 0 },
      ].sort((a, b) => b.value - a.value)[0].name;

      const keyInsights = grandAnnualKg != null && grandAnnualKg > 0
        ? [
            `${dominantScope.name} emissions dominate (${pct(dominantScope.value, grandAnnualKg)}%) and are currently the main decarbonization lever.`,
            scope3AnnualKg != null && topScope3Drivers
              ? `Scope 3 concentration is highest in ${topScope3Drivers}, indicating value-chain hotspots.`
              : missingScopeNote("Scope 3"),
            scope2AnnualKg != null && topScope2Category
              ? `${topScope2Category.label} is the largest controllable energy-related source in Scope 2.`
              : missingScopeNote("Scope 2"),
          ]
        : [
            "Missing scopes are not recorded. They are not verified zeros, and a share of a complete inventory is not shown.",
          ];

      const scopeKeyToTable: Record<string, string> = {
        fuel: "scope1_fuel_entries",
        mobile: "scope1_epa_mobile_fuel_entries",
        onroad_gas: "scope1_epa_on_road_gasoline_entries",
        onroad_diesel: "scope1_epa_on_road_diesel_alt_fuel_entries",
        nonroad: "scope1_epa_non_road_vehicle_entries",
        heatsteam: "scope2_heatsteam_entries_epa",
        flaring: "ipcc_scope1_flaring_entries",
        venting: "ipcc_scope1_venting_entries",
        vehicular: "ipcc_scope1_vehicular_entries",
        kitchen: "ipcc_scope1_kitchen_entries",
        power: "ipcc_scope1_power_entries",
        heating: "ipcc_scope1_heating_entries",
        electricity: "scope2_electricity_subanswers",
        purchased_goods: "scope3_purchased_goods_services",
        capital_goods: "scope3_capital_goods",
        fuel_energy: "scope3_fuel_energy_activities",
        upstream_transport: "scope3_upstream_transportation",
        waste: "scope3_waste_generated",
        business_travel: "scope3_business_travel",
        employee_commuting: "scope3_employee_commuting",
        investments: "scope3_investments",
        downstream_transport: "scope3_downstream_transportation",
        end_of_life: "scope3_end_of_life_treatment",
        processing_sold: "scope3_processing_sold_products",
        use_of_sold: "scope3_use_of_sold_products",
        refrigerant: "scope1_refrigerant_entries",
        passenger: "scope1_passenger_vehicle_entries",
        delivery: "scope1_delivery_vehicle_entries",
        epa_scope1_heat_steam: "scope1_heatsteam_entries_epa",
        facilitated: "scope3_facilitated_emissions",
      };

      const detailGroupCandidates = [
        "fuel_type",
        "fuel",
        "category",
        "sub_category",
        "type",
        "vehicle_type",
        "energy_source",
        "source",
        "activity_type",
        "material_type",
        "waste_type",
        "travel_type",
        "transport_mode",
        "investment_type",
      ];

      const gasLabelMap: Record<string, "CO2" | "CH4" | "N2O" | "Other"> = {
        co2_only: "CO2",
        ch4_only: "CH4",
        n2o_only: "N2O",
        no2_only: "N2O",
      };

      const extractEmissionKg = (row: any): number => {
        const direct = Number(row?.emissions || 0);
        if (Number.isFinite(direct) && direct > 0) return direct;
        const rowData = row?.row_data;
        if (rowData && typeof rowData === "object") {
          const rd = Number((rowData as any).emissions || (rowData as any).totalCO2e_kg || 0);
          if (Number.isFinite(rd) && rd > 0) return rd;
        }
        const resultObj = row?.result;
        if (resultObj && typeof resultObj === "object") {
          const rr = Number((resultObj as any).totalCO2e_kg || (resultObj as any).total_co2e_kg || 0);
          if (Number.isFinite(rr) && rr > 0) return rr;
        }
        return 0;
      };

      const extractGasBreakdown = (rows: any[]): Record<string, number> => {
        const totals: Record<string, number> = { CO2: 0, CH4: 0, N2O: 0, Other: 0 };
        (rows || []).forEach((row: any) => {
          const emissionSelection = String(row?.emission_selection || "").toLowerCase();
          const rowEmission = extractEmissionKg(row);
          if (emissionSelection && rowEmission > 0) {
            const mapped = gasLabelMap[emissionSelection] || "Other";
            totals[mapped] += rowEmission;
          }

          const resultObj = row?.result;
          if (resultObj && typeof resultObj === "object") {
            const breakdown = (resultObj as any).breakdown;
            if (Array.isArray(breakdown)) {
              breakdown.forEach((b: any) => {
                const gas = String(b?.gas || "").toUpperCase();
                const kg = Number(b?.co2eKg ?? b?.co2e_kg ?? b?.kg ?? 0);
                if (!Number.isFinite(kg) || kg <= 0) return;
                if (gas === "CO2") totals.CO2 += kg;
                else if (gas === "CH4") totals.CH4 += kg;
                else if (gas === "N2O" || gas === "NO2") totals.N2O += kg;
                else totals.Other += kg;
              });
            }

            const co2Kg = Number((resultObj as any).co2_kg ?? (resultObj as any).co2Kg ?? 0);
            const ch4Kg = Number((resultObj as any).ch4_kg ?? (resultObj as any).ch4Kg ?? 0);
            const n2oKg = Number((resultObj as any).n2o_kg ?? (resultObj as any).n2oKg ?? 0);
            if (Number.isFinite(co2Kg) && co2Kg > 0) totals.CO2 += co2Kg;
            if (Number.isFinite(ch4Kg) && ch4Kg > 0) totals.CH4 += ch4Kg;
            if (Number.isFinite(n2oKg) && n2oKg > 0) totals.N2O += n2oKg;
          }
        });
        return totals;
      };

      const scopeTotalByName = (scopeName: string) =>
        scopeName === "Scope 1"
          ? (scope1AnnualKg ?? results.totals.scope1)
          : scopeName === "Scope 2"
            ? (scope2AnnualKg ?? results.totals.scope2)
            : (scope3AnnualKg ?? results.totals.scope3);

      const buildCategoryDrilldown = async (
        category: { key: string; label: string; value: number } | undefined,
        scopeName: string
      ) => {
        if (!category || !user?.id || category.value <= 0) return "";
        const table = scopeKeyToTable[category.key];
        if (!table) return `${scopeName} top contributor is ${category.label} (${pct(category.value, scopeTotalByName(scopeName))}%).`;

        const detailKey = Object.entries(scopeKeyToTable).find(([, t]) => t === table)?.[0] ?? category.key;
        let rows = await loadLegacyCategoryDetailRows(detailKey, user.id, {
          variant: fuelFramework === "epa" ? "epa_ipcc" : "uk",
          fuelFramework,
        });
        if (!rows.length) {
          rows = await safeListLegacyTable(table, user.id, {
            emission_framework: category.key === "fuel" ? fuelFramework : undefined,
          });
        }

        if (!rows.length) {
          return `${scopeName} top contributor is ${category.label} (${pct(category.value, scopeTotalByName(scopeName))}%).`;
        }

        const rankedEntries = rows
          .map((row: any) => ({ row, kg: extractEmissionKg(row) }))
          .filter((entry) => entry.kg > 0)
          .sort((a, b) => b.kg - a.kg);
        const largestEntry = rankedEntries[0];

        const gasFocusedKeys = new Set([
          "vehicular",
          "venting",
          "flaring",
          "mobile",
          "onroad_gas",
          "onroad_diesel",
          "nonroad",
          "fuel",
          "kitchen",
          "power",
          "heating",
        ]);
        if (gasFocusedKeys.has(category.key)) {
          const gasTotals = extractGasBreakdown(rows);
          const topGas = Object.entries(gasTotals)
            .filter(([, val]) => Number(val) > 0)
            .sort((a, b) => Number(b[1]) - Number(a[1]))[0];
          if (topGas) {
            const gasPct = category.value > 0 ? ((Number(topGas[1]) / category.value) * 100).toFixed(1) : "0.0";
            return `${scopeName} top contributor is ${category.label} (${pct(category.value, scopeTotalByName(scopeName))}%); dominant gas composition is ${topGas[0]} (~${gasPct}%).`;
          }
        }

        let groupingColumn = "";
        for (const c of detailGroupCandidates) {
          if (rows.some((r: any) => typeof r?.[c] === "string" && String(r[c]).trim().length > 0)) {
            groupingColumn = c;
            break;
          }
        }

        if (!groupingColumn) {
          if (largestEntry) {
            const row = largestEntry.row;
            const subCategoryValue =
              detailGroupCandidates
                .map((key) => row?.[key])
                .find((v) => typeof v === "string" && String(v).trim().length > 0) || "";
            const monthValue =
              typeof row?.month_start === "string" && row.month_start
                ? monthLabel(row.month_start)
                : "";
            const entryPct = category.value > 0 ? ((largestEntry.kg / category.value) * 100).toFixed(1) : "0.0";
            if (subCategoryValue) {
              return `${scopeName} drilldown: ${category.label} leads at ${pct(category.value, scopeTotalByName(scopeName))}%; largest sub-category is ${String(subCategoryValue)} (~${entryPct}% of ${category.label}).`;
            }
            if (monthValue) {
              return `${scopeName} drilldown: ${category.label} leads at ${pct(category.value, scopeTotalByName(scopeName))}%; largest recorded month is ${monthValue} (${formatTonnes(largestEntry.kg)} tCO2e, ~${entryPct}% of ${category.label}).`;
            }
            return `${scopeName} drilldown: ${category.label} leads at ${pct(category.value, scopeTotalByName(scopeName))}%; largest single entry is ${formatTonnes(largestEntry.kg)} tCO2e (~${entryPct}% of ${category.label}).`;
          }
          return `${scopeName} drilldown: ${category.label} leads at ${pct(category.value, scopeTotalByName(scopeName))}% with ${rows.length} recorded entries.`;
        }

        const grouped = rows.reduce((acc: Record<string, number>, row: any) => {
          const key = String(row?.[groupingColumn] || "Other").trim() || "Other";
          acc[key] = (acc[key] || 0) + extractEmissionKg(row);
          return acc;
        }, {} as Record<string, number>);

        const topGroup = Object.entries(grouped).sort((a, b) => Number(b[1]) - Number(a[1]))[0];
        if (!topGroup) {
          return `${scopeName} top contributor is ${category.label} (${pct(category.value, scopeTotalByName(scopeName))}%).`;
        }

        const groupPct = category.value > 0 ? ((Number(topGroup[1]) / category.value) * 100).toFixed(1) : "0.0";
        return `${scopeName} top contributor is ${category.label} (${pct(category.value, scopeTotalByName(scopeName))}%); within this category, ${topGroup[0]} is highest (~${groupPct}%).`;
      };

      const scope1ContributorInsight = await buildCategoryDrilldown(topScope1Category, "Scope 1");
      const scope2ContributorInsight = await buildCategoryDrilldown(topScope2Category, "Scope 2");
      const scope3UpstreamContributorInsight = await buildCategoryDrilldown(topScope3UpstreamCategory, "Scope 3 upstream");
      const scope3DownstreamContributorInsight = await buildCategoryDrilldown(topScope3DownstreamCategory, "Scope 3 downstream");

      const scope1Insight = topScope1Category
        ? `${topScope1Category.label} contributes the largest share of Scope 1 (${pct(topScope1Category.value, results.totals.scope1)}%).`
        : "Scope 1 emissions are currently low or unavailable.";
      const scope2Insight = scope2AnnualKg == null
        ? missingScopeNote("Scope 2")
        : scope2AnnualKg > 0
          ? `Scope 2 is split across available electricity and heat sources and accounts for ${inventoryShare(scope2AnnualKg, grandAnnualKg)} of the verified inventory.`
          : "Scope 2 has a verified total of zero for this reporting period.";
      const scope1Second = scope1Rows[1];
      const scope1ManagementInsight = topScope1Category
        ? `Prioritize ${topScope1Category.label} first (${pct(topScope1Category.value, results.totals.scope1)}% of Scope 1)${scope1Second ? `, then ${scope1Second.label} (${pct(scope1Second.value, results.totals.scope1)}%)` : ""}; this sequence gives the highest near-term abatement leverage.`
        : "Increase Scope 1 data capture cadence to identify stable reduction levers.";
      const scope2Second = scope2Rows[1];
      const scope2ManagementInsight = topScope2Category
        ? `Set procurement and efficiency targets around ${topScope2Category.label}${scope2Second ? ` while tracking ${scope2Second.label} as secondary driver` : ""}; review monthly intensity (kg CO2e per activity unit) to validate gains.`
        : "Broaden Scope 2 source-level inputs before setting procurement targets.";
      const upstreamShare = results.totals.scope3 > 0 ? ((upstreamScope3Rows.reduce((s, r) => s + r.value, 0) / results.totals.scope3) * 100).toFixed(1) : "0.0";
      const downstreamShare = results.totals.scope3 > 0 ? ((downstreamScope3Rows.reduce((s, r) => s + r.value, 0) / results.totals.scope3) * 100).toFixed(1) : "0.0";
      const scope3ManagementInsight = scope3AnnualKg == null
        ? ""
        : `Scope 3 mix is ${upstreamShare}% upstream vs ${downstreamShare}% downstream; allocate governance and supplier/customer engagement budget in this proportion for better execution alignment.`;
      const driversInsight = grandAnnualKg == null
        ? "Verified quantities are shown on their own. Shares of a complete inventory are not shown because other scopes are not recorded."
        : `Emissions are structurally driven by ${topDriverName}, based on current activity concentration.`;

      const buildActionFromLabel = (label: string): { action: string; impact: "High" | "Medium"; effort: "Low" | "Medium"; timeline: string } => {
        const v = label.toLowerCase();
        if (v.includes("purchased") || v.includes("capital") || v.includes("services")) {
          return { action: "Engage suppliers on low-carbon purchasing criteria and material substitutions.", impact: "High", effort: "Medium", timeline: "6-12 months" };
        }
        if (v.includes("transport") || v.includes("travel") || v.includes("commuting") || v.includes("vehicle") || v.includes("mobile")) {
          return { action: "Optimize mobility and logistics routes; shift to lower-emission transport modes.", impact: "High", effort: "Medium", timeline: "3-9 months" };
        }
        if (v.includes("electricity") || v.includes("heat") || v.includes("steam") || v.includes("power")) {
          return { action: "Improve energy efficiency and increase renewable electricity procurement.", impact: "High", effort: "Medium", timeline: "6-18 months" };
        }
        if (v.includes("waste") || v.includes("end of life")) {
          return { action: "Reduce waste intensity and improve recycling/diversion controls.", impact: "Medium", effort: "Low", timeline: "1-6 months" };
        }
        if (v.includes("investments")) {
          return { action: "Introduce climate criteria into portfolio screening and engagement.", impact: "Medium", effort: "Low", timeline: "3-6 months" };
        }
        return { action: "Establish monthly emissions governance and performance tracking routines.", impact: "Medium", effort: "Low", timeline: "1-3 months" };
      };

      const prioritizedActions = dedupeActions(
        [...allRows]
          .sort((a, b) => b.value - a.value)
          .map((r) => buildActionFromLabel(r.label)),
      );
      const actionsTitle = prioritizedActions.length < 5 ? "Priority Actions" : "Top 5 Actions (Prioritized)";
      const scope1BarLabel = grandAnnualKg == null && scope1AnnualKg != null ? `${scope1Text} tCO2e` : scope1Share;
      const reviewHeld =
        (sourceResults.mobileVerified?.reviewHeldCount ?? 0) +
        (sourceResults.refrigerantVerified?.reviewHeldCount ?? 0) +
        (sourceResults.stationaryVerified?.reviewHeldCount ?? 0);
      const overlapSentence = reviewHeld > 0
        ? "Records held for overlap review stay stored and are not in the official total, so this inventory remains partial. A distinct source identity resolves the hold."
        : "No record in this export is held out of the official total for overlap review.";

      const reportHtml = `
      <div class="report">
        <div class="cover">
          <div class="cover-border-top"></div><div class="cover-border-bottom"></div><div class="cover-border-left"></div><div class="cover-border-right"></div>
          <div class="cover-inner">
            <div class="cover-header">
              <div class="cover-logo-wrap">
                <img src="/new_logo.png" alt="Rethink Carbon logo" />
              </div>
              <div class="cover-year">${escapeHtml(year)}</div>
            </div>
            <div class="cover-body">
              <div class="cover-title">Carbon Emissions Report</div>
              <div class="cover-company">${escapeHtml(company)}</div>
              <div class="cover-period">${escapeHtml(period)}</div>
            </div>
            <div class="cover-footer">This report contains proprietary and confidential information of ${escapeHtml(company)} and is intended solely for internal use and authorized stakeholders.</div>
          </div>
        </div>
        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="toc-title">Table of Contents</div>
            <ul class="toc-list">
              <li class="toc-item"><span>1. About Rethink Carbon</span><span>03</span></li>
              <li class="toc-item"><span>2. Executive Summary</span><span>04</span></li>
              <li class="toc-item"><span>3. Introduction</span><span>05</span></li>
              <li class="toc-item"><span>4. Methodology Overview</span><span>06</span></li>
              <li class="toc-item"><span>5. Operational Boundaries</span><span>07</span></li>
              <li class="toc-item"><span>6. Emissions Inventory</span><span>09</span></li>
              <li class="toc-item"><span>7. Scope 1 / Scope 2 / Scope 3 Analysis</span><span>10-12</span></li>
              <li class="toc-item"><span>8. Emissions Drivers Analysis</span><span>13</span></li>
              ${hasPreviousYearValues ? `<li class="toc-item"><span>9. Full Detail & Trend Analysis</span><span>14</span></li>` : ""}
            </ul>
            <div class="page-number">2</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">About Rethink Carbon</div>
            <div class="about-box">
              <div class="about-text" style="margin-bottom:0;">
                Rethink Carbon is an AI-powered climate intelligence platform designed to help organizations measure,
                understand, and reduce their greenhouse gas (GHG) emissions. The platform enables companies to move
                beyond basic carbon accounting by providing actionable insights, scenario analysis, and data-driven
                decarbonization strategies.
                <br /><br />
                By combining robust emissions calculation methodologies with advanced analytics, Rethink Carbon supports
                organizations in transitioning from compliance-focused reporting to performance-driven sustainability.
              </div>
            </div>
            <div class="page-number">3</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="page-title">Executive Summary</div><div class="page-divider"></div>
            ${sourceResults.stationaryVerified ? `<p class="body-text">${escapeHtml(exportStatus.statusLabel)}</p>` : ""}
            <div class="exec-grid">
              <div class="exec-card">
                <div class="exec-card-title">A. Emissions Snapshot</div>
                <div class="exec-kpi">${grandAnnualKg == null ? "Partial" : `${grandText} tCO2e`}</div>
                ${scope1AnnualKg != null && grandAnnualKg == null ? `<p class="body-text">Recorded Scope 1: ${escapeHtml(scope1Text)} tCO2e. The grand total stays partial because other scopes are not recorded.</p>` : ""}

                <div class="scope-bar">
                  <div class="scope-bar-top"><span>Scope 1</span><span>${scope1BarLabel}</span></div>
                  <div class="scope-bar-track"><div class="scope-bar-fill" style="width:${scope1AnnualKg != null && grandAnnualKg != null ? pct(scope1AnnualKg, grandAnnualKg) : "0"}%;background:#e11d48;"></div></div>
                </div>
                <div class="scope-bar">
                  <div class="scope-bar-top"><span>Scope 2</span><span>${scope2Share}</span></div>
                  <div class="scope-bar-track"><div class="scope-bar-fill" style="width:${scope2AnnualKg != null && grandAnnualKg != null ? pct(scope2AnnualKg, grandAnnualKg) : "0"}%;background:#f59e0b;"></div></div>
                </div>
                <div class="scope-bar">
                  <div class="scope-bar-top"><span>Scope 3</span><span>${scope3Share}</span></div>
                  <div class="scope-bar-track"><div class="scope-bar-fill" style="width:${scope3AnnualKg != null && grandAnnualKg != null ? pct(scope3AnnualKg, grandAnnualKg) : "0"}%;background:#2563eb;"></div></div>
                </div>
              </div>
              <div class="exec-card">
                <div class="exec-card-title">B. Key Insights</div>
                <ul class="insights-list">
                  ${keyInsights.map((insight) => `<li>${escapeHtml(insight)}</li>`).join("")}
                </ul>
              </div>
            </div>

            <div class="exec-card-title" style="margin-bottom:8px;">${escapeHtml(actionsTitle)}</div>
            <table class="actions-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Impact</th>
                  <th>Effort</th>
                  <th>Timeline</th>
                </tr>
              </thead>
              <tbody>
                ${prioritizedActions.map((item) => `
                  <tr>
                    <td>${escapeHtml(item.action)}</td>
                    <td class="pill-cell"><div class="pill-wrap"><span class="badge ${item.impact === "High" ? "badge-impact-high" : "badge-impact-medium"}">${item.impact}</span></div></td>
                    <td class="pill-cell"><div class="pill-wrap"><span class="badge ${item.effort === "Low" ? "badge-effort-low" : "badge-effort-medium"}">${item.effort}</span></div></td>
                    <td>${escapeHtml(item.timeline)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>

            <div class="grand-total"><div class="grand-total-label">${grandAnnualKg == null ? "GRAND TOTAL — NOT A COMPLETE ANNUAL TOTAL" : "GRAND TOTAL EMISSIONS"}</div><div class="grand-total-value">${grandAnnualKg == null ? grandText : `${grandText} tCO2e`}</div></div>
            <div class="page-number">4</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">1. Introduction</div>
            <div class="subsection-title">1.1. About This Report</div>

            <p class="body-text">
              This report contains the carbon footprint of the organization — ${escapeHtml(company)} for the reporting period Y-${escapeHtml(year)}: ${escapeHtml(reportPeriodStart)} to ${escapeHtml(reportPeriodEnd)}.
              The purpose of this report is to disseminate the inventory of greenhouse gas (GHG) emissions with great attention to the accounting principles of
              relevance, accuracy, consistency, completeness and transparency.
            </p>
            ${biogenicSentence ? `<p class="body-text">${escapeHtml(biogenicSentence)}</p>` : ""}

            <p class="body-text">
              This report is intended for all stakeholders interested in the GHG emissions inventory and the associated reporting structure and explanations.
            </p>

            <p class="body-text">This report:</p>
            <ul class="bullet-list">
              <li>Covers the footprint of the entire organization: ${escapeHtml(company)}.</li>
              <li>${escapeHtml(accordance)}</li>
            </ul>

            <p class="body-text">
              The reporting period covered in this document is ${escapeHtml(reportPeriodStart)} to ${escapeHtml(reportPeriodEnd)}. The period of the next iteration of this footprint is expected to be of the same length,
              starting from the first day following this reporting period (${escapeHtml(nextIterationStartText)}). Any deviation from this will be mentioned in communication at the time of publication.
            </p>

            <p class="body-text">The objective of this report is to:</p>
            <ul class="bullet-list">
              <li>${escapeHtml(quantifiedObjective)}</li>
              <li>Identify key emissions drivers and operational hotspots.</li>
              <li>Provide benchmarking and performance insights.</li>
              <li>Highlight actionable opportunities for emissions reduction.</li>
              <li>Support internal decision-making and external reporting requirements.</li>
            </ul>

            <p class="body-text">
              This document is intended for use by management, sustainability teams, investors, and other stakeholders involved in climate-related decision-making.
            </p>

            <div class="page-number">5</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">Methodology Overview</div>

            <p class="body-text">
              ${partialComplianceSentence()} The Greenhouse Gas Protocol is a standard jointly developed by the World Resources Institute and the World Business Council for Sustainable Development.
              The Greenhouse Gas Protocol provides comprehensive, standardized frameworks for quantifying and managing GHG emissions across private and public sector operations, value chains, and mitigation efforts.
            </p>

            <p class="body-text">Five key accounting principles are central to the Greenhouse Gas Protocol methodology:</p>
            <ul class="bullet-list">
              <li><strong>Relevance:</strong> Ensure that the GHG data collection accurately records and presents all relevant emissions from the organization.</li>
              <li><strong>${escapeHtml(completenessPrinciple)}</strong></li>
              <li><strong>Consistency:</strong> The calculations are based on uniform methods. Any changes in data sources, calculation boundaries, or emission factors are always reported.</li>
              <li><strong>Transparency:</strong> All collected data is clearly and coherently reported, preferably through an accurate audit scheme. All assumptions on methods, approximations and emission factors are well documented.</li>
              <li><strong>Accuracy:</strong> The quantification of GHG emissions is without systematic overestimation or underestimation, and uncertainties are minimized wherever possible.</li>
            </ul>

            <p class="body-text">
              The Greenhouse Gas Protocol classifies emissions into 3 scopes and 21 categories:
              Scope 1 direct emissions from owned/controlled sources, Scope 2 indirect energy emissions, and Scope 3 other indirect value chain emissions (upstream and downstream).
              These scopes are further subdivided into distinct activity categories.
            </p>

            <div class="methodology-figure">
              <img src="/images/Methadology.jpeg" alt="Overview of GHG Protocol scopes and value chain emissions" />
              <div class="figure-caption">Figure 1.1: Overview of GHG Protocol scopes and emissions across the value chain</div>
            </div>

            <p class="body-text" style="margin-top:10px;">
              To assess the global warming impact of emissions, the GHGs are evaluated using the Global Warming Potential (GWP) over a 100-year timeframe.
              In subsequent sections, activity categories may be customized in naming, order, and subdivision to improve transparency and comparability,
              while remaining linked to standard Greenhouse Gas Protocol category types.
            </p>

            <div class="page-number">6</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">5. Operational Boundaries</div>
            <p class="body-text">
              Details on the description of the activity categories, as well as their rationale to include and their
              respective Greenhouse Gas Protocol references, can be found in the table below.
            </p>

            <table class="op-table">
              <thead>
                <tr>
                  <th style="width:24%;">Category</th>
                  <th style="width:20%;">Field</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                <tr class="op-group"><td colspan="3">Direct</td></tr>

                <tr><td class="op-subhead">Stationary Combustion</td><td>Description</td><td>Emissions resulting from combustion of fuels in stationary sources.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Directly related to the organization's operations.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>1.1 Stationary combustion.</td></tr>

                <tr><td class="op-subhead">Gas turbines</td><td>Description</td><td>Emissions resulting from combustion of fuels in stationary sources.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Directly related to the organization's operations.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>1.1 Stationary combustion.</td></tr>

                <tr><td class="op-subhead">Mobile Combustion</td><td>Description</td><td>Emissions resulting from combustion of fuels in company-owned/controlled mobile combustion sources.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Directly related to the organization's operations.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>1.2 Mobile combustion.</td></tr>

                <tr><td class="op-subhead">Fugitive Emissions</td><td>Description</td><td>Emissions resulting from leakage of refrigerants or direct release of greenhouse gases.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Important indicator for potential leaks or losses in the system.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>1.4 Fugitive emissions.</td></tr>

                <tr class="op-group"><td colspan="3">Electricity</td></tr>
                <tr><td class="op-subhead">Electricity</td><td>Description</td><td>Emissions resulting from generation of electricity purchased by the company.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Major source of indirect emissions.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>2.1 Purchased electricity.</td></tr>

                <tr class="op-group"><td colspan="3">Upstream</td></tr>
                <tr><td class="op-subhead">Goods</td><td>Description</td><td>Embedded emissions in purchased goods and services.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Important overview of major indirect emission sources in the supply chain.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.1 Purchased goods and services.</td></tr>

                <tr><td class="op-subhead">Services</td><td>Description</td><td>Embedded emissions in purchased goods and services.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Important overview of major indirect emission sources in the supply chain.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.1 Purchased goods and services.</td></tr>

                <tr><td class="op-subhead">Energy Supply</td><td>Description</td><td>Embedded emissions in the purchase of fuels and energy in other activity categories.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Reflects important upstream emissions coupled with the organization's fuel and energy use.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.3 Fuel and energy-related activities.</td></tr>

                <tr><td class="op-subhead">Transport Upstream</td><td>Description</td><td>Emissions related to transport of goods upstream of production process or any transport purchased by the company.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Reflects the indirect carbon footprint of logistics in the value chain.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.4 Upstream transportation and distribution.</td></tr>

                <tr><td class="op-subhead">Waste</td><td>Description</td><td>Emissions related to disposal and processing of waste generated in operations.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Important indicator for impact of waste streams.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.5 Waste generated in operations.</td></tr>

                <tr><td class="op-subhead">Business Travel</td><td>Description</td><td>Emissions related to transportation of employees for business-related activities.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Important for understanding and managing travel-related emissions.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.6 Business travel.</td></tr>

                <tr><td class="op-subhead">Commuting</td><td>Description</td><td>Emissions related to commutes of employees in vehicles not under control of the company.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Important for understanding and managing employee commuting emissions.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.7 Employee commuting.</td></tr>

              </tbody>
            </table>

            <div class="page-number">7</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">5. Operational Boundaries (Continued)</div>
            <table class="op-table">
              <thead>
                <tr>
                  <th style="width:24%;">Category</th>
                  <th style="width:20%;">Field</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                <tr class="op-group"><td colspan="3">Downstream</td></tr>
                <tr><td class="op-subhead">Transport Downstream</td><td>Description</td><td>Emissions related to transport of goods downstream of the production process not paid for by the company.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Reflects the indirect carbon footprint of logistics happening downstream in the value chain.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.9 Downstream transportation and distribution.</td></tr>

                <tr><td class="op-subhead">Use of Product</td><td>Description</td><td>Emissions related to energy use of the product during its planned lifetime.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Important for understanding the full lifecycle impact of products.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.11 Use of sold products.</td></tr>

                <tr><td class="op-subhead">Investments</td><td>Description</td><td>Emissions related to operation of investments.</td></tr>
                <tr><td></td><td>Rationale to include</td><td>Important for understanding the impact of financial investments.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.15 Investments.</td></tr>

                <tr><td class="op-subhead">Process Emissions</td><td>Description</td><td>Emissions resulting from release of greenhouse gases in production processes.</td></tr>
                <tr><td></td><td>${escapeHtml(applicabilityLabel(processAnswer))}</td><td>${escapeHtml(processRationale)}</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>1.3 Process emissions.</td></tr>

                <tr><td class="op-subhead">Steam, Heat, Cooling</td><td>Description</td><td>Emissions resulting from generation of steam, heating, or cooling purchased by the company.</td></tr>
                <tr><td></td><td>${escapeHtml(applicabilityLabel(heatAnswer))}</td><td>${escapeHtml(heatRationale)} Purchased cooling remains deferred.</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>2.2 Purchased steam, heat, cooling.</td></tr>

                <tr><td class="op-subhead">Capital Goods</td><td>Description</td><td>Embedded emissions in capital goods like buildings, cars, ICT and machinery.</td></tr>
                <tr><td></td><td>Rationale to Exclude</td><td>${escapeHtml(unaskedCategory)}</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.2 Capital goods.</td></tr>

                <tr><td class="op-subhead">Leased Assets as Lessee</td><td>Description</td><td>Emissions related to operation of assets leased by the reporting company.</td></tr>
                <tr><td></td><td>Rationale to Exclude</td><td>${escapeHtml(unaskedCategory)}</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.8 Upstream leased assets (as lessee).</td></tr>

                <tr><td class="op-subhead">End-of-life of Product</td><td>Description</td><td>Emissions related to disposal of sold product at end of its planned lifetime.</td></tr>
                <tr><td></td><td>Rationale to Exclude</td><td>${escapeHtml(unaskedCategory)}</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.12 End-of-life treatment of sold products.</td></tr>

                <tr><td class="op-subhead">Processing of Product</td><td>Description</td><td>Emissions related to further processing of sold products.</td></tr>
                <tr><td></td><td>Rationale to Exclude</td><td>${escapeHtml(unaskedCategory)}</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.10 Processing of sold products.</td></tr>

                <tr><td class="op-subhead">Leased Assets as Lessor</td><td>Description</td><td>Emissions related to operation of assets owned by the reporting company.</td></tr>
                <tr><td></td><td>Rationale to Exclude</td><td>${escapeHtml(unaskedCategory)}</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.13 Downstream leased assets (as lessor).</td></tr>

                <tr><td class="op-subhead">Franchises</td><td>Description</td><td>Emissions related to operation of franchises.</td></tr>
                <tr><td></td><td>Rationale to Exclude</td><td>${escapeHtml(unaskedCategory)}</td></tr>
                <tr><td></td><td>GHG Protocol Reference</td><td>3.14 Franchises.</td></tr>
              </tbody>
            </table>
            <div class="page-number">8</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">6. Emissions Inventory</div>
            <p class="body-text">${escapeHtml(partialComplianceSentence())} ${escapeHtml(overlapSentence)}</p>
            <div class="subsection-title">A. Total Emissions Table with Gas Breakdown</div>
            <table class="inventory-table">
              <thead><tr><th>Scope</th><th>Emissions (tCO2e)</th><th>% Contribution</th></tr></thead>
              <tbody>
                <tr><td>Scope 1</td><td class="num">${scope1AnnualKg == null ? "Not recorded" : scope1Text}</td><td class="num">${scope1Share}</td></tr>
                <tr><td>Scope 2</td><td class="num">${scope2Text}</td><td class="num">${scope2Share}</td></tr>
                <tr><td>Scope 3</td><td class="num">${scope3Text}</td><td class="num">${scope3Share}</td></tr>
                <tr><td><strong>Total</strong></td><td class="num"><strong>${inventoryIncomplete ? "Incomplete" : grandText}</strong></td><td class="num"><strong>${totalShare}</strong></td></tr>
              </tbody>
            </table>

            ${hasGasBreakdown ? `
            <div class="subsection-title" style="margin-top:14px;">A.1 Gas Breakdown</div>
            ${verifiedGasNote ? `<p class="body-text">${escapeHtml(verifiedGasNote)}</p>` : ""}
            <table class="inventory-table">
              <thead><tr><th>Gas</th><th>Emissions (kg CO2e)</th><th>% Contribution</th></tr></thead>
              <tbody>
                ${gasRows.map((r) => `<tr><td>${r.gas}</td><td class="num">${(r.value).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</td><td class="num">${pct(r.value, gasGrand)}%</td></tr>`).join("")}
                <tr><td><strong>Total</strong></td><td class="num"><strong>${gasGrand.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</strong></td><td class="num"><strong>100.0%</strong></td></tr>
              </tbody>
            </table>
            ` : ""}

            <div class="subsection-title" style="margin-top:16px;">B. Category Breakdown</div>
            <div class="chip-grid">
              <div class="chip-card"><div class="chip-label">Energy</div><div class="chip-value">${bucketTotals.Energy > 0 ? fmt(bucketTotals.Energy) : grandAnnualKg == null ? "Not recorded" : fmt(0)}</div></div>
              <div class="chip-card"><div class="chip-label">Transport</div><div class="chip-value">${bucketTotals.Transport > 0 ? fmt(bucketTotals.Transport) : grandAnnualKg == null ? "Not recorded" : fmt(0)}</div></div>
              <div class="chip-card"><div class="chip-label">Materials</div><div class="chip-value">${bucketTotals.Materials > 0 ? fmt(bucketTotals.Materials) : grandAnnualKg == null ? "Not recorded" : fmt(0)}</div></div>
              <div class="chip-card"><div class="chip-label">Waste</div><div class="chip-value">${bucketTotals.Waste > 0 ? fmt(bucketTotals.Waste) : grandAnnualKg == null ? "Not recorded" : fmt(0)}</div></div>
            </div>
            <div class="page-number">9</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">7. Scope 1 Analysis</div>
            <div class="chart-bars">
              ${scope1Rows.slice(0, 8).map((r) => `
                <div class="chart-row">
                  <div class="chart-meta"><span>${escapeHtml(r.label)}</span><span>${fmt(r.value)} tCO2e</span></div>
                  <div class="chart-track"><div class="chart-fill" style="width:${pct(r.value, results.totals.scope1)}%;background:#ef4444;"></div></div>
                </div>
              `).join("")}
            </div>
            <table class="scope3-table">
              <thead><tr><th>Category</th><th>Emissions (kg CO2e)</th><th>Emissions (tCO2e)</th><th>% of Scope 1</th></tr></thead>
              <tbody>
                ${scope1Rows.map((r) => `<tr><td>${escapeHtml(r.label)}</td><td class="num">${formatKg(r.value)}</td><td class="num">${fmt(r.value)}</td><td class="num">${pct(r.value, results.totals.scope1)}%</td></tr>`).join("")}
                <tr><td><strong>Total</strong></td><td class="num"><strong>${scope1AnnualKg == null ? "Unavailable" : formatKg(scope1AnnualKg)}</strong></td><td class="num"><strong>${scope1AnnualKg == null ? "Not recorded" : scope1Text}</strong></td><td class="num"><strong>${inventoryIncomplete ? "—" : "100.0%"}</strong></td></tr>
              </tbody>
            </table>
            ${stationaryHtml}
            ${ipccMonthlyRows.length > 0 ? `
            ${epaAnnual ? `<div class="subsection-title" style="margin-top:16px;">Legacy monthly records — excluded from annual totals</div>` : ""}
            ${ipccMonthlyRows.map((entry) => `
              <table class="scope3-table">
                <thead><tr><th colspan="3">${escapeHtml(entry.label)}</th></tr></thead>
                <thead><tr><th>Month</th><th>Emissions (kg CO2e)</th><th>Emissions (tCO2e)</th></tr></thead>
                <tbody>
                  ${entry.monthly.map((m: any) => `<tr><td>${escapeHtml(monthLabel(m.monthStart))}</td><td class="num">${formatKg(m.kg)}</td><td class="num">${formatTonnes(m.kg)}</td></tr>`).join("")}
                </tbody>
              </table>
            `).join("")}
            ` : ""}
            <div class="insight-box"><div class="insight-text">${escapeHtml(scope1Insight)}</div></div>
            <div class="insight-box"><div class="insight-text">${escapeHtml(scope1ManagementInsight)}</div></div>
            ${scope1ContributorInsight ? `<div class="insight-box"><div class="insight-text">${escapeHtml(scope1ContributorInsight)}</div></div>` : ""}
            <div class="page-number">10</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">8. Scope 2 Analysis</div>
            <div class="chart-bars">
              ${scope2Rows.slice(0, 8).map((r) => `
                <div class="chart-row">
                  <div class="chart-meta"><span>${escapeHtml(r.label)}</span><span>${fmt(r.value)} tCO2e</span></div>
                  <div class="chart-track"><div class="chart-fill" style="width:${pct(r.value, scope2AnnualKg ?? results.totals.scope2)}%;background:#f59e0b;"></div></div>
                </div>
              `).join("")}
            </div>
            <table class="scope3-table">
              <thead><tr><th>Category</th><th>Emissions (kg CO2e)</th><th>Emissions (tCO2e)</th><th>% of Scope 2</th></tr></thead>
              <tbody>
                ${scope2Rows.map((r) => `<tr><td>${escapeHtml(r.label)}</td><td class="num">${formatKg(r.value)}</td><td class="num">${fmt(r.value)}</td><td class="num">${pct(r.value, scope2AnnualKg ?? results.totals.scope2)}%</td></tr>`).join("")}
                <tr><td><strong>Total</strong></td><td class="num"><strong>${scope2AnnualKg == null ? "Not recorded" : formatKg(scope2AnnualKg)}</strong></td><td class="num"><strong>${scope2Text}</strong></td><td class="num"><strong>${scope2AnnualKg == null ? "—" : "100.0%"}</strong></td></tr>
              </tbody>
            </table>
            ${verifiedScope2 ? `<p class="body-text">Purchased cooling is not included. Legacy Scope 2 records are excluded from this total.</p>` : ""}
            <div class="insight-box"><div class="insight-text">${escapeHtml(scope2Insight)}</div></div>
            <div class="insight-box"><div class="insight-text">${escapeHtml(scope2ManagementInsight)}</div></div>
            ${scope2ContributorInsight ? `<div class="insight-box"><div class="insight-text">${escapeHtml(scope2ContributorInsight)}</div></div>` : ""}
            <div class="page-number">11</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">9. Scope 3 Analysis</div>
            <p class="body-text">Stored Scope 3 figures below are legacy and have no reporting period. They are excluded from the verified annual total. Franchises are not calculated.</p>
            <div class="subsection-title">9.1 Upstream Breakdown</div>
            <div class="chart-bars">
              ${upstreamScope3Rows.slice(0, 6).map((r) => `
                <div class="chart-row">
                  <div class="chart-meta"><span>${escapeHtml(r.label)}</span><span>${pct(r.value, results.totals.scope3)}%</span></div>
                  <div class="chart-track"><div class="chart-fill" style="width:${pct(r.value, results.totals.scope3)}%;background:#2563eb;"></div></div>
                </div>
              `).join("")}
            </div>
            <table class="scope3-table">
              <thead><tr><th>Category</th><th>Emissions (kg CO2e)</th><th>Emissions (tCO2e)</th><th>% of Scope 3</th></tr></thead>
              <tbody>
                ${upstreamScope3Rows.map((r) => `<tr><td>${escapeHtml(r.label)}</td><td class="num">${formatKg(r.value)}</td><td class="num">${fmt(r.value)}</td><td class="num">${pct(r.value, results.totals.scope3)}%</td></tr>`).join("")}
                <tr><td><strong>Upstream Total</strong></td><td class="num"><strong>${scope3AnnualKg == null ? "Not recorded" : formatKg(upstreamScope3Rows.reduce((sum, r) => sum + r.value, 0))}</strong></td><td class="num"><strong>${scope3AnnualKg == null ? "Not recorded" : fmt(upstreamScope3Rows.reduce((sum, r) => sum + r.value, 0))}</strong></td><td class="num"><strong>${scope3AnnualKg == null ? "—" : `${pct(upstreamScope3Rows.reduce((sum, r) => sum + r.value, 0), results.totals.scope3)}%`}</strong></td></tr>
              </tbody>
            </table>
            <div class="subsection-title" style="margin-top:12px;">9.2 Downstream Breakdown</div>
            <div class="chart-bars">
              ${downstreamScope3Rows.slice(0, 6).map((r) => `
                <div class="chart-row">
                  <div class="chart-meta"><span>${escapeHtml(r.label)}</span><span>${pct(r.value, results.totals.scope3)}%</span></div>
                  <div class="chart-track"><div class="chart-fill" style="width:${pct(r.value, results.totals.scope3)}%;background:#1d4ed8;"></div></div>
                </div>
              `).join("")}
            </div>
            <table class="scope3-table">
              <thead><tr><th>Category</th><th>Emissions (kg CO2e)</th><th>Emissions (tCO2e)</th><th>% of Scope 3</th></tr></thead>
              <tbody>
                ${downstreamScope3Rows.map((r) => `<tr><td>${escapeHtml(r.label)}</td><td class="num">${formatKg(r.value)}</td><td class="num">${fmt(r.value)}</td><td class="num">${pct(r.value, results.totals.scope3)}%</td></tr>`).join("")}
                <tr><td><strong>Downstream Total</strong></td><td class="num"><strong>${scope3AnnualKg == null ? "Not recorded" : formatKg(downstreamScope3Rows.reduce((sum, r) => sum + r.value, 0))}</strong></td><td class="num"><strong>${scope3AnnualKg == null ? "Not recorded" : fmt(downstreamScope3Rows.reduce((sum, r) => sum + r.value, 0))}</strong></td><td class="num"><strong>${scope3AnnualKg == null ? "—" : `${pct(downstreamScope3Rows.reduce((sum, r) => sum + r.value, 0), results.totals.scope3)}%`}</strong></td></tr>
                <tr><td><strong>Scope 3 Total</strong></td><td class="num"><strong>${scope3AnnualKg == null ? "Legacy excluded" : formatKg(scope3AnnualKg)}</strong></td><td class="num"><strong>${scope3Text}</strong></td><td class="num"><strong>${scope3AnnualKg == null ? "Excluded" : "100.0%"}</strong></td></tr>
              </tbody>
            </table>
            <div class="insight-box"><div class="insight-text">${scope3AnnualKg == null ? escapeHtml(missingScopeNote("Scope 3")) : `Top 20% of categories contribute ${topSharePct}% of Scope 3 emissions.`}</div></div>
            ${scope3ManagementInsight ? `<div class="insight-box"><div class="insight-text">${escapeHtml(scope3ManagementInsight)}</div></div>` : ""}
            ${scope3UpstreamContributorInsight ? `<div class="insight-box"><div class="insight-text">${escapeHtml(scope3UpstreamContributorInsight)}</div></div>` : ""}
            ${scope3DownstreamContributorInsight ? `<div class="insight-box"><div class="insight-text">${escapeHtml(scope3DownstreamContributorInsight)}</div></div>` : ""}
            <div class="page-number">12</div>
          </div>
        </div>

        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">10. Emissions Drivers Analysis</div>
            <div class="chart-bars">
              <div class="chart-row">
                <div class="chart-meta"><span>Energy</span><span>${driverCaption(energyKg, grandAnnualKg, fmt(energyKg ?? 0))}</span></div>
                <div class="chart-track"><div class="chart-fill" style="width:${energyKg != null && grandAnnualKg != null ? pctBarWidth(energyKg, grandAnnualKg) : "0"}%;background:#0ea5a3;"></div></div>
              </div>
              <div class="chart-row">
                <div class="chart-meta"><span>Supply chain</span><span>${driverCaption(supplyKg, grandAnnualKg, fmt(supplyKg ?? 0))}</span></div>
                <div class="chart-track"><div class="chart-fill" style="width:${supplyKg != null && grandAnnualKg != null ? pctBarWidth(supplyKg, grandAnnualKg) : "0"}%;background:#6366f1;"></div></div>
              </div>
              <div class="chart-row">
                <div class="chart-meta"><span>Logistics</span><span>${driverCaption(logisticsKg, grandAnnualKg, fmt(logisticsKg ?? 0))}</span></div>
                <div class="chart-track"><div class="chart-fill" style="width:${logisticsKg != null && grandAnnualKg != null ? pctBarWidth(logisticsKg, grandAnnualKg) : "0"}%;background:#f97316;"></div></div>
              </div>
            </div>
            <div class="insight-box"><div class="insight-text">${escapeHtml(driversInsight)}</div></div>
            <div class="page-number">13</div>
          </div>
        </div>

        ${hasPreviousYearValues ? `
        <div class="inner-page">
          <div class="page-header"><div class="page-header-logo">Rethink Carbon</div><div class="page-header-meta">${escapeHtml(company)} &nbsp;|&nbsp; ${escapeHtml(period)}</div></div>
          <div class="page-content">
            <div class="section-title">11. Full Detail Table & Trend Analysis</div>
            <table class="trend-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>${currentYearNum - 2}</th>
                  <th>${currentYearNum - 1}</th>
                  <th>${currentYearNum}</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Scope 1 Emissions (tCO2e)</td><td class="num">${y1 ? fmt(y1.scope1 * 1000) : "N/A"}</td><td class="num">${y2 ? fmt(y2.scope1 * 1000) : "N/A"}</td><td class="num">${scope1Text}</td></tr>
                <tr><td>Scope 2 Emissions (tCO2e)</td><td class="num">${y1 ? fmt(y1.scope2 * 1000) : "N/A"}</td><td class="num">${y2 ? fmt(y2.scope2 * 1000) : "N/A"}</td><td class="num">${scope2Text}</td></tr>
                <tr><td>Scope 3 Emissions (tCO2e)</td><td class="num">${y1 ? fmt(y1.scope3 * 1000) : "N/A"}</td><td class="num">${y2 ? fmt(y2.scope3 * 1000) : "N/A"}</td><td class="num">${scope3Text}</td></tr>
                <tr><td>Grand Total Emissions (tCO2e)</td><td class="num">${y1 ? fmt(y1.total * 1000) : "N/A"}</td><td class="num">${y2 ? fmt(y2.total * 1000) : "N/A"}</td><td class="num">${grandText}</td></tr>
              </tbody>
            </table>
            <div class="insight-box"><div class="insight-text">Historic year-wise values can be populated automatically as prior-year inventory snapshots are stored in the platform.</div></div>
            <div class="page-number">14</div>
          </div>
        </div>
        ` : ""}
        <div class="back-cover"><div class="powered-by"><div class="powered-by-label">Powered by</div><div class="powered-by-name">Rethink Carbon</div></div></div>
      </div>
      `;

      const wrapper = document.createElement("div");
      wrapper.style.width = "800px";
      wrapper.style.position = "absolute";
      wrapper.style.left = "-99999px";
      wrapper.style.top = "0";
      wrapper.style.background = "#ffffff";
      wrapper.innerHTML = `<style>${getReportCSS()}</style>${reportHtml}`;
      document.body.appendChild(wrapper);

      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 0;
      const pageNodes = Array.from(
        wrapper.querySelectorAll(".cover, .inner-page, .back-cover")
      ) as HTMLElement[];

      const RENDER_SCALE = 1.2;
      const JPEG_QUALITY = 0.62;

      for (let i = 0; i < pageNodes.length; i++) {
        const node = pageNodes[i];
        const canvas = await html2canvas(node, {
          scale: RENDER_SCALE,
          backgroundColor: "#ffffff",
          useCORS: true,
          allowTaint: true,
        });
        const imgData = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
        if (i > 0) {
          pdf.addPage();
        }
        pdf.addImage(imgData, "JPEG", margin, margin, pageWidth, pageHeight);
      }
      document.body.removeChild(wrapper);

      const fileDate = new Date().toISOString().slice(0, 10);
      pdf.save(downloadFileName ?? `Emission_Results_Report_${fileDate}.pdf`);
}
