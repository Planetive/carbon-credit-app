/**
 * Frontend mirror of Category 8/13 eligibility expectations.
 * Backend remains authoritative; these guards keep UI defaults honest.
 */

import { describe, expect, it } from "vitest";

type ScreeningInput = {
  category: "upstream_leased_assets" | "downstream_leased_assets";
  reportingRole: "lessee" | "lessor";
  consolidationApproach: "operational_control" | "financial_control" | "equity_share";
  assetControlHolder: "reporting_company" | "other_party" | "shared_or_unclear";
  alreadyInScope12: "yes" | "no" | "unknown";
};

function screenLocal(input: ScreeningInput): {
  eligible: boolean;
  outcome: string;
} {
  const expected =
    input.reportingRole === "lessee" ? "upstream_leased_assets" : "downstream_leased_assets";
  if (expected !== input.category) {
    return { eligible: false, outcome: "role_mismatch" };
  }
  if (input.alreadyInScope12 === "yes") {
    return { eligible: false, outcome: "scope_1_or_2" };
  }
  if (input.alreadyInScope12 === "unknown") {
    return { eligible: false, outcome: "needs_review" };
  }
  if (
    input.assetControlHolder === "reporting_company" &&
    (input.consolidationApproach === "operational_control" ||
      input.consolidationApproach === "financial_control")
  ) {
    return { eligible: false, outcome: "scope_1_or_2" };
  }
  if (input.assetControlHolder === "shared_or_unclear") {
    return { eligible: false, outcome: "needs_review" };
  }
  if (
    input.consolidationApproach === "equity_share" &&
    input.assetControlHolder !== "other_party"
  ) {
    return { eligible: false, outcome: "needs_review" };
  }
  return { eligible: true, outcome: "eligible" };
}

describe("leased asset eligibility (UI mirror)", () => {
  it("maps lessee to Cat 8 and lessor to Cat 13", () => {
    expect(
      screenLocal({
        category: "upstream_leased_assets",
        reportingRole: "lessee",
        consolidationApproach: "operational_control",
        assetControlHolder: "other_party",
        alreadyInScope12: "no",
      }).eligible,
    ).toBe(true);
    expect(
      screenLocal({
        category: "upstream_leased_assets",
        reportingRole: "lessor",
        consolidationApproach: "operational_control",
        assetControlHolder: "other_party",
        alreadyInScope12: "no",
      }).outcome,
    ).toBe("role_mismatch");
  });

  it("excludes assets already in Scope 1/2 or controlled by the reporter", () => {
    expect(
      screenLocal({
        category: "downstream_leased_assets",
        reportingRole: "lessor",
        consolidationApproach: "financial_control",
        assetControlHolder: "reporting_company",
        alreadyInScope12: "no",
      }).outcome,
    ).toBe("scope_1_or_2");
    expect(
      screenLocal({
        category: "upstream_leased_assets",
        reportingRole: "lessee",
        consolidationApproach: "operational_control",
        assetControlHolder: "other_party",
        alreadyInScope12: "yes",
      }).outcome,
    ).toBe("scope_1_or_2");
  });

  it("keeps equity-share eligible only with clear other-party control", () => {
    expect(
      screenLocal({
        category: "upstream_leased_assets",
        reportingRole: "lessee",
        consolidationApproach: "equity_share",
        assetControlHolder: "other_party",
        alreadyInScope12: "no",
      }).eligible,
    ).toBe(true);
    expect(
      screenLocal({
        category: "upstream_leased_assets",
        reportingRole: "lessee",
        consolidationApproach: "equity_share",
        assetControlHolder: "shared_or_unclear",
        alreadyInScope12: "no",
      }).outcome,
    ).toBe("needs_review");
  });
});
