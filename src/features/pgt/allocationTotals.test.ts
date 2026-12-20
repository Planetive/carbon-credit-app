import { describe, expect, it } from "vitest";
import { allocationTotals } from "./allocationTotals";

describe("PGT activity allocations", () => {
  it("keeps missing amounts empty and blocks overlapping whole-facility coverage", () => {
    expect(allocationTotals([{ line_role: "component", allocation_share: null, allocation_amount: null }], "1000.00")).toEqual({
      allocated: null,
      remaining: null,
      shareTotal: null,
      conflict: null,
    });
    expect(allocationTotals([
      { line_role: "whole_facility", allocation_share: "1", allocation_amount: null },
      { line_role: "component", allocation_share: "0.2", allocation_amount: null },
    ], "1000.00").conflict).toContain("cannot be combined");
  });

  it("does not double-count a line that records both a share and an amount", () => {
    const totals = allocationTotals([
      { line_role: "component", allocation_share: "0.25", allocation_amount: "200.00" },
      { line_role: "component", allocation_share: "0.25", allocation_amount: null },
    ], "1000.00");
    expect(totals.allocated).toBe("500.00");
    expect(totals.remaining).toBe("500.00");
    expect(totals.conflict).toBeNull();
  });
});
