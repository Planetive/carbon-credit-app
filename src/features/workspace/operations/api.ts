import { BACKEND_URL, getAccessToken } from "@/api/config";

export type EquipmentRow = {
  id: string;
  facility_id: string;
  code: string;
  name: string;
  category: string;
  equipment_type: string;
  operating_status: string;
  source_reference: string | null;
};

export type StatusRow = {
  id: string;
  equipment_id: string;
  operating_status: string;
  effective_on: string;
  source_reference: string | null;
};

export type MeterRow = {
  id: string;
  facility_id: string;
  equipment_id: string | null;
  source_key: string;
  name: string;
  medium: string;
  measurement_type: string;
  unit: string;
  transmitter_state: string;
  source_reference: string | null;
  calibration_on: string | null;
  calibration_note: string | null;
};

export type StreamRow = {
  id: string;
  facility_id: string;
  equipment_id: string | null;
  meter_id: string | null;
  stream_role: string;
  transmitter_state: string;
  source_reference: string | null;
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${BACKEND_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export function listEquipment(facilityId?: string): Promise<EquipmentRow[]> {
  const query = facilityId && facilityId !== "all" ? `?facility_id=${facilityId}` : "";
  return request(`/api/v1/operations/equipment${query}`);
}

export function createEquipment(body: Record<string, unknown>): Promise<EquipmentRow> {
  return request("/api/v1/operations/equipment", { method: "POST", body: JSON.stringify(body) });
}

export function listEquipmentStatus(equipmentId: string): Promise<StatusRow[]> {
  return request(`/api/v1/operations/equipment/${equipmentId}/status`);
}

export function addEquipmentStatus(equipmentId: string, body: Record<string, unknown>): Promise<StatusRow> {
  return request(`/api/v1/operations/equipment/${equipmentId}/status`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function listMeters(facilityId?: string): Promise<MeterRow[]> {
  const query = facilityId && facilityId !== "all" ? `?facility_id=${facilityId}` : "";
  return request(`/api/v1/operations/meters${query}`);
}

export function createMeter(body: Record<string, unknown>): Promise<MeterRow> {
  return request("/api/v1/operations/meters", { method: "POST", body: JSON.stringify(body) });
}

export function listStreams(facilityId?: string): Promise<StreamRow[]> {
  const query = facilityId && facilityId !== "all" ? `?facility_id=${facilityId}` : "";
  return request(`/api/v1/operations/streams${query}`);
}

export function createStream(body: Record<string, unknown>): Promise<StreamRow> {
  return request("/api/v1/operations/streams", { method: "POST", body: JSON.stringify(body) });
}

export type ProductRow = {
  id: string;
  code: string;
  name: string;
  production_unit: string;
};

export type MaterialRow = {
  id: string;
  code: string;
  name: string;
  category: string;
  measurement_unit: string;
};

export type ProductionRow = {
  id: string;
  facility_id: string;
  product_id: string;
  period_start: string;
  period_end: string;
  quantity_state: string;
  quantity: string | null;
  unit: string | null;
  basis: string | null;
  source_reference: string | null;
  remark: string | null;
  quality_status: string;
  selected: boolean;
};

export type MovementRow = {
  id: string;
  facility_id: string;
  material_id: string;
  period_start: string;
  period_end: string;
  movement_type: string;
  feed_class: string;
  quantity_state: string;
  quantity: string | null;
  unit: string | null;
  quantity_origin: string;
  inventory_boundary: string;
  source_reference: string | null;
  remark: string | null;
  quality_status: string;
};

export type ReconciliationRow = {
  facility_id: string;
  material_id: string;
  period_start: string;
  period_end: string;
  inventory_boundary: string;
  unit: string;
  opening: string | null;
  receipts: string | null;
  reported_consumption: string | null;
  inferred_consumption: string | null;
  closing: string | null;
  status: string;
  expected_closing: string | null;
  consumption_basis: string | null;
  note: string;
};

function periodQuery(facilityId?: string, period?: { period_start: string; period_end: string }): string {
  const params = new URLSearchParams();
  if (facilityId && facilityId !== "all") params.set("facility_id", facilityId);
  if (period) {
    params.set("period_start", period.period_start);
    params.set("period_end", period.period_end);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

export function listProducts(): Promise<ProductRow[]> {
  return request("/api/v1/operations/products");
}

export function createProduct(body: Record<string, unknown>): Promise<ProductRow> {
  return request("/api/v1/operations/products", { method: "POST", body: JSON.stringify(body) });
}

export function listMaterials(): Promise<MaterialRow[]> {
  return request("/api/v1/operations/materials");
}

export function createMaterial(body: Record<string, unknown>): Promise<MaterialRow> {
  return request("/api/v1/operations/materials", { method: "POST", body: JSON.stringify(body) });
}

export function listProduction(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
): Promise<ProductionRow[]> {
  return request(`/api/v1/operations/production${periodQuery(facilityId, period)}`);
}

export function createProduction(body: Record<string, unknown>): Promise<ProductionRow> {
  return request("/api/v1/operations/production", { method: "POST", body: JSON.stringify(body) });
}

export function selectProduction(recordId: string): Promise<ProductionRow> {
  return request(`/api/v1/operations/production/${recordId}`, {
    method: "PATCH",
    body: JSON.stringify({ selected: true }),
  });
}

export function listMovements(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
): Promise<MovementRow[]> {
  return request(`/api/v1/operations/material-movements${periodQuery(facilityId, period)}`);
}

export function createMovement(body: Record<string, unknown>): Promise<MovementRow> {
  return request("/api/v1/operations/material-movements", { method: "POST", body: JSON.stringify(body) });
}

export function listReconciliation(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
): Promise<ReconciliationRow[]> {
  return request(`/api/v1/operations/reconciliation${periodQuery(facilityId, period)}`);
}

export type Measurement = {
  quantity_state: string;
  quantity: string | null;
  unit: string | null;
};

export type FuelRow = {
  id: string;
  facility_id: string;
  equipment_id: string | null;
  meter_id: string | null;
  period_start: string;
  period_end: string;
  source_series: string;
  fuel_code: string;
  fuel_name: string;
  fuel_family: string;
  record_class: string;
  energy_basis: string;
  volume: Measurement;
  mass: Measurement;
  calorific: Measurement;
  energy: Measurement;
  source_reference: string | null;
  remark: string | null;
  quality_status: string;
};

export type ElectricityRow = {
  id: string;
  facility_id: string;
  equipment_id: string | null;
  meter_id: string | null;
  period_start: string;
  period_end: string;
  source_series: string;
  electricity_role: string;
  reading_band: string;
  supplier: string | null;
  generation_source: string | null;
  quantity_state: string;
  quantity: string | null;
  unit: string | null;
  source_reference: string | null;
  remark: string | null;
  quality_status: string;
};

export type MeterReadingRow = {
  id: string;
  facility_id: string;
  meter_id: string;
  period_start: string;
  period_end: string;
  read_on: string;
  source_series: string;
  reading_band: string;
  quantity_state: string;
  quantity: string | null;
  unit: string | null;
  remark: string | null;
  quality_status: string;
};

export type OperatingRow = {
  id: string;
  facility_id: string;
  equipment_id: string | null;
  meter_id: string | null;
  period_start: string;
  period_end: string;
  source_series: string;
  record_kind: string;
  quantity_state: string;
  quantity: string | null;
  unit: string | null;
  remark: string | null;
  quality_status: string;
};

export type FuelSeriesCheck = {
  source_series: string;
  status: string;
  measurement: string;
  unit: string | null;
  series: { source_series: string; quantities: string[]; combined_total: null }[];
  combined_total: null;
};

export type ElectricityCheck = {
  source_series: string;
  reading_band: string;
  status: string;
  register_delta: string | null;
  compared_role: string | null;
  readings_unchanged: boolean;
  roles_combined: boolean;
};

export type EnergyChecks = {
  fuel: FuelSeriesCheck[];
  electricity: ElectricityCheck[];
};

function energyQuery(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
  equipmentId?: string,
  meterId?: string,
): string {
  const params = new URLSearchParams();
  if (facilityId && facilityId !== "all") params.set("facility_id", facilityId);
  if (equipmentId) params.set("equipment_id", equipmentId);
  if (meterId) params.set("meter_id", meterId);
  if (period) {
    params.set("period_start", period.period_start);
    params.set("period_end", period.period_end);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

export function listFuel(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
  equipmentId?: string,
  meterId?: string,
): Promise<FuelRow[]> {
  return request(`/api/v1/operations/fuel${energyQuery(facilityId, period, equipmentId, meterId)}`);
}

export function createFuel(body: Record<string, unknown>): Promise<FuelRow> {
  return request("/api/v1/operations/fuel", { method: "POST", body: JSON.stringify(body) });
}

export function listElectricity(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
  equipmentId?: string,
  meterId?: string,
): Promise<ElectricityRow[]> {
  return request(`/api/v1/operations/electricity${energyQuery(facilityId, period, equipmentId, meterId)}`);
}

export function createElectricity(body: Record<string, unknown>): Promise<ElectricityRow> {
  return request("/api/v1/operations/electricity", { method: "POST", body: JSON.stringify(body) });
}

export function listMeterReadings(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
  meterId?: string,
): Promise<MeterReadingRow[]> {
  return request(`/api/v1/operations/meter-readings${energyQuery(facilityId, period, undefined, meterId)}`);
}

export function createMeterReading(body: Record<string, unknown>): Promise<MeterReadingRow> {
  return request("/api/v1/operations/meter-readings", { method: "POST", body: JSON.stringify(body) });
}

export function listOperatingRecords(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
  equipmentId?: string,
): Promise<OperatingRow[]> {
  return request(`/api/v1/operations/operating-records${energyQuery(facilityId, period, equipmentId)}`);
}

export function createOperatingRecord(body: Record<string, unknown>): Promise<OperatingRow> {
  return request("/api/v1/operations/operating-records", { method: "POST", body: JSON.stringify(body) });
}

export function listEnergyChecks(
  facilityId?: string,
  period?: { period_start: string; period_end: string },
): Promise<EnergyChecks> {
  return request(`/api/v1/operations/energy-checks${energyQuery(facilityId, period)}`);
}

export type ImportSheet = {
  name: string;
  headers: { column: string; header: string }[];
  row_count: number;
};

export type ImportUpload = {
  file_id: string;
  original_filename: string;
  content_sha256: string;
  byte_size: number;
  worksheets: ImportSheet[];
};

export type ImportFieldCatalog = {
  record_types: Record<string, string[]>;
};

export type ImportPreview = {
  facility_id: string;
  worksheets: string[];
  selected_sheet: string;
  periods: string[];
  mapping_name?: string;
  mapped_columns: { field: string; column: string }[];
  unmapped_columns: string[];
  fixed_fields?: { field: string; origin: string }[];
  header_row?: number;
  start_row?: number;
  end_row?: number;
  rows: {
    row_number: number;
    committable: boolean;
    period_start: string | null;
    period_end: string | null;
    fields: Record<string, { cell_ref: string; origin?: string; original_text: string | null; state: string; quantity: string | null; unit: string | null }>;
  }[];
  issues: { kind: string; cell: string | null; message: string }[];
  requires_review: number;
  accepted_writes: number;
};

export type ImportBatch = {
  id: string;
  facility_id: string;
  status: string;
  created_count: number;
  skipped_count: number;
  revision_count: number;
  created_at: string;
};

export type ImportRevision = {
  id: string;
  previous_text: string | null;
  proposed_text: string | null;
  previous_quantity: string | null;
  proposed_quantity: string | null;
  previous_unit: string | null;
  proposed_unit: string | null;
  effect?: string;
  status: string;
  reason: string | null;
  reviewer_id: string | null;
  reviewed_at: string | null;
};

export type ImportMapping = {
  name: string;
  record_type: string;
  sheet_name: string;
  header_row: number;
  start_row?: number;
  end_row?: number;
  columns: Record<string, string>;
  constants?: Record<string, string>;
};

export type ImportPreviewSet = {
  accepted_writes: number;
  requires_review: number;
  mappings: ImportPreview[];
};

export type SheetHeaders = {
  sheet_name: string;
  header_row: number;
  headers: { column: string; header: string }[];
};

async function uploadRequest<T>(path: string, body: FormData): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${BACKEND_URL}${path}`, { method: "POST", body, headers });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export function listImportFields(): Promise<ImportFieldCatalog> {
  return request("/api/v1/operations/imports/fields");
}

export function uploadWorkbook(file: File): Promise<ImportUpload> {
  const body = new FormData();
  body.append("file", file);
  return uploadRequest("/api/v1/operations/imports/files", body);
}

export function listImportHeaders(fileId: string, sheetName: string, headerRow: number): Promise<SheetHeaders> {
  return request("/api/v1/operations/imports/headers", {
    method: "POST",
    body: JSON.stringify({ file_id: fileId, sheet_name: sheetName, header_row: headerRow }),
  });
}

export function previewImport(facilityId: string, fileId: string, mappings: ImportMapping[]): Promise<ImportPreviewSet> {
  return request("/api/v1/operations/imports/preview", {
    method: "POST",
    body: JSON.stringify({ facility_id: facilityId, file_id: fileId, mappings }),
  });
}

export function commitImport(facilityId: string, fileId: string, mappings: ImportMapping[]): Promise<{
  created_count: number;
  skipped_count: number;
  revision_count: number;
}> {
  return request("/api/v1/operations/imports/commit", {
    method: "POST",
    body: JSON.stringify({ facility_id: facilityId, file_id: fileId, mappings }),
  });
}

export function listImports(facilityId?: string): Promise<ImportBatch[]> {
  const query = facilityId && facilityId !== "all" ? `?facility_id=${facilityId}` : "";
  return request(`/api/v1/operations/imports${query}`);
}

export function listImportRevisions(status?: string): Promise<ImportRevision[]> {
  const query = status ? `?status_filter=${status}` : "";
  return request(`/api/v1/operations/imports/revisions${query}`);
}

export function acceptImportRevision(id: string, reason: string): Promise<ImportRevision> {
  return request(`/api/v1/operations/imports/revisions/${id}/accept`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function rejectImportRevision(id: string, reason: string): Promise<ImportRevision> {
  return request(`/api/v1/operations/imports/revisions/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
