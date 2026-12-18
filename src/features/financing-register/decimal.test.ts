import { describe, expect, it } from "vitest";
import { allocationTotals, formatMoney, greaterThan, moneyOrNull, shareOrNull } from "./decimal";

describe("financing decimals", () => {
  it("keeps precise currency values, empty cells and explicit zero distinct", () => {
    expect(moneyOrNull("")).toBeNull();
    expect(moneyOrNull("0")).toBe("0.00");
    expect(moneyOrNull("999999999999999999.99")).toBe("999999999999999999.99");
    expect(greaterThan("999999999999999999.99", "999999999999999999.98")).toBe(true);
    expect(formatMoney("999999999999999999.99", "PKR")).toBe("999,999,999,999,999,999.99 PKR");
    expect(() => moneyOrNull("1000000000000000000.00")).toThrow();
    expect(() => moneyOrNull("0.001")).toThrow();
    expect(() => shareOrNull("1.00000001")).toThrow();
  });

  it("calculates known amounts without assuming missing allocations are zero", () => {
    expect(allocationTotals(["0.10", "0.20"], "0.31", "amount")).toEqual({
      allocated: "0.30", partial: false, remaining: "0.01",
    });
    expect(allocationTotals(["0.25", null], "1", "share")).toEqual({
      allocated: "25%", partial: true, remaining: null,
    });
    expect(allocationTotals(["0.00"], null, "amount")).toEqual({
      allocated: "0.00", partial: false, remaining: null,
    });
  });
});
