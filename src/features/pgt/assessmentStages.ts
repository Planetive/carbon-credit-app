export const ASSESSMENT_STAGES = ["Financing", "Activities", "Assessment", "Review & Approval"] as const;

export type AssessmentStage = 1 | 2 | 3 | 4;
export type AssessmentSection = "tsc" | "dnsh" | "mss";

export function resolveAssessmentView(params: URLSearchParams): { stage: AssessmentStage; section: AssessmentSection } {
  const stageParam = params.get("stage");
  const sectionParam = params.get("section");
  const section: AssessmentSection = sectionParam === "dnsh" || sectionParam === "mss" || sectionParam === "tsc"
    ? sectionParam
    : "tsc";
  if (stageParam) {
    const value = Number(stageParam);
    const stage: AssessmentStage = value === 2 || value === 3 || value === 4 ? value : 1;
    return { stage, section };
  }
  const legacy = params.get("step");
  if (legacy === "2") return { stage: 2, section };
  if (legacy === "3") return { stage: 3, section: sectionParam ? section : "tsc" };
  if (legacy === "4") return { stage: 3, section: sectionParam ? section : "dnsh" };
  if (legacy === "5") return { stage: 3, section: sectionParam ? section : "mss" };
  if (legacy === "6") return { stage: 4, section };
  return { stage: 1, section };
}

export function coverageLabel(lineRole: string): string {
  if (lineRole === "whole_facility") return "Whole facility";
  if (lineRole === "component") return "Part of facility";
  return lineRole;
}
