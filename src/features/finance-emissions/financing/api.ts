import { apiFetch } from "@/api/client";
import type { PcafFacilityOption, PcafFinancingPosition } from "./pcafFinancingBinding";

export function listPcafFinancingFacilities(counterpartyId: string) {
  const search = new URLSearchParams({ counterparty_id: counterpartyId });
  return apiFetch<{ items: PcafFacilityOption[]; total: number }>(
    `/api/v1/financed-emissions/financing-facilities?${search.toString()}`,
  );
}

export function listPcafFinancingPositions(query: {
  counterparty_id: string;
  financing_instance_id: string;
  reporting_year: number;
  period_start: string;
  period_end: string;
  currency: string;
}) {
  const search = new URLSearchParams({
    counterparty_id: query.counterparty_id,
    financing_instance_id: query.financing_instance_id,
    reporting_year: String(query.reporting_year),
    period_start: query.period_start,
    period_end: query.period_end,
    currency: query.currency,
  });
  return apiFetch<{ items: PcafFinancingPosition[]; total: number }>(
    `/api/v1/financed-emissions/financing-positions?${search.toString()}`,
  );
}
