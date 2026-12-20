import { EXISTING_FINANCE_LOAN_TYPES, isSspLoanType, isUopLoanType } from "../config/loanTypeOptions";

export const PCAF_OUTSTANDING_BASIS = "outstanding_financing" as const;

export type PcafFacilityOption = {
  id: string;
  instance_key: string;
  facility_reference: string;
  instrument_type: string;
  currency: string;
  status: string;
  counterparty_id: string;
};

export type PcafFinancingPosition = {
  id: string;
  as_of_date: string;
  reporting_year: number;
  period_start: string;
  period_end: string;
  currency: string;
  outstanding_amount: string | null;
  committed_amount: string | null;
};

export type PcafBindingSelection = {
  facilityId: string;
  snapshotId: string;
  instanceKey: string;
  currency: string;
  reportingYear: number;
  periodStart: string;
  periodEnd: string;
  outstandingAmount: string;
  asOfDate: string;
};

export type PcafBindingFields = {
  financing_facility_id: string;
  financing_snapshot_id: string;
  financing_amount_basis: typeof PCAF_OUTSTANDING_BASIS;
  financing_currency: string;
  financing_period_start: string;
  financing_period_end: string;
  financing_instance_id: string;
  reporting_year: string;
};

export function pcafLoanSupportsFacilityBinding(loanType: string | null | undefined): boolean {
  const key = String(loanType || "");
  if (!key || isUopLoanType(key) || isSspLoanType(key) || key.includes("facilitated") || key === "aggregate") {
    return false;
  }
  return (EXISTING_FINANCE_LOAN_TYPES as readonly string[]).includes(key);
}

export function calendarPeriodForYear(year: number): { periodStart: string; periodEnd: string } {
  return {
    periodStart: `${year}-01-01`,
    periodEnd: `${year}-12-31`,
  };
}

export function outstandingNumber(amount: string | null | undefined): number | null {
  if (amount == null || amount === "") return null;
  const value = Number(amount);
  return Number.isFinite(value) ? value : null;
}

export function bindingFields(selection: PcafBindingSelection): PcafBindingFields {
  return {
    financing_facility_id: selection.facilityId,
    financing_snapshot_id: selection.snapshotId,
    financing_amount_basis: PCAF_OUTSTANDING_BASIS,
    financing_currency: selection.currency,
    financing_period_start: selection.periodStart,
    financing_period_end: selection.periodEnd,
    financing_instance_id: selection.instanceKey,
    reporting_year: String(selection.reportingYear),
  };
}

export function positionMatchesSelection(
  position: PcafFinancingPosition,
  terms: { reportingYear: number; periodStart: string; periodEnd: string; currency: string },
): boolean {
  return (
    position.reporting_year === terms.reportingYear &&
    position.period_start === terms.periodStart &&
    position.period_end === terms.periodEnd &&
    position.currency === terms.currency
  );
}

export const DEFERRED_PCAF_BINDING_CASES = [
  "Use of proceeds",
  "Securitization and structured products",
  "Facilitated financing",
  "Aggregate portfolio rows",
] as const;
