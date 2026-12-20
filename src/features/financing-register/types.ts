export const FINANCING_REGISTER_PATH = "/financing-register";
export const FINANCING_REGISTER_MODULE_CODE = "financing_register";

export const INSTRUMENT_TYPES = [
  "term_loan",
  "revolving_credit",
  "working_capital",
  "project_finance",
  "mortgage",
  "vehicle_finance",
  "bond",
  "equity_investment",
  "other_debt",
  "other",
] as const;

export const INSTRUMENT_LABELS: Record<string, string> = {
  term_loan: "Term loan",
  revolving_credit: "Revolving credit",
  working_capital: "Working capital",
  project_finance: "Project finance",
  mortgage: "Mortgage",
  vehicle_finance: "Vehicle finance",
  bond: "Bond",
  equity_investment: "Equity investment",
  other_debt: "Other debt",
  other: "Other",
};

export const FACILITY_STATUSES = ["pipeline", "committed", "active", "closed", "cancelled"] as const;

export const FACILITY_STATUS_LABELS: Record<string, string> = {
  pipeline: "Pipeline",
  committed: "Committed",
  active: "Active",
  closed: "Closed",
  cancelled: "Cancelled",
};

export const AMOUNT_KINDS = ["committed", "disbursed", "outstanding", "taxonomy_assessment"] as const;

export const AMOUNT_KIND_LABELS: Record<string, string> = {
  committed: "Committed amount",
  disbursed: "Disbursed amount",
  outstanding: "Outstanding financing",
  taxonomy_assessment: "Taxonomy assessment amount",
};

export const AMOUNT_TOOLTIPS: Record<string, string> = {
  committed: "The total amount your financial institution agreed to provide under this financing facility.",
  disbursed: "The amount your financial institution has actually released to the borrower as of the selected date.",
  outstanding: "The amount of financing that remains unpaid as of the selected date.",
  taxonomy_assessment: "A separately recorded financing amount intended for taxonomy assessment where applicable. This is not automatically inferred from other financing balances.",
};

export type Money = string | null;

export type FacilitySnapshot = {
  id: string;
  facility_id: string;
  organization_id: string;
  reporting_year: number;
  period_start: string;
  period_end: string;
  as_of_date: string;
  currency: string;
  source: string;
  is_effective: boolean;
  supersedes_snapshot_id: string | null;
  superseded_by_id: string | null;
  correction_reason: string | null;
  corrected_by: string | null;
  recorded_at: string;
  committed_amount: Money;
  disbursed_amount: Money;
  outstanding_amount: Money;
  taxonomy_assessment_amount: Money;
  warnings: string[];
};

export type Facility = {
  id: string;
  organization_id: string;
  counterparty_id: string;
  instance_key: string;
  facility_reference: string;
  instrument_type: string;
  instrument_label: string;
  instrument_other_description: string | null;
  purpose: string | null;
  currency: string;
  origination_date: string | null;
  maturity_date: string | null;
  status: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  latest_effective_snapshot?: FacilitySnapshot | null;
};

export type FacilityPage = {
  items: Facility[];
  total: number;
  limit: number;
  offset: number;
};

export type Allocation = {
  id: string;
  facility_id: string;
  snapshot_id: string;
  label: string;
  share: Money;
  amount: Money;
  amount_kind: string;
  created_at: string;
};

export type AuditEvent = {
  id: string;
  action: string;
  actor_id: string | null;
  facility_id: string | null;
  snapshot_id: string | null;
  allocation_id: string | null;
  detail: Record<string, unknown>;
  created_at: string;
};

export type FacilityLinks = {
  pcaf: Array<{
    id: string;
    assessment_type?: string;
    formula_id: string | null;
    status: string | null;
    reporting_year: string | number | null;
    period_start?: string | null;
    period_end?: string | null;
    financing_position_date?: string | null;
    financing_position_status?: string | null;
    financed_emissions?: string | number | null;
    financing_snapshot_id?: string | null;
  }>;
  pgt: Array<{
    id: string;
    assessment_type?: string;
    status: string;
    reporting_year: number;
    methodology_version: string;
    period_start?: string | null;
    period_end?: string | null;
    financing_position_date?: string | null;
    financing_position_status?: string | null;
    taxonomy_outcome?: string | null;
    financing_snapshot_id?: string | null;
    confirmed_facility_binding?: boolean;
  }>;
};

export type FinancingOption = {
  financing_instance_id: string;
  source: "facility" | "pcaf";
  facility_id: string | null;
  facility_reference: string | null;
  counterparty_id: string;
  instrument_type: string | null;
  instrument_label: string | null;
  instrument_other_description: string | null;
  currency: string | null;
  label?: string | null;
};

export type HistoricalPcafCandidate = {
  financing_instance_id: string;
  status: string;
  linkable?: boolean;
  counterparty_id?: string | null;
  facility_id?: string | null;
  facility_reference?: string | null;
  pcaf_calculation_count?: number;
  reporting_years?: string[];
  suggested_facility_reference?: string;
  facility_positions?: Array<Record<string, unknown>>;
  reason?: string;
  note?: string;
  pcaf_calculation_id?: string;
};

export type HistoricalPcafDiscovery = {
  organization_id: string;
  counterparty_id: string | null;
  summary: {
    already_linked: number;
    unlinked_linkable: number;
    duplicate_or_ambiguous: number;
    counterparty_conflicts: number;
    missing_identifiers: number;
  };
  already_linked: HistoricalPcafCandidate[];
  unlinked_linkable: HistoricalPcafCandidate[];
  duplicate_or_ambiguous: HistoricalPcafCandidate[];
  counterparty_conflicts: HistoricalPcafCandidate[];
  missing_identifiers: HistoricalPcafCandidate[];
  rules: Record<string, boolean>;
};

export type HistoricalPcafLinkResult = {
  facility: Facility;
  replayed: boolean;
  historical_pcaf_link: true;
  financing_instance_id: string;
  amounts_inferred: false;
  pcaf_rows_preserved: true;
  label: string;
};
