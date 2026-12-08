import { describe, expect, it } from "vitest";

import {
  boundaryRationale,
  dedupeActions,
  driverCaption,
  inventoryShare,
  missingScopeNote,
  partialComplianceSentence,
} from "./reportInterpretation";

describe("partial inventory interpretation", () => {
  it("does not turn a missing grand total into a percentage or a verified zero", () => {
    expect(inventoryShare(5842.595, null)).toBe("—");
    expect(inventoryShare(null, null)).toBe("—");
    expect(driverCaption(null, null, "0")).toBe("Not recorded");
    expect(driverCaption(5842.595, null, "5.842595")).toBe("5.842595 tCO2e");
    expect(missingScopeNote("Scope 2")).not.toMatch(/not significant|limited|insignificant emissions/i);
    expect(missingScopeNote("Scope 2")).toContain("not a verified zero");
    expect(partialComplianceSentence()).not.toContain("is compliant with the Greenhouse Gas Protocol");
  });

  it("does not call a planned applicable source not applicable", () => {
    expect(boundaryRationale("Process emissions", true, true)).not.toMatch(/not applicable/i);
    expect(boundaryRationale("Process emissions", true, true)).toContain("planned");
    expect(boundaryRationale("Purchased heat", false)).toContain("not present");
  });

  it("keeps one recommendation when the same action would otherwise be repeated", () => {
    const actions = dedupeActions([
      { action: "Establish monthly emissions governance and performance tracking routines." },
      { action: "Establish monthly emissions governance and performance tracking routines." },
      { action: "Strengthen emissions data quality and category-level verification practices." },
    ]);
    expect(actions).toHaveLength(2);
    expect(actions.filter((row) => row.action.startsWith("Strengthen"))).toHaveLength(1);
  });
});
