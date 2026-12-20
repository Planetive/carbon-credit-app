export type AllocationLine = {
  line_role: string;
  allocation_share: string | null;
  allocation_amount: string | null;
};

export type AllocationTotals = {
  allocated: string | null;
  remaining: string | null;
  shareTotal: string | null;
  conflict: string | null;
};

function decimal(value: string | null): number | null {
  if (value == null || value.trim() === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

function money(value: number): string {
  return value.toFixed(2);
}

export function allocationTotals(lines: AllocationLine[], assessmentAmount: string | null): AllocationTotals {
  const whole = lines.filter((line) => line.line_role === "whole_facility").length;
  const component = lines.filter((line) => line.line_role === "component").length;
  if (whole > 1) return { allocated: null, remaining: null, shareTotal: null, conflict: "Only one whole-facility allocation is allowed." };
  if (whole && component) return { allocated: null, remaining: null, shareTotal: null, conflict: "Whole-facility and part-of-facility allocations cannot be combined." };

  let shareTotal = 0;
  let shareSeen = false;
  let allocated = 0;
  let amountSeen = false;
  const cap = decimal(assessmentAmount);

  for (const line of lines) {
    const share = decimal(line.allocation_share);
    const amount = decimal(line.allocation_amount);
    if (share != null) {
      shareSeen = true;
      shareTotal += share;
    }
    const contribution = Math.max(amount ?? 0, cap != null && share != null ? cap * share : 0);
    if (amount != null || share != null) {
      amountSeen = true;
      allocated += contribution;
    }
  }

  if (shareSeen && shareTotal > 1) {
    return { allocated: amountSeen ? money(allocated) : null, remaining: null, shareTotal: shareTotal.toFixed(8).replace(/0+$/, "").replace(/\.$/, ""), conflict: "Allocation shares exceed one." };
  }
  if (cap != null && amountSeen && allocated > cap) {
    return { allocated: money(allocated), remaining: money(cap - allocated), shareTotal: shareSeen ? String(shareTotal) : null, conflict: "Activity allocations exceed the bound assessment amount." };
  }

  return {
    allocated: amountSeen ? money(allocated) : null,
    remaining: cap != null && amountSeen ? money(cap - allocated) : null,
    shareTotal: shareSeen ? String(shareTotal) : null,
    conflict: null,
  };
}
