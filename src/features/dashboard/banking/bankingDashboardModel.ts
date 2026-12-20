/**
 * Presentation model for the banking executive dashboard.
 * Totals come from summarizeFinancedPortfolio, which already drops aggregate
 * components, unresolved overlap rows, and mixed legacy duplicates.
 * This file does not recalculate PCAF.
 */

import { parseFinancedScopeBreakdown } from "@/features/finance-emissions/utils/financedScopeBreakdown";
import { financeLoanTypeLabel } from "@/features/finance-emissions/config/loanTypeOptions";
import {
  hasUnresolvedUopOverlap,
  isSpecialParentFormulaId,
  isAggregateFormulaId,
  rowReportingCalendarYear,
  rowReportingYear,
  summarizeFinancedPortfolio,
  type FinancedCalculationRow,
  type FinancedGroupSelection,
} from "@/utils/financedEmissionsReporting";

export type PortfolioCounterparty = {
  id: string;
  name: string;
  sector: string | null;
};

export type PortfolioExposure = {
  counterpartyId: string;
  amountPkr: number;
};

export type EmissionFigure = {
  scopes: Array<NamedValue & { count: number }>;
  tonnes: number | null;
  calculationCount: number;
  includesUndated: boolean;
  includesStructuredProducts: boolean;
};

export type NamedValue = { name: string; value: number };

export type RegisterRow = {
  counterpartyId: string;
  name: string;
  sector: string;
  exposurePkr: number | null;
  financedTonnes: number | null;
  dataQuality: number | null;
  href: string;
  status: RegisterStatus;
};

export type TrendPoint = {
  year: string;
  financed: number | null;
  facilitated: number | null;
};

export type ActionItem = {
  id: string;
  tone: "attention" | "partial" | "neutral";
  title: string;
  detail: string;
  href?: string;
};

export type RegisterStatus = "included" | "review" | "not_assessed";

export type SectorComparison = {
  name: string;
  exposurePkr: number | null;
  financedTonnes: number | null;
};

export type BankingDashboardModel = {
  reportingYear: number;
  exposurePkr: number | null;
  exposureCount: number;
  financed: EmissionFigure;
  facilitated: EmissionFigure;
  /** Calculations with no explicit reporting period. They are not inside the selected-year totals. */
  unassigned: { financed: EmissionFigure; facilitated: EmissionFigure };
  dataQuality: {
    average: number | null;
    scored: number;
    selected: number;
    /** Counts of stored scores in whole PCAF scores 1 through 5. Index 0 is score 1. */
    buckets: [number, number, number, number, number];
  } | null;
  assetClass: NamedValue[];
  assetClassLimited: boolean;
  sectorEmissions: NamedValue[];
  sectorExposure: NamedValue[];
  sectorComparison: SectorComparison[];
  trend: TrendPoint[] | null;
  register: RegisterRow[];
  actions: ActionItem[];
  actionCounts: { missing: number; overlap: number; incomplete: number };
  reconciliationStatus: string | null;
  registeredOutstanding: number | null;
  legacyExposure: number | null;
  pendingReconciliation: number | null;
  consolidatedAvailable: boolean;
};

/** Selected-year portfolio financing. Registered outstanding is used when that record is available. */
export function dashboardPortfolioFinancing(
  model: Pick<BankingDashboardModel, "registeredOutstanding" | "exposurePkr">,
  registeredFinancingAvailable: boolean,
): number | null {
  return registeredFinancingAvailable ? model.registeredOutstanding : model.exposurePkr;
}

const UNSPECIFIED = "Unspecified";

function sectorName(value: string | null | undefined): string {
  const text = String(value || "").trim();
  return text || UNSPECIFIED;
}

function figure(groups: FinancedGroupSelection[]): EmissionFigure {
  const active = groups.filter((group) => group.reason !== "empty");
  const selected = active.flatMap((group) => group.selectedRows);
  if (active.length === 0) {
    return {
      scopes: [],
      tonnes: null,
      calculationCount: 0,
      includesUndated: false,
      includesStructuredProducts: false,
    };
  }
  const scopes = new Map<string, { name: string; value: number; count: number }>();
  for (const row of selected) {
    let breakdown;
    try {
      breakdown = parseFinancedScopeBreakdown(row.results as Record<string, unknown>, row.financedEmissions);
    } catch {
      continue; // Keep the stored total when historical scope details fail reconciliation.
    }
    for (const [name, value] of [
      ["Scope 1", breakdown.financedScope1Tco2e],
      ["Scope 2", breakdown.financedScope2Tco2e],
      ["Scope 3", breakdown.financedScope3Tco2e],
      ["Unallocated", breakdown.financedUnallocatedTco2e],
    ] as const) {
      if (value == null) continue;
      const previous = scopes.get(name);
      scopes.set(name, { name, value: (previous?.value ?? 0) + value, count: (previous?.count ?? 0) + 1 });
    }
  }
  return {
    scopes: [...scopes.values()],
    tonnes: active.reduce((sum, group) => sum + group.total, 0),
    calculationCount: active.length,
    includesUndated: selected.some((row) => !rowReportingYear(row)),
    includesStructuredProducts: selected.some((row) => isSpecialParentFormulaId(row.formulaId)),
  };
}

function quality(groups: FinancedGroupSelection[]): BankingDashboardModel["dataQuality"] {
  const selected = groups
    .filter((group) => group.reason !== "empty")
    .flatMap((group) => group.selectedRows);
  if (selected.length === 0) return null;
  const scores = selected
    .map((row) => row.dataQualityScore)
    .filter((score): score is number => typeof score === "number" && Number.isFinite(score));
  const buckets: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const score of scores) {
    const whole = Math.round(score);
    if (whole >= 1 && whole <= 5) buckets[whole - 1] += 1;
  }
  return {
    average: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null,
    scored: scores.length,
    selected: selected.length,
    buckets,
  };
}

function assetClassSlices(groups: FinancedGroupSelection[]): { slices: NamedValue[]; limited: boolean } {
  const totals = new Map<string, number>();
  let limited = false;
  for (const group of groups) {
    if (group.reason === "empty") continue;
    const classRows = group.selectedRows.filter(
      (row) => !isAggregateFormulaId(row.formulaId) && !isSpecialParentFormulaId(row.formulaId),
    );
    if (classRows.length === 0) {
      limited = true;
      continue;
    }
    if (classRows.length < group.selectedRows.length) limited = true;
    for (const row of classRows) {
      const name = financeLoanTypeLabel(row.formulaId || "Unspecified class");
      totals.set(name, (totals.get(name) || 0) + row.financedEmissions);
    }
  }
  return {
    slices: [...totals.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value),
    limited,
  };
}

function addSector(map: Map<string, number>, name: string, value: number) {
  map.set(name, (map.get(name) || 0) + value);
}

function sorted(map: Map<string, number>): NamedValue[] {
  return [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

function stampedSummary(rows: FinancedCalculationRow[], year: number) {
  return summarizeFinancedPortfolio(rows, { reportingYear: String(year) });
}

function trendFor(rows: FinancedCalculationRow[]): TrendPoint[] | null {
  const years = [
    ...new Set(
      rows
        .map((row) => rowReportingCalendarYear(row))
        .filter((year): year is number => year != null),
    ),
  ].sort((a, b) => a - b);
  const points: TrendPoint[] = [];
  for (const year of years) {
    const summary = stampedSummary(rows, year);
    const financed = figure(summary.groups.filter((group) => group.calcKind === "finance"));
    const facilitated = figure(summary.groups.filter((group) => group.calcKind === "facilitated"));
    if (financed.tonnes == null && facilitated.tonnes == null) continue;
    points.push({ year: String(year), financed: financed.tonnes, facilitated: facilitated.tonnes });
  }
  return points.length >= 2 ? points : null;
}

function compareSectors(emissions: NamedValue[], exposure: NamedValue[]): SectorComparison[] {
  const emissionsByName = new Map(emissions.map((item) => [item.name, item.value]));
  const exposureByName = new Map(exposure.map((item) => [item.name, item.value]));
  const names = new Set([...emissionsByName.keys(), ...exposureByName.keys()]);
  return [...names]
    .map((name) => ({
      name,
      financedTonnes: emissionsByName.has(name) ? (emissionsByName.get(name) ?? null) : null,
      exposurePkr: exposureByName.has(name) ? (exposureByName.get(name) ?? null) : null,
    }))
    .sort(
      (a, b) =>
        (b.financedTonnes ?? -1) - (a.financedTonnes ?? -1) ||
        (b.exposurePkr ?? -1) - (a.exposurePkr ?? -1) ||
        a.name.localeCompare(b.name),
    );
}

function averageScore(rows: FinancedCalculationRow[]): number | null {
  const scores = rows
    .map((row) => row.dataQualityScore)
    .filter((score): score is number => typeof score === "number" && Number.isFinite(score));
  if (scores.length === 0) return null;
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

export function buildBankingDashboard(input: {
  rows: FinancedCalculationRow[];
  counterparties: PortfolioCounterparty[];
  exposures: PortfolioExposure[];
  reportingYear: number;
  reconciliation?: {
    status: string;
    consolidated_available: boolean;
    totals: {
      registered_outstanding_financing: string | null;
      legacy_financing_exposure: string | null;
      reconciled_portfolio_exposure: string | null;
      exposure_pending_reconciliation: string | null;
    };
    registered_facilities: Array<{ counterparty_id: string; amount: string | null }>;
    counterparty_exposure: Array<{ counterparty_id: string; amount: string | null }>;
  } | null;
}): BankingDashboardModel {
  const year = String(input.reportingYear);
  const summary = summarizeFinancedPortfolio(input.rows, { reportingYear: year });
  const unassignedSummary = summarizeFinancedPortfolio(
    input.rows.filter((row) => rowReportingCalendarYear(row) == null),
  );
  const financeGroups = summary.groups.filter((group) => group.calcKind === "finance");
  const facilitatedGroups = summary.groups.filter((group) => group.calcKind === "facilitated");
  const names = new Map(input.counterparties.map((row) => [row.id, row]));
  const exposureByCounterparty = new Map<string, { amount: number; count: number }>();
  let recordedExposure: number | null = null;
  let exposureCount = 0;
  const money = (value: string | null | undefined) => {
    if (value == null || value === "") return null;
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : null;
  };
  const reconciliation = input.reconciliation ?? null;
  if (reconciliation) {
    const source =
      reconciliation.status === "unreconciled"
        ? reconciliation.registered_facilities.map((row) => ({
            counterpartyId: row.counterparty_id,
            amountPkr: money(row.amount),
          }))
        : reconciliation.counterparty_exposure.map((row) => ({
            counterpartyId: row.counterparty_id,
            amountPkr: money(row.amount),
          }));
    for (const exposure of source) {
      if (exposure.amountPkr == null) continue;
      const current = exposureByCounterparty.get(exposure.counterpartyId) || { amount: 0, count: 0 };
      current.amount += exposure.amountPkr;
      current.count += 1;
      exposureByCounterparty.set(exposure.counterpartyId, current);
      exposureCount += 1;
    }
    recordedExposure = reconciliation.consolidated_available
      ? money(reconciliation.totals.reconciled_portfolio_exposure)
      : null;
  } else {
    for (const exposure of input.exposures) {
      const amount = Number(exposure.amountPkr);
      if (!Number.isFinite(amount)) continue;
      const current = exposureByCounterparty.get(exposure.counterpartyId) || { amount: 0, count: 0 };
      current.amount += amount;
      current.count += 1;
      exposureByCounterparty.set(exposure.counterpartyId, current);
      recordedExposure = (recordedExposure ?? 0) + amount;
      exposureCount += 1;
    }
  }

  const financeByCounterparty = new Map<string, FinancedGroupSelection>();
  for (const group of financeGroups) {
    if (group.reason === "empty" || !group.counterpartyId) continue;
    financeByCounterparty.set(group.counterpartyId, group);
  }

  const sectorEmissions = new Map<string, number>();
  for (const group of financeByCounterparty.values()) {
    addSector(sectorEmissions, sectorName(names.get(group.counterpartyId || "")?.sector), group.total);
  }
  const sectorExposure = new Map<string, number>();
  for (const [counterpartyId, exposure] of exposureByCounterparty) {
    addSector(sectorExposure, sectorName(names.get(counterpartyId)?.sector), exposure.amount);
  }

  const classes = assetClassSlices(financeGroups);
  const registerIds = new Set<string>([
    ...input.counterparties.map((row) => row.id),
    ...exposureByCounterparty.keys(),
    ...financeByCounterparty.keys(),
  ]);
  const register: RegisterRow[] = [...registerIds].map((id) => {
    const party = names.get(id);
    const exposure = exposureByCounterparty.get(id);
    const finance = financeByCounterparty.get(id);
    return {
      counterpartyId: id,
      name: party?.name || "Unnamed counterparty",
      sector: sectorName(party?.sector),
      exposurePkr: exposure ? exposure.amount : null,
      financedTonnes: finance ? finance.total : null,
      dataQuality: finance ? averageScore(finance.selectedRows) : null,
      href: `/bank-portfolio/${id}`,
      status: "not_assessed",
    };
  });
  register.sort((a, b) => (b.financedTonnes ?? -1) - (a.financedTonnes ?? -1) || a.name.localeCompare(b.name));

  const actions: ActionItem[] = [];
  for (const [counterpartyId, exposure] of exposureByCounterparty) {
    if (exposure.count === 0 || financeByCounterparty.has(counterpartyId)) continue;
    const party = names.get(counterpartyId);
    actions.push({
      id: `missing-${counterpartyId}`,
      tone: "partial",
      title: "No financed-emissions calculation",
      detail: `${party?.name || "A counterparty"} has recorded exposure and financed emissions are not assessed for ${year}. Missing data is not shown as zero.`,
      href: `/bank-portfolio/${counterpartyId}`,
    });
  }
  for (const row of input.rows) {
    const rowYear = rowReportingCalendarYear(row);
    if (rowYear == null || rowYear !== input.reportingYear) continue;
    const review = (row.results as { overlap_review?: unknown } | null)?.overlap_review;
    const overlap = hasUnresolvedUopOverlap(row) || (Array.isArray(review) && review.length > 0);
    const href = row.counterpartyId ? `/bank-portfolio/${row.counterpartyId}` : "/finance-emission";
    if (overlap) {
      actions.push({
        id: `overlap-${row.id}`,
        tone: "attention",
        title: "Overlap review",
        detail: "This record is held out of the reportable total until the overlap review is resolved.",
        href,
      });
      continue;
    }
    const status = String(row.status || "").toLowerCase();
    if (status === "draft" || status === "incomplete" || status === "review_required") {
      actions.push({
        id: `incomplete-${row.id}`,
        tone: "partial",
        title: "Incomplete calculation",
        detail: `${row.formulaName || financeLoanTypeLabel(row.formulaId || "calculation")} is ${status.replace(/_/g, " ")} and is not in the total.`,
        href,
      });
    }
  }

  const reviewIds = new Set<string>();
  for (const action of actions) {
    if (action.title !== "Overlap review" && action.title !== "Incomplete calculation") continue;
    const id = action.href?.split("/").pop();
    if (id && id !== "finance-emission") reviewIds.add(id);
  }
  for (const row of register) {
    if (reviewIds.has(row.counterpartyId)) row.status = "review";
    else if (row.financedTonnes != null) row.status = "included";
  }
  const sectorEmissionValues = sorted(sectorEmissions);
  const sectorExposureValues = sorted(sectorExposure);

  return {
    reportingYear: input.reportingYear,
    exposurePkr: recordedExposure,
    exposureCount,
    financed: figure(financeGroups),
    facilitated: figure(facilitatedGroups),
    unassigned: {
      financed: figure(unassignedSummary.groups.filter((group) => group.calcKind === "finance")),
      facilitated: figure(unassignedSummary.groups.filter((group) => group.calcKind === "facilitated")),
    },
    dataQuality: quality(financeGroups),
    assetClass: classes.slices,
    assetClassLimited: classes.limited,
    sectorEmissions: sectorEmissionValues,
    sectorExposure: sectorExposureValues,
    sectorComparison: compareSectors(sectorEmissionValues, sectorExposureValues),
    trend: trendFor(input.rows),
    register,
    actions: actions.slice(0, 8),
    actionCounts: {
      missing: actions.filter((action) => action.title === "No financed-emissions calculation").length,
      overlap: actions.filter((action) => action.title === "Overlap review").length,
      incomplete: actions.filter((action) => action.title === "Incomplete calculation").length,
    },
    reconciliationStatus: reconciliation?.status ?? null,
    registeredOutstanding: money(reconciliation?.totals.registered_outstanding_financing),
    legacyExposure: money(reconciliation?.totals.legacy_financing_exposure),
    pendingReconciliation: money(reconciliation?.totals.exposure_pending_reconciliation),
    consolidatedAvailable: reconciliation ? reconciliation.consolidated_available : recordedExposure != null,
  };
}
