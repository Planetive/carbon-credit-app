import { describe, expect, it } from "vitest";
import { boundCalculationSkipsLegacyExposureWrite } from "./legacyExposureWrite";

describe("PCAF legacy exposure write", () => {
  it("skips the exposures update when a saved calculation is bound to a facility", () => {
    expect(
      boundCalculationSkipsLegacyExposureWrite([
        { pcafInputs: { financing_facility_id: "fac-1", outstanding_amount: 100 } },
      ]),
    ).toBe(true);
  });

  it("keeps the legacy manual-entry exposure update when no facility is bound", () => {
    expect(boundCalculationSkipsLegacyExposureWrite([{ pcafInputs: { outstanding_amount: 100 } }])).toBe(false);
  });
});
