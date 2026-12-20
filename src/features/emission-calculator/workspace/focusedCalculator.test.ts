import { describe, expect, it } from "vitest";
import { isFocusedCalculatorPath } from "./focusedCalculator";

describe("focused calculator routes", () => {
  it("recognises the EPA and DEFRA calculator routes", () => {
    expect(isFocusedCalculatorPath("/emission-calculator-epa")).toBe(true);
    expect(isFocusedCalculatorPath("/emission-calculator-uk")).toBe(true);
    expect(isFocusedCalculatorPath("/dashboard")).toBe(false);
    expect(isFocusedCalculatorPath("/emission-results-calculator")).toBe(false);
    expect(isFocusedCalculatorPath("/pgt-taxonomy")).toBe(false);
  });
});
