import { extractFinancingInstanceId } from "@/utils/financedExposureIdentity";
import { isAggregateFormulaId } from "@/utils/financedEmissionsReporting";
import {
  RESTRICTED_STATES,
  RESPONSE_STATES,
  type FinancingSelection,
  type ProgressCounts,
  type RequirementNode,
  type ResponseState,
} from "./types";

export const OBJECTIVE_LABELS: Record<string, string> = {
  climate_change_mitigation: "Climate change mitigation",
  climate_change_adaptation: "Climate change adaptation",
  sustainable_use_and_protection_of_water_resources: "Sustainable use and protection of water resources",
  protection_of_healthy_ecosystems_and_biodiversity: "Protection of healthy ecosystems and biodiversity",
  pollution_prevention_and_control: "Pollution prevention and control",
  promotion_of_circular_economy: "Promotion of circular economy",
  sustainable_land_management: "Sustainable land management",
  land_use_multiple_objectives: "Land use, more than one objective",
  tourism: "Tourism",
};

export const STATE_LABELS: Record<string, string> = {
  compliant: "Compliant response",
  non_compliant: "Non-compliant response",
  not_applicable_with_justification: "Not applicable, with justification",
  insufficient_information: "Insufficient information",
  pending_evidence: "Pending evidence",
  requires_expert_review: "Requires expert review",
};

export const LOGIC_LABELS: Record<string, string> = {
  all: "All of the following apply",
  any: "Any of the following can apply",
  one_of: "One of the following",
  one_of_risk_level: "One of the named risk levels",
  all_named: "All of the named items",
  not_specified: "The methodology does not specify how these items combine",
};

export const AMOUNT_BASIS_LABELS: Record<string, string> = {
  outstanding_financing: "Outstanding financing",
  committed_financing: "Committed financing",
  facilitated_amount: "Facilitated amount",
  other: "Other amount basis",
};

export const WORKFLOW_LABELS: Record<string, string> = {
  draft: "Draft",
};

export const NO_TRUSTED_FINANCING =
  "This counterparty has no non-aggregate PCAF financing instance. A facility without that record cannot open a draft. This screen does not create a PCAF calculation and does not accept a typed identifier.";

export const MSS_ENTITY_NOTE =
  "These questions are the official entity-level safeguards from the frozen methodology package. Answers belong to the counterparty, so a later change refreshes every open draft for that borrower. Another counterparty keeps a separate file. A saved answer is not taxonomy alignment.";

export function requirementMarks(node: Pick<RequirementNode, "blocked" | "expert_review" | "obligation">): string[] {
  const marks: string[] = [];
  if (node.blocked) marks.push("Blocked");
  if (node.expert_review) marks.push("Expert review");
  if (node.obligation === "mandatory") marks.push("Mandatory");
  else if (node.obligation === "recommended") marks.push("Recommended");
  else if (node.obligation === "conditional") marks.push("Conditional");
  else if (node.obligation === "illustrative") marks.push("Illustrative");
  else if (node.obligation === "explicitly_not_applicable") marks.push("Explicitly not applicable");
  else if (node.obligation === "ambiguous") marks.push("Ambiguous");
  return marks;
}

export function workflowLabel(status: string): string {
  return WORKFLOW_LABELS[status] || status;
}

export function objectiveLabel(code: string): string {
  return OBJECTIVE_LABELS[code] || code;
}

export function allowedResponseStates(node: Pick<RequirementNode, "blocked" | "expert_review">): readonly ResponseState[] {
  if (node.blocked || node.expert_review) return RESTRICTED_STATES;
  return RESPONSE_STATES;
}

export function emptyCounts(): ProgressCounts {
  return {
    answered: 0,
    unanswered: 0,
    pending_evidence: 0,
    in_review: 0,
    blocked_requirements: 0,
    expert_review_requirements: 0,
  };
}

export function sumCounts(rows: ProgressCounts[]): ProgressCounts {
  return rows.reduce((total, row) => ({
    answered: total.answered + row.answered,
    unanswered: total.unanswered + row.unanswered,
    pending_evidence: total.pending_evidence + row.pending_evidence,
    in_review: total.in_review + row.in_review,
    blocked_requirements: total.blocked_requirements + row.blocked_requirements,
    expert_review_requirements: total.expert_review_requirements + row.expert_review_requirements,
  }), emptyCounts());
}

export function evidenceReviewLabel(activities: ProgressCounts[], mss: ProgressCounts): string {
  const activity = sumCounts(activities);
  return [
    `Answered ${activity.answered}`,
    `Unanswered ${activity.unanswered}`,
    `Pending evidence ${activity.pending_evidence}`,
    `In review ${activity.in_review}`,
    `Blocked ${activity.blocked_requirements}`,
    `Expert review ${activity.expert_review_requirements}`,
    `MSS pending evidence ${mss.pending_evidence}`,
    `MSS in review ${mss.in_review}`,
  ].join(" · ");
}

export function evidenceDocumentLabel(record: {
  document_state: string;
  uploaded: boolean;
  verified: boolean;
  current: boolean;
  valid_until: string | null;
}): string {
  const state = record.verified
    ? "Verified document"
    : record.uploaded
      ? "Uploaded, not verified"
      : "Metadata only";
  const currency = record.current
    ? "Current"
    : record.valid_until
      ? "Outside the validity window"
      : "No end date, so this record is not current";
  return `${state}. ${currency}. Stored state: ${record.document_state}.`;
}

export function trustedFinancingInstanceIds(rows: FinancingSelection[], counterpartyId: string): string[] {
  const ids = new Set<string>();
  for (const row of rows) {
    if (row.counterparty_id && row.counterparty_id !== counterpartyId) continue;
    if (isAggregateFormulaId(row.formula_id)) continue;
    const instanceId = extractFinancingInstanceId(row.inputs);
    if (instanceId) ids.add(instanceId);
  }
  return [...ids].sort();
}

export function layerTitle(layer: string): string {
  if (layer === "screening") return "Substantial contribution";
  if (layer === "generic_dnsh") return "Generic DNSH";
  if (layer === "specific_dnsh") return "Activity-specific DNSH";
  if (layer === "mss") return "Minimum social safeguards";
  return layer;
}

export function nodesForLayer(nodes: RequirementNode[], layer: string): RequirementNode[] {
  return nodes.filter((node) => node.layer === layer);
}
