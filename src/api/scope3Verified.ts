/**
 * Verified Scope 3 calc/persist — server-authoritative.
 * Failures must surface to the UI; do not fall back to local emissions for save.
 */

import { apiFetch } from "./client";

export type Scope3VerifiedCalculation = {
  ok: boolean;
  save_allowed: boolean;
  period: string;
  reporting_year: number;
  scope: 3;
  category: string;
  method: string;
  quantity: number;
  unit: string;
  emissions_kg: number;
  total_kg_co2e: string;
  total_t_co2e: string;
  emissions_tco2e: string;
  factor: Record<string, unknown>;
  inputs: Record<string, unknown>;
  error?: string;
};

export type Scope3VerifiedSaveResult = {
  activity_id: string;
  assessment_id: string;
  organization_id: string;
  counterparty_id: string | null;
  emissions_tco2e: string;
  calculation: Scope3VerifiedCalculation;
  raw: Record<string, unknown>;
  idempotent_replay?: boolean;
};

/** Only pass through verified emission_activities UUIDs (not legacy scope3_* ids). */
export function verifiedActivityId(dbId: string | null | undefined): string | undefined {
  if (!dbId) return undefined;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(dbId)
    ? dbId
    : undefined;
}

export function calcScope3Freight(body: {
  vehicle_type: string;
  distance_km: number;
  weight_kg?: number;
  period: string;
}) {
  return apiFetch<Scope3VerifiedCalculation>("/api/v1/calc/scope3/freight", {
    method: "POST",
    body,
  });
}

export function saveScope3Freight(body: {
  vehicle_type: string;
  distance_km: number;
  weight_kg?: number;
  period: string;
  assessment_id: string;
  counterparty_id?: string | null;
  activity_id?: string | null;
  client_entry_id?: string | null;
  category?: "upstream_transportation" | "downstream_transportation";
}) {
  return apiFetch<Scope3VerifiedSaveResult>("/api/v1/calc/scope3/freight/records", {
    method: "POST",
    body,
  });
}

export function calcScope3BusinessTravel(body: {
  vehicle_type: string;
  distance_km: number;
  period: string;
}) {
  return apiFetch<Scope3VerifiedCalculation>("/api/v1/calc/scope3/business-travel", {
    method: "POST",
    body,
  });
}

export function saveScope3BusinessTravel(body: {
  vehicle_type: string;
  distance_km: number;
  period: string;
  assessment_id: string;
  counterparty_id?: string | null;
  activity_id?: string | null;
  client_entry_id?: string | null;
}) {
  return apiFetch<Scope3VerifiedSaveResult>(
    "/api/v1/calc/scope3/business-travel/records",
    { method: "POST", body },
  );
}

export function calcScope3EmployeeCommuting(body: {
  vehicle_type: string;
  distance_km: number;
  employees: number;
  period: string;
  distance_basis?: string;
  working_days_per_year?: number;
}) {
  return apiFetch<Scope3VerifiedCalculation>(
    "/api/v1/calc/scope3/employee-commuting",
    { method: "POST", body },
  );
}

export function saveScope3EmployeeCommuting(body: {
  vehicle_type: string;
  distance_km: number;
  employees: number;
  period: string;
  assessment_id: string;
  counterparty_id?: string | null;
  activity_id?: string | null;
  client_entry_id?: string | null;
  distance_basis?: string;
  working_days_per_year?: number;
}) {
  return apiFetch<Scope3VerifiedSaveResult>(
    "/api/v1/calc/scope3/employee-commuting/records",
    { method: "POST", body },
  );
}

export function calcScope3Waste(body: {
  material: string;
  disposal_method: string;
  mass_kg: number;
  period: string;
}) {
  return apiFetch<Scope3VerifiedCalculation>("/api/v1/calc/scope3/waste", {
    method: "POST",
    body,
  });
}

export function saveScope3Waste(body: {
  material: string;
  disposal_method: string;
  mass_kg: number;
  period: string;
  assessment_id: string;
  counterparty_id?: string | null;
  activity_id?: string | null;
  client_entry_id?: string | null;
  category?: "waste_generated" | "end_of_life";
}) {
  return apiFetch<Scope3VerifiedSaveResult>("/api/v1/calc/scope3/waste/records", {
    method: "POST",
    body,
  });
}

export function calcScope3Spend(body: {
  amount: number;
  period: string;
  supplier_id?: string;
  supplier_code?: string;
  activity_currency?: string;
  activity_price_year?: number;
  category?: "purchased_goods" | "capital_goods";
}) {
  return apiFetch<Scope3VerifiedCalculation>("/api/v1/calc/scope3/spend", {
    method: "POST",
    body,
  });
}

export function saveScope3Spend(body: {
  amount: number;
  period: string;
  assessment_id: string;
  counterparty_id?: string | null;
  activity_id?: string | null;
  client_entry_id?: string | null;
  supplier_id?: string;
  supplier_code?: string;
  activity_currency?: string;
  activity_price_year?: number;
  category?: "purchased_goods" | "capital_goods";
}) {
  return apiFetch<Scope3VerifiedSaveResult>("/api/v1/calc/scope3/spend/records", {
    method: "POST",
    body,
  });
}

export type Category3Activity = "A" | "B" | "C";
export type Category3EnergyType =
  | "electricity"
  | "district_heat_steam"
  | "onsite_heat_steam";

export function calcScope3FuelEnergy(body: {
  activity: Category3Activity;
  purchased_energy_type?: Category3EnergyType | null;
  fuel_type?: string | null;
  quantity?: number | null;
  unit?: string | null;
  period?: string | null;
  country?: string;
  grid_region?: string;
  factor_boundary?: string | null;
  linked_scope2_activity_id?: string | null;
  linked_scope1_activity_id?: string | null;
  assessment_id?: string | null;
}) {
  return apiFetch<Scope3VerifiedCalculation>("/api/v1/calc/scope3/fuel-energy", {
    method: "POST",
    body,
  });
}

export function calcScope3FuelEnergyComplete(body: {
  purchased_energy_type?: Category3EnergyType | null;
  quantity?: number | null;
  unit?: "kWh" | "MWh" | null;
  period?: string | null;
  country?: string;
  grid_region?: string;
  linked_scope2_activity_id?: string | null;
  assessment_id?: string | null;
}) {
  return apiFetch<Record<string, unknown>>("/api/v1/calc/scope3/fuel-energy/complete", {
    method: "POST",
    body,
  });
}

export function saveScope3FuelEnergy(body: {
  activity: Category3Activity;
  purchased_energy_type?: Category3EnergyType | null;
  fuel_type?: string | null;
  quantity?: number | null;
  unit?: string | null;
  period?: string | null;
  assessment_id: string;
  counterparty_id?: string | null;
  activity_id?: string | null;
  client_entry_id?: string | null;
  country?: string;
  grid_region?: string;
  factor_boundary?: string | null;
  linked_scope2_activity_id?: string | null;
  linked_scope1_activity_id?: string | null;
}) {
  return apiFetch<Scope3VerifiedSaveResult>("/api/v1/calc/scope3/fuel-energy/records", {
    method: "POST",
    body,
  });
}

export type LeasedCategory = "upstream_leased_assets" | "downstream_leased_assets";
export type LeasedMethod =
  | "fuel_combustion"
  | "purchased_electricity"
  | "purchased_heat_steam"
  | "refrigerant_leakage"
  | "documented_allocation"
  | "average_data";

export type LeasedAssetPayload = {
  category: LeasedCategory;
  method: LeasedMethod | string;
  period: string;
  reporting_role: "lessee" | "lessor" | string;
  consolidation_approach: string;
  asset_control_holder: string;
  already_in_scope_1_or_2: string;
  asset_type: string;
  asset_id: string;
  country: string;
  lease_type?: string | null;
  lease_start?: string | null;
  lease_end?: string | null;
  activity_data_basis?: "actual_consumption" | "longer_period_total" | string;
  grid_region?: string;
  energy_form?: string;
  fuel?: string | null;
  fuel_category?: string | null;
  quantity?: number | null;
  unit?: string | null;
  refrigerant_gas?: string | null;
  leakage_kg?: number | null;
  charge_kg?: number | null;
  leakage_rate_percent?: number | null;
  equipment_type?: string | null;
  documented_emissions_kg?: number | null;
  allocation_percent?: number | null;
  source_document?: string | null;
  source_period?: string | null;
};

export function screenScope3LeasedAssets(body: {
  category: LeasedCategory | string;
  reporting_role: string;
  consolidation_approach: string;
  asset_control_holder: string;
  already_in_scope_1_or_2: string;
  lease_type?: string | null;
}) {
  return apiFetch<Record<string, unknown>>("/api/v1/calc/scope3/leased-assets/screen", {
    method: "POST",
    body,
  });
}

export function calcScope3LeasedAssets(body: LeasedAssetPayload) {
  return apiFetch<Scope3VerifiedCalculation & { screening?: Record<string, unknown> }>(
    "/api/v1/calc/scope3/leased-assets",
    { method: "POST", body },
  );
}

export function saveScope3LeasedAssets(
  body: LeasedAssetPayload & {
    assessment_id: string;
    counterparty_id?: string | null;
    activity_id?: string | null;
    client_entry_id?: string | null;
  },
) {
  return apiFetch<Scope3VerifiedSaveResult>("/api/v1/calc/scope3/leased-assets/records", {
    method: "POST",
    body,
  });
}

export type SoldProductsCategory = "processing_sold_products" | "use_of_sold_products";

export type SoldProductsPayload = {
  category: SoldProductsCategory;
  method: string;
  period: string;
  product_classification: "intermediate" | "final" | string;
  product_name: string;
  product_id: string;
  country: string;
  quantity_sold: number;
  quantity_unit?: string;
  processing_activity?: string | null;
  use_phase_type?: "direct" | "indirect" | string | null;
  already_in_scope_1_or_2?: string;
  already_in_other_scope3?: string;
  grid_region?: string;
  energy_form?: string;
  fuel?: string | null;
  fuel_category?: string | null;
  energy_quantity?: number | null;
  energy_unit?: string | null;
  lifetime_years?: number | null;
  annual_energy_quantity?: number | null;
  refrigerant_gas?: string | null;
  leakage_kg_per_unit_lifetime?: number | null;
  documented_emissions_kg?: number | null;
  source_document?: string | null;
};

export function screenScope3SoldProducts(body: {
  category: SoldProductsCategory | string;
  product_classification: string;
  already_in_scope_1_or_2?: string;
  already_in_other_scope3?: string;
  processing_activity?: string | null;
  use_phase_type?: string | null;
}) {
  return apiFetch<Record<string, unknown>>("/api/v1/calc/scope3/sold-products/screen", {
    method: "POST",
    body,
  });
}

export function calcScope3SoldProducts(body: SoldProductsPayload) {
  return apiFetch<Scope3VerifiedCalculation & { screening?: Record<string, unknown> }>(
    "/api/v1/calc/scope3/sold-products",
    { method: "POST", body },
  );
}

export function saveScope3SoldProducts(
  body: SoldProductsPayload & {
    assessment_id: string;
    counterparty_id?: string | null;
    activity_id?: string | null;
    client_entry_id?: string | null;
  },
) {
  return apiFetch<Scope3VerifiedSaveResult>("/api/v1/calc/scope3/sold-products/records", {
    method: "POST",
    body,
  });
}
