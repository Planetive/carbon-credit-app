import type { ExposureReconciliation } from "@/api/exposureReconciliation";
import type { PortfolioEntry } from "./core/types";

export type RecordedNumber = number | null;

export function recordedNumber(value: unknown): RecordedNumber {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

export function hasRecordedRiskParameters(entry: {
  probabilityOfDefault?: unknown;
  lossGivenDefault?: unknown;
  tenor?: unknown;
}): boolean {
  return recordedNumber(entry.probabilityOfDefault) != null
    && recordedNumber(entry.lossGivenDefault) != null
    && recordedNumber(entry.tenor) != null;
}

export function toClimateRiskEntry(input: {
  id: string;
  company: string;
  amount: unknown;
  counterparty?: string;
  counterpartyType?: string;
  counterpartyId?: string;
  sector?: string;
  geography?: string;
  probabilityOfDefault: unknown;
  lossGivenDefault: unknown;
  tenor: unknown;
}): (PortfolioEntry & { counterpartyId?: string; counterpartyType?: string }) | null {
  const amount = recordedNumber(input.amount);
  const probabilityOfDefault = recordedNumber(input.probabilityOfDefault);
  const lossGivenDefault = recordedNumber(input.lossGivenDefault);
  const tenor = recordedNumber(input.tenor);
  if (amount == null || amount <= 0) return null;
  if (probabilityOfDefault == null || lossGivenDefault == null || tenor == null) return null;
  return {
    id: input.id,
    company: input.company,
    amount,
    counterparty: input.counterparty || input.counterpartyType || "N/A",
    counterpartyType: input.counterpartyType,
    counterpartyId: input.counterpartyId,
    sector: input.sector || "N/A",
    geography: input.geography || "N/A",
    probabilityOfDefault,
    lossGivenDefault,
    tenor,
  };
}

export function portfolioExposureTotal(entries: Array<{ amount?: unknown }>): number | null {
  if (entries.length === 0) return null;
  let total = 0;
  for (const entry of entries) {
    const amount = recordedNumber(entry.amount);
    if (amount == null) return null;
    total += amount;
  }
  return total;
}

export function formatRecordedAmount(amount: number | null, format: (value: number) => string): string {
  return amount == null ? "Not recorded" : format(amount);
}

export function formatRecordedParameter(value: unknown, suffix = ""): string {
  const recorded = recordedNumber(value);
  return recorded == null ? "Not recorded" : `${recorded}${suffix}`;
}

const STATUS_LABELS: Record<ExposureReconciliation["status"], string> = {
  empty: "No financing records",
  legacy_only: "Recorded exposures only",
  reconciled: "Financing reconciled",
  unreconciled: "Reconciliation pending",
};

export type ExposureSourceIndicator = {
  statusLabel: string;
  analysisSource: string;
  financingLabel: string;
  financingAmount: string | null;
  pendingAmount: string | null;
  detail: string;
};

export function exposureSourceIndicator(
  reconciliation: ExposureReconciliation | null | undefined,
  reportingYear: number,
  formatAmount: (amount: string) => string,
): ExposureSourceIndicator {
  const analysisSource = "Recorded portfolio exposure";
  if (!reconciliation) {
    return {
      statusLabel: "Financing status unavailable",
      analysisSource,
      financingLabel: "Outstanding financing",
      financingAmount: null,
      pendingAmount: null,
      detail: `Financing reconciliation for ${reportingYear} could not be loaded. The analysis continues to use recorded portfolio exposures.`,
    };
  }

  const registered = reconciliation.totals.registered_outstanding_financing;
  const pending = reconciliation.totals.exposure_pending_reconciliation;
  const financingAmount = registered == null || registered === "" ? null : formatAmount(registered);
  const pendingAmount = pending == null || pending === "" ? null : formatAmount(pending);

  if (reconciliation.status === "unreconciled") {
    return {
      statusLabel: STATUS_LABELS.unreconciled,
      analysisSource,
      financingLabel: "Outstanding financing",
      financingAmount,
      pendingAmount,
      detail: `Registered financing for ${reportingYear} is not fully reconciled. Outstanding financing is not added to portfolio exposure and is not used as exposure at default.`,
    };
  }

  if (reconciliation.status === "reconciled") {
    return {
      statusLabel: STATUS_LABELS.reconciled,
      analysisSource,
      financingLabel: "Reconciled outstanding financing",
      financingAmount,
      pendingAmount: null,
      detail: `Reconciled outstanding financing for ${reportingYear} is shown for comparison only. It is not substituted for portfolio exposure or exposure at default.`,
    };
  }

  if (reconciliation.status === "legacy_only") {
    return {
      statusLabel: STATUS_LABELS.legacy_only,
      analysisSource,
      financingLabel: "Outstanding financing",
      financingAmount: null,
      pendingAmount: null,
      detail: `No registered financing facilities are recorded for ${reportingYear}. The analysis uses recorded portfolio exposures.`,
    };
  }

  return {
    statusLabel: STATUS_LABELS.empty,
    analysisSource,
    financingLabel: "Outstanding financing",
    financingAmount: null,
    pendingAmount: null,
    detail: `No financing records are available for ${reportingYear}. The analysis uses recorded portfolio exposures.`,
  };
}
