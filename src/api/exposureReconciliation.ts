import { apiFetch } from "./client";

export type ExposureReconciliation = {
  organization_id: string;
  reporting_year: number;
  currency: string;
  amount_basis: string;
  status: "empty" | "legacy_only" | "reconciled" | "unreconciled";
  consolidated_available: boolean;
  totals: {
    registered_outstanding_financing: string | null;
    legacy_financing_exposure: string | null;
    reconciled_portfolio_exposure: string | null;
    exposure_pending_reconciliation: string | null;
    explicitly_reconciled_legacy_exposure: string | null;
  };
  counts: Record<string, number>;
  registered_facilities: Array<{
    facility_id: string;
    facility_reference: string;
    counterparty_id: string;
    counterparty_name: string | null;
    amount: string | null;
  }>;
  unmatched_legacy_exposures: Array<{
    exposure_id: string;
    counterparty_id: string;
    counterparty_name: string | null;
    amount_pkr: string | null;
  }>;
  conflicts: Array<Record<string, string>>;
  counterparty_exposure: Array<{ counterparty_id: string; amount: string | null }>;
  sector_exposure: Array<{ sector: string; amount: string | null }>;
  notes: string[];
};

export function getExposureReconciliation(reportingYear: number, currency = "PKR") {
  const params = new URLSearchParams({
    reporting_year: String(reportingYear),
    currency,
    amount_basis: "outstanding_financing",
  });
  return apiFetch<ExposureReconciliation>(`/api/v1/exposure-reconciliation?${params.toString()}`);
}

/** Portfolio reporting amount. Climate-risk inputs stay on the stored exposure. */
export function reconciledReportingAmount(
  reconciliation: ExposureReconciliation | null | undefined,
  counterpartyId: string,
  legacyAmount: number,
): number {
  if (!reconciliation?.consolidated_available) return legacyAmount;
  const row = reconciliation.counterparty_exposure.find((item) => item.counterparty_id === counterpartyId);
  if (!row || row.amount == null || row.amount === "") return 0;
  const amount = Number(row.amount);
  return Number.isFinite(amount) ? amount : legacyAmount;
}

export function confirmExposureReconciliation(body: {
  exposure_id: string;
  financing_facility_id: string;
  note?: string;
}) {
  return apiFetch<{ confirmed: boolean }>("/api/v1/exposure-reconciliation/confirm", {
    method: "POST",
    body,
  });
}
