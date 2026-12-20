import { describe, expect, it } from "vitest";
import {
  bindingFields,
  calendarPeriodForYear,
  outstandingNumber,
  pcafLoanSupportsFacilityBinding,
  positionMatchesSelection,
} from "./pcafFinancingBinding";

describe("PCAF financing binding rules", () => {
  it("supports standard PCAF asset classes and defers specialised structures", () => {
    expect(pcafLoanSupportsFacilityBinding("business-loan")).toBe(true);
    expect(pcafLoanSupportsFacilityBinding("mortgage")).toBe(true);
    expect(pcafLoanSupportsFacilityBinding("use-of-proceeds")).toBe(false);
    expect(pcafLoanSupportsFacilityBinding("securitization-structured-products")).toBe(false);
    expect(pcafLoanSupportsFacilityBinding("facilitated")).toBe(false);
    expect(pcafLoanSupportsFacilityBinding("aggregate")).toBe(false);
  });

  it("does not treat a mismatched period or currency as the selected position", () => {
    const position = {
      id: "snap",
      as_of_date: "2025-12-31",
      reporting_year: 2025,
      period_start: "2025-01-01",
      period_end: "2025-12-31",
      currency: "PKR",
      outstanding_amount: "750.00",
      committed_amount: "1000.00",
    };
    expect(positionMatchesSelection(position, {
      reportingYear: 2025,
      periodStart: "2025-01-01",
      periodEnd: "2025-12-31",
      currency: "PKR",
    })).toBe(true);
    expect(positionMatchesSelection(position, {
      reportingYear: 2025,
      periodStart: "2025-01-01",
      periodEnd: "2025-12-31",
      currency: "USD",
    })).toBe(false);
    expect(calendarPeriodForYear(2025)).toEqual({ periodStart: "2025-01-01", periodEnd: "2025-12-31" });
    expect(outstandingNumber("750.00")).toBe(750);
    expect(bindingFields({
      facilityId: "fac",
      snapshotId: "snap",
      instanceKey: "loan-1",
      currency: "PKR",
      reportingYear: 2025,
      periodStart: "2025-01-01",
      periodEnd: "2025-12-31",
      outstandingAmount: "750.00",
      asOfDate: "2025-12-31",
    })).toMatchObject({
      financing_amount_basis: "outstanding_financing",
      financing_instance_id: "loan-1",
      reporting_year: "2025",
    });
  });
});
