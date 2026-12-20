import { describe, expect, it } from "vitest";
import type { ExposureReconciliation } from "@/api/exposureReconciliation";
import { calculateScenarioResults } from "./core/calculationEngine";
import {
  exposureSourceIndicator,
  portfolioExposureTotal,
  recordedNumber,
  toClimateRiskEntry,
} from "./portfolioExposure";

const complete = {
  id: "exp-1",
  company: "Borrower A",
  amount: "1500.50",
  sector: "Energy",
  geography: "PK",
  probabilityOfDefault: "2.5",
  lossGivenDefault: "40",
  tenor: 36,
};

describe("climate risk portfolio exposure", () => {
  it("keeps recorded amounts and risk parameters and does not substitute missing values with zero", () => {
    expect(recordedNumber(null)).toBeNull();
    expect(recordedNumber("")).toBeNull();
    expect(recordedNumber("0")).toBe(0);
    expect(toClimateRiskEntry({ ...complete, amount: null })).toBeNull();
    expect(toClimateRiskEntry({ ...complete, probabilityOfDefault: null })).toBeNull();
    expect(toClimateRiskEntry({ ...complete, lossGivenDefault: "" })).toBeNull();
    expect(toClimateRiskEntry({ ...complete, tenor: undefined })).toBeNull();
    expect(toClimateRiskEntry(complete)).toMatchObject({
      amount: 1500.5,
      probabilityOfDefault: 2.5,
      lossGivenDefault: 40,
      tenor: 36,
    });
  });

  it("does not treat a missing portfolio total as zero", () => {
    expect(portfolioExposureTotal([])).toBeNull();
    expect(portfolioExposureTotal([{ amount: 100 }, { amount: null }])).toBeNull();
    expect(portfolioExposureTotal([{ amount: 100 }, { amount: 25 }])).toBe(125);
  });

  it("keeps the existing scenario calculation on the recorded analysis amount", () => {
    const result = calculateScenarioResults("transition_shock", [
      {
        id: "exp-1",
        company: "Borrower A",
        amount: 1000,
        counterparty: "SME",
        sector: "Energy",
        geography: "PK",
        probabilityOfDefault: 2,
        lossGivenDefault: 40,
        tenor: 24,
        assetClass: "Business Loans",
        financedEmissions: 0,
      },
    ]);
    expect(result.totalPortfolioValue).toBe(1000);
    expect(result.baselineRisk).toBeCloseTo(0.8, 5);
  });

  it("shows reconciled financing beside the analysis source without combining the amounts", () => {
    const reconciliation = {
      organization_id: "org-1",
      reporting_year: 2025,
      currency: "PKR",
      amount_basis: "outstanding_financing",
      status: "reconciled",
      consolidated_available: true,
      totals: {
        registered_outstanding_financing: "900",
        legacy_financing_exposure: "1000",
        reconciled_portfolio_exposure: "900",
        exposure_pending_reconciliation: null,
        explicitly_reconciled_legacy_exposure: "100",
      },
      counts: {},
      registered_facilities: [],
      unmatched_legacy_exposures: [],
      conflicts: [],
      counterparty_exposure: [{ counterparty_id: "cp-1", amount: "900" }],
      sector_exposure: [],
      notes: [],
    } as ExposureReconciliation;

    const indicator = exposureSourceIndicator(reconciliation, 2025, (amount) => `PKR ${amount}`);
    expect(indicator.analysisSource).toBe("Recorded portfolio exposure");
    expect(indicator.financingAmount).toBe("PKR 900");
    expect(indicator.detail).toContain("not substituted for portfolio exposure");
    expect(portfolioExposureTotal([{ amount: 1000 }])).toBe(1000);
  });

  it("does not publish a financing total as analysis exposure while reconciliation is pending", () => {
    const reconciliation = {
      status: "unreconciled",
      totals: {
        registered_outstanding_financing: "900",
        exposure_pending_reconciliation: "100",
      },
    } as ExposureReconciliation;
    const indicator = exposureSourceIndicator(reconciliation, 2025, (amount) => amount);
    expect(indicator.statusLabel).toBe("Reconciliation pending");
    expect(indicator.pendingAmount).toBe("100");
    expect(indicator.detail).toContain("not added to portfolio exposure");
  });
});
