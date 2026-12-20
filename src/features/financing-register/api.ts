import { apiFetch as request } from "@/api/client";
import type {
  Allocation,
  AuditEvent,
  Facility,
  FacilityLinks,
  FacilityPage,
  FacilitySnapshot,
  FinancingOption,
  HistoricalPcafDiscovery,
  HistoricalPcafLinkResult,
  Money,
} from "./types";

export function listFacilities(query: {
  counterparty_id?: string;
  instrument_type?: string;
  status?: string;
  reporting_year?: number;
  q?: string;
  limit: number;
  offset: number;
}): Promise<FacilityPage> {
  const search = new URLSearchParams();
  if (query.counterparty_id) search.set("counterparty_id", query.counterparty_id);
  if (query.instrument_type) search.set("instrument_type", query.instrument_type);
  if (query.status) search.set("status", query.status);
  if (query.reporting_year) search.set("reporting_year", String(query.reporting_year));
  if (query.q) search.set("q", query.q);
  search.set("limit", String(query.limit));
  search.set("offset", String(query.offset));
  return request(`/api/v1/financing-facilities?${search.toString()}`);
}

export async function listAllFacilities(query: {
  counterparty_id?: string;
  instrument_type?: string;
  status?: string;
  reporting_year?: number;
  q?: string;
}): Promise<Facility[]> {
  const limit = 100;
  let offset = 0;
  const items: Facility[] = [];
  while (true) {
    const page = await listFacilities({ ...query, limit, offset });
    items.push(...page.items);
    offset += page.items.length;
    if (page.items.length === 0 || offset >= page.total) break;
  }
  return items;
}

export function getFacility(id: string): Promise<Facility> {
  return request(`/api/v1/financing-facilities/${id}`);
}

export function createFacility(
  body: Record<string, unknown>,
  idempotencyKey: string,
): Promise<Facility> {
  return request("/api/v1/financing-facilities", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body,
  });
}

export function updateFacility(id: string, body: Record<string, unknown>): Promise<Facility> {
  return request(`/api/v1/financing-facilities/${id}`, {
    method: "PATCH",
    body,
  });
}

export function listSnapshots(facilityId: string): Promise<{ items: FacilitySnapshot[]; total: number }> {
  return request(`/api/v1/financing-facilities/${facilityId}/snapshots`);
}

export function createSnapshot(facilityId: string, body: Record<string, unknown>): Promise<FacilitySnapshot> {
  return request(`/api/v1/financing-facilities/${facilityId}/snapshots`, {
    method: "POST",
    body,
  });
}

export function correctSnapshot(
  facilityId: string,
  snapshotId: string,
  body: Record<string, unknown>,
): Promise<FacilitySnapshot> {
  return request(`/api/v1/financing-facilities/${facilityId}/snapshots/${snapshotId}/correct`, {
    method: "POST",
    body,
  });
}

export function listAllocations(
  facilityId: string,
  query: { snapshot_id?: string; amount_kind?: string } = {},
): Promise<{ items: Allocation[]; total: number }> {
  const search = new URLSearchParams();
  if (query.snapshot_id) search.set("snapshot_id", query.snapshot_id);
  if (query.amount_kind) search.set("amount_kind", query.amount_kind);
  const suffix = search.toString() ? `?${search.toString()}` : "";
  return request(`/api/v1/financing-facilities/${facilityId}/allocations${suffix}`);
}

export function replaceAllocations(
  facilityId: string,
  body: {
    snapshot_id: string;
    amount_kind: string;
    allocations: Array<{ label: string; share?: Money; amount?: Money }>;
  },
): Promise<{ items: Allocation[]; total: number; snapshot_id: string; amount_kind: string }> {
  return request(`/api/v1/financing-facilities/${facilityId}/allocations`, {
    method: "PUT",
    body,
  });
}

export function listLinks(facilityId: string): Promise<FacilityLinks> {
  return request(`/api/v1/financing-facilities/${facilityId}/links`);
}

export function listHistory(
  facilityId: string,
  query: { limit?: number; offset?: number } = {},
): Promise<{ items: AuditEvent[]; total: number; limit: number; offset: number }> {
  const search = new URLSearchParams();
  search.set("limit", String(query.limit ?? 50));
  search.set("offset", String(query.offset ?? 0));
  return request(`/api/v1/financing-facilities/${facilityId}/history?${search.toString()}`);
}

export function listFinancingOptions(counterpartyId?: string): Promise<{ items: FinancingOption[]; total: number }> {
  const search = new URLSearchParams();
  if (counterpartyId) search.set("counterparty_id", counterpartyId);
  const suffix = search.toString() ? `?${search.toString()}` : "";
  return request(`/api/v1/pgt-taxonomy/financing-options${suffix}`);
}

export function discoverHistoricalPcaf(counterpartyId?: string): Promise<HistoricalPcafDiscovery> {
  const search = new URLSearchParams();
  if (counterpartyId) search.set("counterparty_id", counterpartyId);
  const suffix = search.toString() ? `?${search.toString()}` : "";
  return request(`/api/v1/financing-facilities/historical-pcaf/discovery${suffix}`);
}

export function confirmHistoricalPcafLink(body: {
  financing_instance_id: string;
  counterparty_id: string;
  facility_reference: string;
  instrument_type: string;
  currency: string;
  confirm_historical_link: true;
  purpose?: string;
}): Promise<HistoricalPcafLinkResult> {
  const key = `hist-pcaf-link-${body.financing_instance_id}-${body.counterparty_id}`;
  return request("/api/v1/financing-facilities/historical-pcaf/link", {
    method: "POST",
    headers: { "Idempotency-Key": key.slice(0, 128) },
    body,
  });
}

export { formatCompactMoney, formatMoney, moneyOrNull } from "./decimal";
