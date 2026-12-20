import { describe, expect, it } from "vitest";
import { findDuplicateCounterparties, normalizeCounterpartyName } from "./duplicateMatch";

describe("counterparty duplicate detection", () => {
  it("matches names after punctuation and spacing are ignored", () => {
    expect(normalizeCounterpartyName("  Sunrise Textiles Ltd. ")).toBe("sunrise textiles ltd");
    const matches = findDuplicateCounterparties("Sunrise Textiles Ltd", [
      { id: "1", name: "Sunrise Textiles Ltd." },
      { id: "2", name: "Other Borrower" },
    ]);
    expect(matches.map((row) => row.id)).toEqual(["1"]);
  });

  it("does not treat a blank name as a duplicate", () => {
    expect(findDuplicateCounterparties("   ", [{ id: "1", name: "Sunrise" }])).toEqual([]);
  });
});
