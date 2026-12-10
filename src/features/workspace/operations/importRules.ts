export const IMPORT_RECORD_LABELS: Record<string, string> = {
  equipment: "Equipment",
  meter: "Meters",
  production: "Production",
  material_movement: "Material movements",
  fuel: "Fuel",
  electricity: "Electricity",
  meter_reading: "Meter readings",
  operating: "Steam and operating hours",
};

export function fieldLabel(field: string): string {
  return field.replace(/_/g, " ");
}

export type FieldMode = "unset" | "column" | "fixed";

export type MappingDraft = {
  name: string;
  recordType: string;
  sheetName: string;
  headerRow: string;
  startRow: string;
  endRow: string;
  modes: Record<string, FieldMode>;
  columns: Record<string, string>;
  constants: Record<string, string>;
};

export type PreparedMapping = {
  name: string;
  record_type: string;
  sheet_name: string;
  header_row: number;
  start_row?: number;
  end_row?: number;
  columns: Record<string, string>;
  constants: Record<string, string>;
};

function wholeRow(value: string): number | null {
  const text = value.trim();
  if (!/^\d+$/.test(text)) return null;
  const row = Number(text);
  if (row < 1 || row > 2000) return null;
  return row;
}

export function mappingFromDraft(draft: MappingDraft): { mapping: PreparedMapping } | { message: string } {
  const name = draft.name.trim();
  if (!name) return { message: "Enter a mapping name." };
  if (!draft.sheetName.trim()) return { message: "Choose a worksheet." };
  const headerRow = wholeRow(draft.headerRow);
  if (headerRow == null) return { message: "Enter a header row." };
  const startRow = draft.startRow.trim() ? wholeRow(draft.startRow) : null;
  const endRow = draft.endRow.trim() ? wholeRow(draft.endRow) : null;
  if (draft.startRow.trim() && startRow == null) return { message: "Enter a starting row." };
  if (draft.endRow.trim() && endRow == null) return { message: "Enter an ending row." };
  if (startRow != null && startRow <= headerRow) return { message: "The starting row must be below the header." };
  if (startRow != null && endRow != null && endRow < startRow) return { message: "The ending row must include the starting row." };
  const columns: Record<string, string> = {};
  const constants: Record<string, string> = {};
  Object.entries(draft.modes).forEach(([field, mode]) => {
    if (mode === "column" && draft.columns[field]) columns[field] = draft.columns[field];
    if (mode === "fixed" && draft.constants[field] && draft.constants[field].trim()) {
      constants[field] = draft.constants[field].trim();
    }
  });
  if (Object.keys(columns).length === 0) return { message: "Choose a column for at least one field." };
  const mapping: PreparedMapping = {
    name,
    record_type: draft.recordType,
    sheet_name: draft.sheetName,
    header_row: headerRow,
    columns,
    constants,
  };
  if (startRow != null) mapping.start_row = startRow;
  if (endRow != null) mapping.end_row = endRow;
  return { mapping };
}
