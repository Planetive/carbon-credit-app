import { describe, expect, it } from "vitest";

import { blockedFromOfficialReporting } from "./officialReporting";

describe("official reporting exclusions", () => {
  it("keeps an implemented calculator result", () => {
    expect(blockedFromOfficialReporting({ method: "epa_stationary", raw: {} })).toBe(false);
  });

  it("excludes unverified imports and preview results", () => {
    expect(blockedFromOfficialReporting({ method: "activity_data", raw: {} })).toBe(true);
    expect(
      blockedFromOfficialReporting({
        method: "epa_stationary",
        raw: { result_authority: "client_supplied_not_verified", reportable: false },
      }),
    ).toBe(true);
    expect(
      blockedFromOfficialReporting({
        method: "location_based",
        raw: { result_authority: "preview-not-reportable" },
      }),
    ).toBe(true);
    expect(blockedFromOfficialReporting({ method: "market_based", raw: {} })).toBe(true);
  });
});
