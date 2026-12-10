import { describe, expect, it } from "vitest";

import { meterSubmission, monthPeriod, quantitySubmission, visibleForFacility } from "./rules";

describe("operations register rules", () => {
  it("does not invent an identifier or a unit", () => {
    expect(meterSubmission({ transmitter: "absent", sourceKey: "", unit: "" })).toEqual({
      transmitter_state: "absent",
    });
    expect(() => meterSubmission({ transmitter: "absent", sourceKey: "MADE-UP", unit: "" })).toThrow(
      /does not get a meter identifier/,
    );
    expect(() => meterSubmission({ transmitter: "installed", sourceKey: "SYN-1", unit: " " })).toThrow(
      /unit unknown/,
    );
    expect(meterSubmission({ transmitter: "installed", sourceKey: " SYN-1 ", unit: "unknown" })).toEqual({
      source_key: "SYN-1",
      unit: "unknown",
      transmitter_state: "installed",
    });
  });

  it("filters a site without hiding the whole organization list", () => {
    const rows = [
      { facility_id: "site-a", name: "Boiler" },
      { facility_id: "site-b", name: "Turbine" },
    ];
    expect(visibleForFacility(rows, "all")).toHaveLength(2);
    expect(visibleForFacility(rows, "site-a").map((row) => row.name)).toEqual(["Boiler"]);
  });

  it("keeps missing quantities empty and stores an explicit zero", () => {
    expect(quantitySubmission({ state: "missing", quantity: "", unit: "" })).toEqual({
      quantity_state: "missing",
      quantity: null,
      unit: null,
    });
    expect(() => quantitySubmission({ state: "missing", quantity: "0", unit: "kg" })).toThrow(/does not store a number/);
    expect(quantitySubmission({ state: "explicit_zero", quantity: "", unit: "kg" })).toEqual({
      quantity_state: "explicit_zero",
      quantity: "0",
      unit: "kg",
    });
    expect(() => quantitySubmission({ state: "reported", quantity: "0", unit: "kg" })).toThrow(/explicit zero/);
    expect(() => quantitySubmission({ state: "reported", quantity: "-", unit: "kg" })).toThrow(/not zero/);
    expect(quantitySubmission({ state: "no_operation_confirmed", quantity: "", unit: "" })).toEqual({
      quantity_state: "no_operation_confirmed",
      quantity: null,
      unit: null,
    });
    expect(() => quantitySubmission({ state: "token_unresolved", quantity: "—", unit: "" })).toThrow(/not zero/);
    expect(monthPeriod("2026-02")).toEqual({ period_start: "2026-02-01", period_end: "2026-02-28" });
  });
});
