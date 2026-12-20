import { describe, expect, it } from "vitest";
import {
  buildEpaInventorySummary,
  buildUkInventorySummary,
  formatTonnesDisplay,
} from "./inventorySummary";

describe("inventory summary display", () => {
  it("shows two decimal places without changing the stored tonne value", () => {
    const tonnes = 5.31145;
    expect(formatTonnesDisplay(tonnes)).toBe("5.31");
    expect(tonnes).toBe(5.31145);
  });

  it("keeps a DEFRA missing scope distinct from a verified zero", () => {
    const missing = buildUkInventorySummary({
      scope1Kg: 0,
      scope2Kg: 0,
      scope3Kg: 0,
      scope1Recorded: false,
      scope2Recorded: false,
      scope3Recorded: false,
    });
    expect(missing.scope1Label).toBe("Not recorded");
    expect(missing.totalLabel).toBe("Not recorded");
    expect(missing.completenessLabel).toBe("No recorded emissions");

    const zero = buildUkInventorySummary({
      scope1Kg: 0,
      scope2Kg: 1200,
      scope3Kg: 0,
      scope1Recorded: true,
      scope2Recorded: true,
      scope3Recorded: false,
    });
    expect(zero.scope1Label).toBe("0.00");
    expect(zero.scope2Label).toBe("1.20");
    expect(zero.scope3Label).toBe("Not recorded");
    expect(zero.completenessLabel).toBe("Incomplete inventory");
    expect(zero.totalLabel).toContain("partial");
  });

  it("does not turn an unavailable EPA inventory into zero", () => {
    const summary = buildEpaInventorySummary({
      inventory: "unavailable",
      scope1: null,
      scope2: null,
      scope3: null,
      grand: null,
      scope1Label: "Unavailable",
      scope2Label: "Unavailable",
      scope3Label: "Unavailable",
      grandLabel: "Unavailable",
      statusLabel: "EPA totals have not loaded. This is not a zero inventory.",
      compactNote: "Emissions could not be loaded for this reporting year.",
      incomplete: true,
    });
    expect(summary.scope1Label).toBe("Unavailable");
    expect(summary.totalLabel).toBe("Unavailable");
    expect(summary.completenessTone).toBe("error");
    expect(summary.scope1Label).not.toBe("0.00");
  });

  it("keeps an unassigned EPA scope distinct from recorded emissions", () => {
    const summary = buildEpaInventorySummary({
      inventory: "partial",
      scope1: 5.31145,
      scope2: null,
      scope3: null,
      grand: null,
      scope1Label: "5.31145",
      scope2Label: "Unassigned",
      scope3Label: "Unassigned",
      grandLabel: "Partial",
      statusLabel: "Partial inventory",
      compactNote: null,
      incomplete: false,
    });
    expect(summary.scope1Label).toBe("5.31");
    expect(summary.scope2Label).toBe("Unassigned");
    expect(summary.totalLabel).toBe("Partial");
    expect(summary.completenessLabel).toBe("Incomplete inventory");
  });
});
