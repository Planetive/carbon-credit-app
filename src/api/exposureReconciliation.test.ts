import { describe, expect, it } from "vitest";
import { reconciledReportingAmount, type ExposureReconciliation } from "./exposureReconciliation";

const base: ExposureReconciliation = {
  organization_id: "org",
  reporting_year: 2026,
  currency: "PKR",
  amount_basis: "outstanding_financing",
  status: "reconciled",
  consolidated_available: true,
  totals: {
    registered_outstanding_financing: "100.00",
    legacy_financing_exposure: "100.00",
    reconciled_portfolio_exposure: "100.00",
    exposure_pending_reconciliation: "0.00",
    explicitly_reconciled_legacy_exposure: "100.00",
  },
  counts: {},
  registered_facilities: [],
  unmatched_legacy_exposures: [],
  conflicts: [],
  counterparty_exposure: [{ counterparty_id: "cp-1", amount: "100.00" }],
  sector_exposure: [],
  notes: [],
};

describe("reconciled reporting amount", () => {
  it("uses the reconciled counterparty amount only when the consolidated total is available", () => {
    expect(reconciledReportingAmount(base, "cp-1", 40)).toBe(100);
    expect(reconciledReportingAmount({ ...base, consolidated_available: false, status: "unreconciled" }, "cp-1", 40)).toBe(40);
  });
});
