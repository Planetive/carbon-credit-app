import { FINANCING_REGISTER_PATH } from "@/features/financing-register/types";
import type { FinancingContext, FinancingPosition, FinancingPositionQuery, PositionAmountBasis } from "./types";

export function isPositionAmountBasis(value: string): value is PositionAmountBasis {
  return value === "outstanding_financing" || value === "committed_financing";
}

export function financingPositionQuery(
  terms: Omit<FinancingPositionQuery, "amount_basis"> & { amount_basis: string },
): FinancingPositionQuery | null {
  const { counterparty_id, financing_instance_id, reporting_year, period_start, period_end, currency, amount_basis } = terms;
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!counterparty_id || !financing_instance_id || !Number.isInteger(reporting_year)
    || reporting_year < 1990 || reporting_year > 2200
    || !day.test(period_start) || !day.test(period_end) || period_start > period_end
    || !/^[A-Z]{3}$/.test(currency) || !isPositionAmountBasis(amount_basis)) return null;
  return { counterparty_id, financing_instance_id, reporting_year, period_start, period_end, currency, amount_basis };
}

export function matchesFinancingTerms(position: FinancingPosition, query: FinancingPositionQuery): boolean {
  return position.reporting_year === query.reporting_year && position.period_start === query.period_start
    && position.period_end === query.period_end && position.currency === query.currency;
}

export function explicitlySelectedPosition(items: FinancingPosition[], id: string): FinancingPosition | undefined {
  return id ? items.find((item) => item.id === id) : undefined;
}

export function autoSelectedPosition(items: FinancingPosition[]): FinancingPosition | undefined {
  return items.length === 1 ? items[0] : undefined;
}

export function positionAmount(position: FinancingPosition, basis: PositionAmountBasis): string | null {
  return basis === "outstanding_financing" ? position.outstanding_amount : position.committed_amount;
}

export function positionAmountLabel(amount: string | null): string {
  return amount ?? "Financing amount missing";
}

export const FINANCING_CONTEXT_STATUS: Record<FinancingContext["status"], string> = {
  unbound: "No loan balance confirmed",
  unsupported_basis: "Amount basis not supported by register positions",
  missing_amount: "Financing amount missing",
  superseded: "Loan balance was superseded",
  verified: "Loan balance confirmed",
};

export function addPositionHref(facilityId: string, query: FinancingPositionQuery): string {
  const search = new URLSearchParams({
    tab: "positions",
    reporting_year: String(query.reporting_year),
    period_start: query.period_start,
    period_end: query.period_end,
  });
  return `${FINANCING_REGISTER_PATH}/${encodeURIComponent(facilityId)}?${search.toString()}`;
}
