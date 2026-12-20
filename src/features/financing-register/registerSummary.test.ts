import { describe, expect, it } from "vitest";
import { summarizeFacilities } from "./registerSummary";
import type { Facility } from "./types";

function facility(partial: Partial<Facility> & Pick<Facility, "id" | "status" | "currency">): Facility {
  return {
    organization_id: "org",
    counterparty_id: "party",
    instance_key: partial.id,
    facility_reference: partial.id,
    instrument_type: "term_loan",
    instrument_label: "Term loan",
    instrument_other_description: null,
    purpose: null,
    origination_date: null,
    maturity_date: null,
    created_by: null,
    created_at: "",
    updated_at: "",
    latest_effective_snapshot: null,
    ...partial,
  };
}

describe("financing register summary", () => {
  it("counts live facilities and keeps missing outstanding amounts out of the total", () => {
    const summary = summarizeFacilities([
      facility({
        id: "a",
        status: "active",
        currency: "PKR",
        latest_effective_snapshot: {
          id: "s1",
          facility_id: "a",
          organization_id: "org",
          reporting_year: 2026,
          period_start: "2026-01-01",
          period_end: "2026-12-31",
          as_of_date: "2026-12-31",
          currency: "PKR",
          source: "manual",
          is_effective: true,
          supersedes_snapshot_id: null,
          superseded_by_id: null,
          correction_reason: null,
          corrected_by: null,
          recorded_at: "",
          committed_amount: null,
          disbursed_amount: null,
          outstanding_amount: "1000.50",
          taxonomy_assessment_amount: null,
          warnings: [],
        },
      }),
      facility({ id: "b", status: "pipeline", currency: "PKR" }),
      facility({
        id: "c",
        status: "active",
        currency: "PKR",
        latest_effective_snapshot: {
          id: "s2",
          facility_id: "c",
          organization_id: "org",
          reporting_year: 2026,
          period_start: "2026-01-01",
          period_end: "2026-12-31",
          as_of_date: "2026-06-30",
          currency: "PKR",
          source: "manual",
          is_effective: true,
          supersedes_snapshot_id: null,
          superseded_by_id: null,
          correction_reason: null,
          corrected_by: null,
          recorded_at: "",
          committed_amount: "0.00",
          disbursed_amount: null,
          outstanding_amount: null,
          taxonomy_assessment_amount: null,
          warnings: [],
        },
      }),
    ]);

    expect(summary.totalFacilities).toBe(3);
    expect(summary.activeFacilities).toBe(2);
    expect(summary.missingPositions).toBe(1);
    expect(summary.outstanding).toEqual([
      { currency: "PKR", amount: "1000.50", recordedCount: 1, missingCount: 1 },
    ]);
  });
});
