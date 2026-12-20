import type { AnswerType, RequirementNode, SavedResponse } from "./types";

const NUMERIC_REQUIREMENTS = new Set([
  "pgt2025:mitigation:e4:criterion:green:001",
  "pgt2025:mitigation:e11:criterion:green:001",
  "pgt2025:mitigation:b2:criterion:green:008",
  "pgt2025:mitigation:e5:criterion:green:002",
  "pgt2025:mitigation:b3:criterion:green:016",
]);

export function flattenQuestions(nodes: RequirementNode[]): RequirementNode[] {
  const questions: RequirementNode[] = [];
  const walk = (node: RequirementNode) => {
    if (node.counts_as_question) questions.push(node);
    node.children.forEach(walk);
  };
  nodes.forEach(walk);
  return questions;
}

export function inferredAnswerType(node: RequirementNode, saved?: SavedResponse): AnswerType | null {
  if (saved?.answer_type && ["numeric", "boolean", "text", "selection", "document"].includes(saved.answer_type)) {
    return saved.answer_type as AnswerType;
  }
  if (NUMERIC_REQUIREMENTS.has(node.id)) return "numeric";
  const basis = `${node.verification_basis || ""} ${node.role || ""}`.toLowerCase();
  if (basis.includes("numeric") || basis.includes("measurement") || basis.includes("threshold")) return "numeric";
  if (basis.includes("document")) return "document";
  if (basis.includes("boolean") || basis.includes("yes/no") || basis.includes("yes or no")) return "boolean";
  return null;
}

export function plainRequirementExplanation(node: RequirementNode): string {
  const layer = node.layer === "screening"
    ? "This technical requirement asks whether the financed activity meets the printed condition."
    : node.layer === "mss"
      ? "This safeguard asks whether the applicable social requirement is met."
      : "This safeguard asks whether the activity avoids significant harm under the printed condition.";
  const obligation = node.obligation === "mandatory"
    ? " The methodology marks this item as mandatory."
    : node.obligation === "recommended"
      ? " The methodology marks this item as recommended."
      : node.obligation === "conditional"
        ? " This item applies only when the printed condition is relevant."
        : "";
  return `${layer}${obligation} The original methodology wording is shown below and is not rewritten.`;
}
