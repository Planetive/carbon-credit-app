import type { Facility } from "./types";

export type OutstandingTotal = {
  currency: string;
  amount: string;
  recordedCount: number;
  missingCount: number;
};

export type RegisterSummary = {
  totalFacilities: number;
  activeFacilities: number;
  missingPositions: number;
  outstanding: OutstandingTotal[];
};

function addDecimal(left: string, right: string): string {
  const scale = Math.max(2, (left.split(".")[1] || "").length, (right.split(".")[1] || "").length);
  const toUnits = (value: string) => {
    const [whole, fraction = ""] = value.split(".");
    return BigInt(`${whole}${fraction.padEnd(scale, "0")}`);
  };
  const total = toUnits(left) + toUnits(right);
  const digits = total.toString().padStart(scale + 1, "0");
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

export function hasRecordedPosition(facility: Facility, filterYear = ""): boolean {
  const snap = facility.latest_effective_snapshot;
  if (!snap) return false;
  if (filterYear && String(snap.reporting_year) !== filterYear) return false;
  return true;
}

export function summarizeFacilities(items: Facility[], filterYear = ""): RegisterSummary {
  const outstandingByCurrency = new Map<string, OutstandingTotal>();
  let activeFacilities = 0;
  let missingPositions = 0;

  for (const facility of items) {
    if (facility.status === "active") activeFacilities += 1;
    if (!hasRecordedPosition(facility, filterYear)) {
      missingPositions += 1;
      continue;
    }
    const amount = facility.latest_effective_snapshot?.outstanding_amount ?? null;
    const currency = facility.currency;
    const current = outstandingByCurrency.get(currency) || {
      currency,
      amount: "0.00",
      recordedCount: 0,
      missingCount: 0,
    };
    if (amount == null) current.missingCount += 1;
    else {
      current.amount = addDecimal(current.amount, amount);
      current.recordedCount += 1;
    }
    outstandingByCurrency.set(currency, current);
  }

  return {
    totalFacilities: items.length,
    activeFacilities,
    missingPositions,
    outstanding: [...outstandingByCurrency.values()].sort((a, b) => a.currency.localeCompare(b.currency)),
  };
}
