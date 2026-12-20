import { describe, expect, it } from "vitest";
import { inferredAnswerType, plainRequirementExplanation } from "./answerControls";
import type { RequirementNode } from "./types";

const node: RequirementNode = {
  id: "pgt2025:mitigation:e1:criterion:green:001",
  layer: "screening",
  text: "All energy generation and cogeneration activities from solar photovoltaic and concentrated solar power are directly eligible.",
  role: "substantial_contribution",
  obligation: "not_specified",
  logic: "not_specified",
  applies_when: null,
  pages: [69],
  discrepancy_ids: [],
  verification_basis: null,
  resolution_status: null,
  counts_as_question: true,
  blocked: false,
  expert_review: false,
  referenced_activity_codes: [],
  includes_referenced_specific_dnsh: false,
  children: [],
};

describe("PGT answer controls", () => {
  it("keeps answer type unset until the criterion or a saved response determines it", () => {
    expect(inferredAnswerType(node)).toBeNull();
    expect(inferredAnswerType({ ...node, verification_basis: "Yes/No confirmation of the printed condition" })).toBe("boolean");
    expect(inferredAnswerType({ ...node, id: "pgt2025:mitigation:e4:criterion:green:001" })).toBe("numeric");
  });

  it("explains the requirement without changing the printed methodology text", () => {
    expect(plainRequirementExplanation(node)).toContain("original methodology wording");
    expect(plainRequirementExplanation(node)).not.toContain("directly eligible");
  });
});
