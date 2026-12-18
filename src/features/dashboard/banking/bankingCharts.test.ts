import { describe, expect, it, vi } from "vitest";
import { concentrationIsExtreme } from "./bankingCharts";
import { ILLUSTRATIVE_TREND, ILLUSTRATIVE_TREND_NOTE, showIllustrativeTrend } from "./illustrativeTrend";

describe("sector concentration", () => {
  it("flags a hybrid tile treatment when one sector is 90 percent or more", () => {
    expect(concentrationIsExtreme([{ name: "Power", value: 9958 }, { name: "Other", value: 42 }])).toBe(true);
    expect(concentrationIsExtreme([{ name: "Power", value: 60 }, { name: "Other", value: 40 }])).toBe(false);
    expect(concentrationIsExtreme([{ name: "Power", value: 10 }])).toBe(true);
  });

  it("keeps the trend preview labelled as illustrative", () => {
    expect(ILLUSTRATIVE_TREND_NOTE).toBe(
      "Illustrative preview only — historical trend will appear when comparable year-stamped data is available.",
    );
    expect(ILLUSTRATIVE_TREND.map((point) => point.year)).toEqual(["2019", "2020", "2021", "2022", "2023", "2024", "2025"]);
  });

  it("shows fictional history only in development or when the demo flag is on", () => {
    vi.stubEnv("VITE_ILLUSTRATIVE_TREND", "false");
    expect(showIllustrativeTrend()).toBe(false);
    vi.stubEnv("VITE_ILLUSTRATIVE_TREND", "true");
    expect(showIllustrativeTrend()).toBe(true);
    vi.unstubAllEnvs();
  });
});
