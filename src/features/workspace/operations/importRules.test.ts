import { describe, expect, it } from "vitest";

import { IMPORT_RECORD_LABELS, MappingDraft, fieldLabel, mappingFromDraft } from "./importRules";

describe("operational import labels", () => {
  it("keeps workbook mappings out of the field catalog", () => {
    const text = JSON.stringify(IMPORT_RECORD_LABELS);
    expect(text).not.toMatch(/UTL-|PRO-|Noventra|paraxylene|acetic/i);
    expect(fieldLabel("source_series")).toBe("source series");
    expect(Object.keys(IMPORT_RECORD_LABELS)).toEqual([
      "equipment",
      "meter",
      "production",
      "material_movement",
      "fuel",
      "electricity",
      "meter_reading",
      "operating",
    ]);
  });

  it("builds a column or a fixed value without inferring the other", () => {
    const draft: MappingDraft = {
      name: "receipts",
      recordType: "material_movement",
      sheetName: "Materials",
      headerRow: "2",
      startRow: "4",
      endRow: "8",
      modes: { material_code: "fixed", quantity: "column", unit: "unset" },
      columns: { material_code: "A", quantity: "C", unit: "" },
      constants: { material_code: "PX", quantity: "9", unit: "" },
    };
    const prepared = mappingFromDraft(draft);
    expect("mapping" in prepared).toBe(true);
    if (!("mapping" in prepared)) return;
    expect(prepared.mapping.header_row).toBe(2);
    expect(prepared.mapping.start_row).toBe(4);
    expect(prepared.mapping.end_row).toBe(8);
    expect(prepared.mapping.columns).toEqual({ quantity: "C" });
    expect(prepared.mapping.constants).toEqual({ material_code: "PX" });
    expect(prepared.mapping.constants).not.toHaveProperty("unit");
  });
});
