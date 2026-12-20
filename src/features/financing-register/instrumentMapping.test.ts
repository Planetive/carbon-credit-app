import { describe, expect, it } from "vitest";
import {
  defaultInstrumentForPcafAssetClass,
  equityAmountBasisNote,
  formulaUsesEquityHolding,
  instrumentSupportsPcafAssetClass,
  instrumentSupportsPcafFormula,
  pcafAssetClassesForInstrument,
} from "./instrumentMapping";

describe("financing instrument to PCAF mapping", () => {
  it("maps supported debt instruments only to valid asset classes", () => {
    expect(pcafAssetClassesForInstrument("project_finance")).toEqual(["project-finance"]);
    expect(pcafAssetClassesForInstrument("mortgage")).toEqual(["mortgage"]);
    expect(pcafAssetClassesForInstrument("vehicle_finance")).toEqual(["motor-vehicle-loan"]);
    expect(instrumentSupportsPcafAssetClass("term_loan", "business-loan")).toBe(true);
    expect(instrumentSupportsPcafAssetClass("mortgage", "business-loan")).toBe(false);
    expect(instrumentSupportsPcafAssetClass("other", "business-loan")).toBe(false);
  });

  it("does not treat an equity investment as a debt business loan", () => {
    expect(instrumentSupportsPcafAssetClass("equity_investment", "business-loan")).toBe(false);
    expect(instrumentSupportsPcafAssetClass("equity_investment", "corporate-bond")).toBe(true);
    expect(formulaUsesEquityHolding("1a-listed-equity")).toBe(true);
    expect(formulaUsesEquityHolding("1b-unlisted-equity")).toBe(true);
    expect(formulaUsesEquityHolding("business-loan")).toBe(false);
    expect(instrumentSupportsPcafFormula("term_loan", "1b-unlisted-equity")).toBe(true);
    expect(instrumentSupportsPcafFormula("bond", "1a-listed-equity")).toBe(true);
    expect(instrumentSupportsPcafFormula("equity_investment", "1b-unlisted-equity")).toBe(true);
    expect(instrumentSupportsPcafFormula("equity_investment", "business-loan")).toBe(false);
    expect(instrumentSupportsPcafFormula("mortgage", "1b-unlisted-equity")).toBe(false);
    expect(equityAmountBasisNote("equity_investment")).toContain("outstanding equity holding");
    expect(equityAmountBasisNote("term_loan")).toBeNull();
  });

  it("suggests an instrument when registering a facility from a PCAF asset class", () => {
    expect(defaultInstrumentForPcafAssetClass("project-finance")).toBe("project_finance");
    expect(defaultInstrumentForPcafAssetClass("mortgage")).toBe("mortgage");
  });
});
