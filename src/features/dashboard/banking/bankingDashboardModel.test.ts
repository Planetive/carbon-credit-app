import { describe, expect, it } from "vitest";
import { buildBankingDashboard, dashboardPortfolioFinancing } from "./bankingDashboardModel";
import type { FinancedCalculationRow } from "@/utils/financedEmissionsReporting";

function row(partial: Partial<FinancedCalculationRow> & Pick<FinancedCalculationRow, "id">): FinancedCalculationRow {
  return {
    counterpartyId: "cp-1",
    calcKind: "finance",
    formulaId: "business-loan",
    financedEmissions: 10,
    status: "completed",
    updatedAt: "2026-01-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    source: "jwt",
    ...partial,
  };
}

const parties = [
  { id: "cp-1", name: "North Mill", sector: "Chemicals" },
  { id: "cp-2", name: "Harbour Power", sector: "Power" },
];

describe("banking dashboard model", () => {
  it("keeps an empty portfolio blank and does not treat exposure as emissions", () => {
    const model = buildBankingDashboard({
      rows: [],
      counterparties: parties,
      exposures: [{ counterpartyId: "cp-1", amountPkr: 500 }],
      reportingYear: 2026,
    });
    expect(model.financed.tonnes).toBeNull();
    expect(model.facilitated.tonnes).toBeNull();
    expect(model.exposurePkr).toBe(500);
    expect(model.register.find((item) => item.counterpartyId === "cp-1")?.financedTonnes).toBeNull();
    expect(model.actions.some((action) => action.title === "No financed-emissions calculation")).toBe(true);
  });

  it("does not publish a consolidated total while legacy exposure is unreconciled", () => {
    const model = buildBankingDashboard({
      rows: [],
      counterparties: parties,
      exposures: [{ counterpartyId: "cp-1", amountPkr: 100 }],
      reportingYear: 2026,
      reconciliation: {
        status: "unreconciled",
        consolidated_available: false,
        totals: {
          registered_outstanding_financing: "100.00",
          legacy_financing_exposure: "100.00",
          reconciled_portfolio_exposure: null,
          exposure_pending_reconciliation: "100.00",
        },
        registered_facilities: [{ counterparty_id: "cp-1", amount: "100.00" }],
        counterparty_exposure: [],
      },
    });
    expect(model.exposurePkr).toBeNull();
    expect(model.registeredOutstanding).toBe(100);
    expect(dashboardPortfolioFinancing(model, true)).toBe(100);
    expect(model.pendingReconciliation).toBe(100);
    expect(model.register.find((item) => item.counterpartyId === "cp-1")?.exposurePkr).toBe(100);
  });

  it("does not invent portfolio financing when registered outstanding is missing", () => {
    const model = buildBankingDashboard({
      rows: [],
      counterparties: parties,
      exposures: [{ counterpartyId: "cp-1", amountPkr: 250 }],
      reportingYear: 2026,
      reconciliation: {
        status: "legacy_only",
        consolidated_available: false,
        totals: {
          registered_outstanding_financing: null,
          legacy_financing_exposure: "250.00",
          reconciled_portfolio_exposure: null,
          exposure_pending_reconciliation: null,
        },
        registered_facilities: [],
        counterparty_exposure: [],
      },
    });
    expect(model.registeredOutstanding).toBeNull();
    expect(dashboardPortfolioFinancing(model, true)).toBeNull();
  });

  it("uses recorded financing only when registered outstanding is unavailable", () => {
    const model = buildBankingDashboard({
      rows: [],
      counterparties: parties,
      exposures: [{ counterpartyId: "cp-1", amountPkr: 250 }],
      reportingYear: 2026,
    });
    expect(dashboardPortfolioFinancing(model, false)).toBe(250);
  });

  it("uses the aggregate once and keeps facilitated emissions separate", () => {
    const model = buildBankingDashboard({
      rows: [
        row({ id: "agg", formulaId: "aggregate", financedEmissions: 30, results: { financed_scope1_tco2e: 30, financed_scope2_tco2e: 0 }, inputs: { reporting_year: "2026" } }),
        row({ id: "part", formulaId: "business-loan", financedEmissions: 30, inputs: { reporting_year: "2026" } }),
        row({
          id: "fac",
          calcKind: "facilitated",
          formulaId: "business-loan",
          financedEmissions: 4,
          inputs: { reporting_year: "2026" },
        }),
      ],
      counterparties: parties,
      exposures: [],
      reportingYear: 2026,
    });
    expect(model.financed.tonnes).toBe(30);
    expect(model.financed.scopes).toEqual([
      { name: "Scope 1", value: 30, count: 1 },
      { name: "Scope 2", value: 0, count: 1 },
    ]);
    expect(model.facilitated.scopes).toEqual([]);
    expect(model.facilitated.tonnes).toBe(4);
    expect(model.exposurePkr).toBeNull();
    expect(model.assetClass).toEqual([]);
    expect(model.assetClassLimited).toBe(true);
  });

  it("filters another reporting year out and flags an undated legacy row", () => {
    const model = buildBankingDashboard({
      rows: [
        row({ id: "old", financedEmissions: 100, inputs: { reporting_year: "2024" } }),
        row({ id: "now", financedEmissions: 12, inputs: { reporting_year: "2026" }, formulaId: "mortgage" }),
        row({ id: "legacy", counterpartyId: "cp-2", financedEmissions: 3 }),
      ],
      counterparties: parties,
      exposures: [],
      reportingYear: 2026,
    });
    expect(model.financed.tonnes).toBe(12);
    expect(model.financed.includesUndated).toBe(false);
    expect(model.unassigned.financed.tonnes).toBe(3);
    expect(model.unassigned.financed.includesUndated).toBe(true);
    expect(model.assetClass.map((slice) => slice.name)).toEqual(["Mortgage"]);
  });

  it("draws a trend only from year-stamped rows and only when two years exist", () => {
    const oneYear = buildBankingDashboard({
      rows: [row({ id: "a", financedEmissions: 8, inputs: { reporting_year: "2026" } })],
      counterparties: parties,
      exposures: [],
      reportingYear: 2026,
    });
    expect(oneYear.trend).toBeNull();

    const twoYears = buildBankingDashboard({
      rows: [
        row({ id: "a", financedEmissions: 8, inputs: { reporting_year: "2025" } }),
        row({ id: "b", financedEmissions: 9, inputs: { reporting_year: "2026" } }),
        row({ id: "undated", counterpartyId: "cp-2", financedEmissions: 50 }),
      ],
      counterparties: parties,
      exposures: [],
      reportingYear: 2026,
    });
    expect(twoYears.trend).toEqual([
      { year: "2025", financed: 8, facilitated: null },
      { year: "2026", financed: 9, facilitated: null },
    ]);
  });

  it("maps a monthly stamp into the same calendar year and does not double the financing instance", () => {
    const model = buildBankingDashboard({
      rows: [
        row({
          id: "annual",
          financedEmissions: 10,
          financingInstanceId: "loan-a",
          updatedAt: "2026-01-01T00:00:00Z",
          inputs: { reporting_year: "2026" },
        }),
        row({
          id: "month",
          financedEmissions: 14,
          financingInstanceId: "loan-a",
          updatedAt: "2026-06-01T00:00:00Z",
          inputs: { reporting_year: "2026-06" },
        }),
        row({
          id: "prior",
          counterpartyId: "cp-2",
          financedEmissions: 5,
          inputs: { reporting_year: "2025-12" },
        }),
      ],
      counterparties: parties,
      exposures: [],
      reportingYear: 2026,
    });
    expect(model.financed.tonnes).toBe(14);
    expect(model.trend).toEqual([
      { year: "2025", financed: 5, facilitated: null },
      { year: "2026", financed: 14, facilitated: null },
    ]);
  });

  it("holds an overlap review out of the total and lists it for action", () => {
    const model = buildBankingDashboard({
      rows: [
        row({
          id: "held",
          financedEmissions: 40,
          inputs: { reporting_year: "2026" },
          results: { overlap_review: [{ id: "review-1" }] },
        }),
      ],
      counterparties: parties,
      exposures: [],
      reportingYear: 2026,
    });
    expect(model.financed.tonnes).toBeNull();
    expect(model.actions.some((action) => action.title === "Overlap review")).toBe(true);
  });

  it("keeps a recorded zero and leaves an unscored or unrecorded amount blank", () => {
    const model = buildBankingDashboard({
      rows: [
        row({
          id: "zero",
          financedEmissions: 0,
          dataQualityScore: 2,
          inputs: { reporting_year: "2026" },
        }),
        row({
          id: "unscored",
          counterpartyId: "cp-2",
          financedEmissions: 6,
          inputs: { reporting_year: "2026" },
        }),
      ],
      counterparties: parties,
      exposures: [
        { counterpartyId: "cp-1", amountPkr: 0 },
        { counterpartyId: "cp-2", amountPkr: Number.NaN },
      ],
      reportingYear: 2026,
    });
    expect(model.financed.tonnes).toBe(6);
    expect(model.register.find((item) => item.counterpartyId === "cp-1")?.financedTonnes).toBe(0);
    expect(model.exposurePkr).toBe(0);
    expect(model.exposureCount).toBe(1);
    expect(model.dataQuality).toEqual({ average: 2, scored: 1, selected: 2, buckets: [0, 1, 0, 0, 0] });
    expect(model.sectorComparison.find((item) => item.name === "Power")).toMatchObject({
      financedTonnes: 6,
      exposurePkr: null,
    });
    expect(model.sectorComparison.find((item) => item.name === "Chemicals")).toMatchObject({
      financedTonnes: 0,
      exposurePkr: 0,
    });
  });
});
