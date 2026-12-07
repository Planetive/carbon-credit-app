import { describe, expect, it } from "vitest";

type Input = {
  category: "processing_sold_products" | "use_of_sold_products";
  classification: "intermediate" | "final";
  processingActivity?: string;
  usePhaseType?: "direct" | "indirect";
  alreadyInScope12?: "yes" | "no" | "unknown";
};

function screen(input: Input): { eligible: boolean; outcome: string } {
  if (input.alreadyInScope12 === "yes") return { eligible: false, outcome: "scope_1_or_2" };
  if (input.category === "processing_sold_products") {
    if (input.classification !== "intermediate") {
      return { eligible: false, outcome: "classification_mismatch" };
    }
    if (!input.processingActivity) return { eligible: false, outcome: "needs_review" };
    return { eligible: true, outcome: "eligible" };
  }
  if (!input.usePhaseType) return { eligible: false, outcome: "needs_review" };
  if (input.classification === "intermediate" && input.usePhaseType !== "direct") {
    return { eligible: false, outcome: "classification_mismatch" };
  }
  if (input.classification !== "final" && input.classification !== "intermediate") {
    return { eligible: false, outcome: "classification_mismatch" };
  }
  return { eligible: true, outcome: "eligible" };
}

describe("sold products eligibility (UI mirror)", () => {
  it("keeps Cat 10 processing intermediate-only", () => {
    expect(
      screen({
        category: "processing_sold_products",
        classification: "intermediate",
        processingActivity: "Heating, melting, smelting",
      }).eligible,
    ).toBe(true);
    expect(
      screen({
        category: "processing_sold_products",
        classification: "final",
        processingActivity: "Heating, melting, smelting",
      }).outcome,
    ).toBe("classification_mismatch");
  });

  it("allows final energy-consuming products and intermediate fuels on Cat 11", () => {
    expect(
      screen({
        category: "use_of_sold_products",
        classification: "final",
        usePhaseType: "indirect",
      }).eligible,
    ).toBe(true);
    expect(
      screen({
        category: "use_of_sold_products",
        classification: "intermediate",
        usePhaseType: "direct",
      }).eligible,
    ).toBe(true);
    expect(
      screen({
        category: "use_of_sold_products",
        classification: "intermediate",
        usePhaseType: "indirect",
      }).outcome,
    ).toBe("classification_mismatch");
  });

  it("blocks products already in Scope 1/2", () => {
    expect(
      screen({
        category: "use_of_sold_products",
        classification: "final",
        usePhaseType: "direct",
        alreadyInScope12: "yes",
      }).outcome,
    ).toBe("scope_1_or_2");
  });
});
