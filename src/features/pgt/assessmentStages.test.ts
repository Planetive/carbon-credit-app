import { describe, expect, it } from "vitest";
import { coverageLabel, resolveAssessmentView } from "./assessmentStages";

describe("PGT assessment stages", () => {
  it("maps legacy six-step links onto the four assessment stages", () => {
    expect(resolveAssessmentView(new URLSearchParams("step=1")).stage).toBe(1);
    expect(resolveAssessmentView(new URLSearchParams("step=2")).stage).toBe(2);
    expect(resolveAssessmentView(new URLSearchParams("step=3"))).toEqual({ stage: 3, section: "tsc" });
    expect(resolveAssessmentView(new URLSearchParams("step=4"))).toEqual({ stage: 3, section: "dnsh" });
    expect(resolveAssessmentView(new URLSearchParams("step=5"))).toEqual({ stage: 3, section: "mss" });
    expect(resolveAssessmentView(new URLSearchParams("step=6")).stage).toBe(4);
    expect(resolveAssessmentView(new URLSearchParams("stage=4")).stage).toBe(4);
    expect(resolveAssessmentView(new URLSearchParams("stage=3&section=dnsh"))).toEqual({ stage: 3, section: "dnsh" });
  });

  it("shows activity coverage without changing backend line-role values", () => {
    expect(coverageLabel("whole_facility")).toBe("Whole facility");
    expect(coverageLabel("component")).toBe("Part of facility");
  });
});
