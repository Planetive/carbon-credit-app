import { describe, expect, it } from "vitest";
import { CLIMATE_RISK_LEGACY_EXPOSURE_NOTE } from "./legacyExposureSource";

describe("Climate Risk Analysis exposure source", () => {
  it("identifies stored legacy exposure as the analysis input", () => {
    expect(CLIMATE_RISK_LEGACY_EXPOSURE_NOTE).toContain("stored legacy exposure amounts");
    expect(CLIMATE_RISK_LEGACY_EXPOSURE_NOTE).toContain("probability of default");
    expect(CLIMATE_RISK_LEGACY_EXPOSURE_NOTE).toContain("loss given default");
    expect(CLIMATE_RISK_LEGACY_EXPOSURE_NOTE).toContain("tenor");
    expect(CLIMATE_RISK_LEGACY_EXPOSURE_NOTE).toContain("financing reconciliation");
  });
});
