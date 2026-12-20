import { describe, expect, it } from "vitest";
import { FIELD_HELP, STATUS_HELP } from "./fieldHelp";

describe("financing register field help", () => {
  it("keeps the approved explanation text for each labelled field", () => {
    expect(FIELD_HELP.counterparty).toBe("The company, individual or organization receiving financing from your financial institution.");
    expect(FIELD_HELP.facilityReference).toBe("The unique reference used by your institution to identify this loan or financing agreement.");
    expect(FIELD_HELP.balanceAsOf).toBe("The specific date on which the financial balances were measured.");
    expect(FIELD_HELP.taxonomyAssessmentAmount).toBe("A separately recorded financing amount intended for taxonomy assessment where applicable. This is not automatically inferred from other financing balances.");
    expect(FIELD_HELP.historicalPcafLinking).toBe("Connect existing financed-emissions records to the Financing Facility Register without changing their original calculations.");
    expect(STATUS_HELP.active).toBe("A financing facility currently in effect.");
  });
});
