import { describe, expect, it } from "vitest";
import {
  CLIMATE_RISK_FIELD_HELP,
  CLIMATE_RISK_INTEGRATION_REQUIREMENTS,
  CLIMATE_RISK_PAGE_DESCRIPTION,
  CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE,
} from "./legacyExposureSource";

describe("Climate Risk Analysis exposure source", () => {
  it("uses the concise analysis description on the main interface", () => {
    expect(CLIMATE_RISK_PAGE_DESCRIPTION).toBe(
      "Assess the financial impact of climate-related risks across your portfolio.",
    );
  });

  it("defines portfolio exposure without treating outstanding financing as exposure at default", () => {
    expect(CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE).toContain("portfolio exposure");
    expect(CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE).toContain("probability of default");
    expect(CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE).toContain("loss given default");
    expect(CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE).toContain("tenor");
    expect(CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE).toContain("not treated as exposure at default");
    expect(CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE).not.toContain("legacy");
  });

  it("keeps the approved banking tooltip text", () => {
    expect(CLIMATE_RISK_FIELD_HELP.portfolioExposure).toBe("The financial exposure included in the selected climate risk analysis.");
    expect(CLIMATE_RISK_FIELD_HELP.probabilityOfDefault).toBe("The estimated likelihood that a borrower will default over a specified time horizon.");
    expect(CLIMATE_RISK_FIELD_HELP.lossGivenDefault).toBe("The proportion of exposure expected to be lost if a borrower defaults.");
    expect(CLIMATE_RISK_FIELD_HELP.exposureAtDefault).toBe("The estimated financial exposure when a borrower defaults.");
    expect(CLIMATE_RISK_FIELD_HELP.tenor).toBe("The duration or remaining term of a financing agreement, according to the applicable risk calculation.");
    expect(CLIMATE_RISK_FIELD_HELP.baselineScenario).toBe("A reference scenario against which alternative climate risk scenarios are compared.");
    expect(CLIMATE_RISK_FIELD_HELP.transitionRisk).toBe("Financial risk arising from changes in climate policies, technology and market conditions.");
  });

  it("documents the remaining requirements before financing can replace analysis inputs", () => {
    expect(CLIMATE_RISK_INTEGRATION_REQUIREMENTS.join(" ")).toContain("exposure at default");
    expect(CLIMATE_RISK_INTEGRATION_REQUIREMENTS.join(" ")).toContain("never adds a linked legacy exposure a second time");
  });
});
