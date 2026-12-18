import { describe, expect, it } from "vitest";
import {
  allowedResponseStates,
  evidenceDocumentLabel,
  requirementMarks,
  evidenceReviewLabel,
  emptyCounts,
  trustedFinancingInstanceIds,
} from "./rules";

describe("Pakistan Green Taxonomy display rules", () => {
  it("names blocked, expert, mandatory, recommended and conditional requirements without an alignment class", () => {
    expect(requirementMarks({ blocked: true, expert_review: false, obligation: "mandatory" })).toEqual(["Blocked", "Mandatory"]);
    expect(requirementMarks({ blocked: false, expert_review: true, obligation: "recommended" })).toEqual(["Expert review", "Recommended"]);
    expect(requirementMarks({ blocked: false, expert_review: false, obligation: "conditional" })).toEqual(["Conditional"]);
    expect(requirementMarks({ blocked: false, expert_review: false, obligation: "not_specified" })).toEqual([]);
    expect(requirementMarks({ blocked: false, expert_review: false, obligation: "mandatory" }).join(" ").toLowerCase()).not.toContain("green");
  });

  it("keeps blocked requirements off compliant and non-compliant responses", () => {
    expect(allowedResponseStates({ blocked: true, expert_review: false })).toEqual([
      "requires_expert_review",
      "insufficient_information",
      "pending_evidence",
    ]);
    expect(allowedResponseStates({ blocked: false, expert_review: true })).not.toContain("compliant");
  });

  it("lists only non-aggregate financing instances stored on the calculation inputs", () => {
    const ids = trustedFinancingInstanceIds(
      [
        { counterparty_id: "cp", formula_id: "business_loan", inputs: { financing_instance_id: "fin-1" }, exposure_id: "exp-1" },
        { counterparty_id: "cp", formula_id: "aggregate", inputs: { financing_instance_id: "fin-total" } },
        { counterparty_id: "other", formula_id: "mortgage", inputs: { financing_instance_id: "fin-2" } },
        { counterparty_id: "cp", formula_id: "mortgage", inputs: {}, exposure_id: "exp-3" },
      ],
      "cp",
    );
    expect(ids).toEqual(["fin-1"]);
  });

  it("describes evidence metadata without treating it as a verified file", () => {
    expect(
      evidenceDocumentLabel({
        document_state: "metadata_only",
        uploaded: false,
        verified: false,
        current: false,
        valid_until: null,
      }),
    ).toContain("Metadata only");
    expect(
      evidenceDocumentLabel({
        document_state: "metadata_only",
        uploaded: false,
        verified: false,
        current: false,
        valid_until: null,
      }),
    ).toContain("not current");
  });

  it("reports progress as counts and does not add a percentage", () => {
    const label = evidenceReviewLabel(
      [{ ...emptyCounts(), answered: 2, unanswered: 3, pending_evidence: 1, blocked_requirements: 4 }],
      { ...emptyCounts(), pending_evidence: 1, in_review: 2 },
    );
    expect(label).toContain("Answered 2");
    expect(label).toContain("Blocked 4");
    expect(label).toContain("MSS in review 2");
    expect(label.toLowerCase()).not.toContain("align");
    expect(label).not.toContain("%");
  });
});
