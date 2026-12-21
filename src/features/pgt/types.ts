export const PGT_MODULE_CODE = "pgt_taxonomy";
export const PGT_PATH = "/pgt-taxonomy";

export const OBJECTIVES = [
  "climate_change_mitigation",
  "climate_change_adaptation",
  "sustainable_use_and_protection_of_water_resources",
  "protection_of_healthy_ecosystems_and_biodiversity",
  "pollution_prevention_and_control",
  "promotion_of_circular_economy",
  "sustainable_land_management",
] as const;

export const RESPONSE_STATES = [
  "compliant",
  "non_compliant",
  "not_applicable_with_justification",
  "insufficient_information",
  "pending_evidence",
  "requires_expert_review",
] as const;

export const RESTRICTED_STATES = [
  "requires_expert_review",
  "insufficient_information",
  "pending_evidence",
] as const;

export const ANSWER_TYPES = ["numeric", "boolean", "text", "selection", "document"] as const;

export const AMOUNT_BASES = [
  "outstanding_financing",
  "committed_financing",
  "facilitated_amount",
  "other",
] as const;

export type ObjectiveCode = (typeof OBJECTIVES)[number];
export type ResponseState = (typeof RESPONSE_STATES)[number];
export type AnswerType = (typeof ANSWER_TYPES)[number];
export type AmountBasis = (typeof AMOUNT_BASES)[number];
export type PositionAmountBasis = Extract<AmountBasis, "outstanding_financing" | "committed_financing">;

export type FinancingPositionQuery = {
  counterparty_id: string;
  financing_instance_id: string;
  reporting_year: number;
  period_start: string;
  period_end: string;
  currency: string;
  amount_basis: PositionAmountBasis;
};

export type FinancingPosition = Pick<FinancingPositionQuery, "reporting_year" | "period_start" | "period_end" | "currency"> & {
  id: string;
  as_of_date: string;
  outstanding_amount: string | null;
  committed_amount: string | null;
  disbursed_amount?: string | null;
};

export type FinancingContext = {
  snapshot_id: string | null;
  facility_id: string | null;
  as_of_date: string | null;
  amount_basis: string;
  amount: string | null;
  currency: string;
  status: "unbound" | "unsupported_basis" | "missing_amount" | "superseded" | "verified";
  is_complete: boolean;
};

export type ProgressCounts = {
  answered: number;
  unanswered: number;
  pending_evidence: number;
  in_review: number;
  blocked_requirements: number;
  expert_review_requirements: number;
};

export type ActivityProgress = ProgressCounts & {
  assessment_activity_id: string;
  activity_code: string | null;
  entry_route: string;
};

export type AssessmentProgress = {
  assessment_id: string;
  methodology_version: string;
  activities: ActivityProgress[];
  mss: ProgressCounts;
};

export type AssessmentActivity = {
  id: string;
  activity_code: string | null;
  entry_route: string;
  line_role: string;
  allocation_share: string | null;
  allocation_amount: string | null;
  objectives: string[];
};

export type AssessmentDetail = {
  id: string;
  counterparty_id: string;
  financing_instance_id: string;
  reporting_year: number;
  period_start: string;
  period_end: string;
  methodology_version: string;
  currency: string;
  amount_basis: string;
  status: string;
  lock_version: number;
  activities: AssessmentActivity[];
  financing_context?: FinancingContext;
};

export type RegisterItem = {
  id: string;
  counterparty_id: string;
  financing_instance_id: string;
  reporting_year: number;
  period_start: string;
  period_end: string;
  currency: string;
  amount_basis: string;
  status: string;
  lock_version: number;
  methodology_version: string;
  activity_codes: string[];
  sectors: string[];
};

export type RegisterPage = {
  items: RegisterItem[];
  limit: number;
  offset: number;
  total: number;
};

export type CatalogueActivity = {
  id: string;
  code: string;
  title: string;
  sector: string;
  pathway: string;
  pages: number[];
  description?: string | null;
  description_status?: string | null;
  sdg_goals?: number[] | null;
  sdg_status?: string | null;
  sdg_source_id?: string | null;
};

export type CataloguePractice = {
  id: string;
  parent_activity_id: string;
  code: string;
  classification: string;
  condition_logic: string;
  text: string;
  pages: number[];
};

export type CatalogueReference = {
  official_source_document: string;
  official_source_id: string;
  methodology_version: string;
  evaluation_package_version: string;
  candidate_version: string;
  classification_enabled: boolean;
  classification_local_pilot_enabled: boolean;
  indicative_classification_enabled?: boolean;
  official: boolean;
  reportable: boolean;
  assessment_coverage_count: number;
  assessment_coverage_codes: string[];
  classifiable_local_pilot: string[];
  retained_incomplete: string[];
  restricted_pathways: Record<string, string[]>;
  discrepancy_ids: string[];
  pathway_counts: {
    listed: number;
    climate_change_mitigation: number;
    climate_change_adaptation: number;
    land_use_multiple_objectives: number;
    tourism: number;
  };
  package_counts: Record<string, number>;
};

export type CatalogueActivityCoverage = {
  listed_in_official_catalogue: boolean;
  supported_by_assessment_engine: boolean;
  restricted_pathways: string[];
  incomplete_methodology: boolean;
  supported_for_local_pilot_classification: boolean;
  not_yet_supported_for_classification: boolean;
};

export type CatalogueActivityReference = {
  methodology_version: string;
  evaluation_package_version: string;
  classification_enabled: boolean;
  alignment: null;
  activity: CatalogueActivity;
  coverage: CatalogueActivityCoverage;
  technical_screening: {
    green: RequirementNode[];
    amber: RequirementNode[];
    exclusion: RequirementNode[];
    other: RequirementNode[];
  };
  environmental_safeguards: {
    activity_specific_dnsh: RequirementNode[];
    generic_dnsh: RequirementNode[];
  };
  practices: CataloguePractice[];
};

export type CatalogueSummary = {
  module_code: string;
  methodology_version: string;
  classification_enabled: boolean;
  /** Local-pilot only; never reportable. True when backend PGT_CLASSIFICATION_ENABLED=1. */
  classification_local_pilot_enabled?: boolean;
  indicative_classification_enabled?: boolean;
  counts: Record<string, number>;
  activities: CatalogueActivity[];
  practices: CataloguePractice[];
  reference?: CatalogueReference;
};

export type ClassificationProposalStatus =
  | "draft_proposal"
  | "submitted_for_review"
  | "approved_local_pilot"
  | "returned_for_revision"
  | "superseded_stale";

export type ClassificationProposedOutcome =
  | "green_aligned"
  | "amber_aligned"
  | "not_aligned"
  | "not_eligible"
  | "undetermined"
  | "methodology_blocked"
  | "unsupported_activity";

export type ClassificationApprovalRecord = {
  id: string;
  decision: "approved_local_pilot" | "returned_for_revision";
  prepared_by: string;
  approved_by: string;
  decision_rationale: string;
  evidence_references: Array<Record<string, unknown>>;
  created_at: string | null;
  reportable: false;
  official: false;
};

export type ClassificationProposal = {
  id: string;
  assessment_id: string;
  assessment_activity_id: string;
  activity_code: string;
  revision_id: string;
  methodology_version: string;
  package_version: string;
  engine_version: string;
  candidate_version: string;
  proposed_outcome: ClassificationProposedOutcome | string;
  status: ClassificationProposalStatus | string;
  snapshot: Record<string, unknown>;
  evidence_refs: Array<Record<string, unknown>>;
  prepared_by: string | null;
  submitted_by: string | null;
  submitted_at: string | null;
  lock_token: string;
  content_hash: string;
  created_at: string | null;
  reportable: false;
  official: false;
  local_pilot: true;
  not_reportable: true;
  label: string;
  approval?: ClassificationApprovalRecord | null;
  indicative?: boolean;
  evidence_verification?: "pending" | string;
};

export type IndicativeClassificationHistory = {
  assessment_id: string;
  indicative: true;
  reportable: false;
  official: false;
  items: ClassificationProposal[];
};

export type ClassificationHistory = {
  assessment_id: string;
  local_pilot: true;
  reportable: false;
  official: false;
  items: ClassificationProposal[];
};

export type PortfolioOverview = {
  demo_data_available?: boolean;
  local_pilot: boolean;
  reportable: boolean;
  official: boolean;
  label: string;
  methodology_ref: string;
  integrity_ref?: string;
  filters: {
    reporting_year: number;
    currency: string;
    amount_basis: string;
    period_start: string | null;
    period_end: string | null;
    exclude_synthetic_walkthrough?: boolean;
    exclude_extreme_amounts?: boolean;
    classification_view?: "indicative" | "verified";
  };
  classification_derived_on_outstanding_only: boolean;
  classification_buckets_available: boolean;
  fx_conversion_supported: boolean;
  feature_flags?: {
    pgt_indicative_classification_enabled?: boolean;
    [key: string]: boolean | undefined;
  };
  financing: {
    total: string | null;
    assessed: string | null;
    unassessed: string | null;
    coverage_ratio: string | null;
    facility_count: number;
    known_amount_facilities: number;
    zero_amount_facilities: number;
    missing_amount_facilities: number;
    excluded_extreme_facility_count?: number;
  };
  reconciliation?: {
    amount_basis: string;
    currency: string;
    total: string | null;
    exclusive_facility_roles: Record<string, string | null>;
    exclusive_sum: string | null;
    balanced: boolean;
    note: string;
    overlapping_metrics?: Record<string, string>;
    unbound_assessed?: string | null;
    classification_attribution_sum?: string | null;
    allocation_conflicts?: Array<Record<string, unknown>>;
  };
  assessments: {
    count: number;
    by_status: Record<string, number>;
  };
  classification_local_pilot: {
    label: string;
    view?: "indicative" | "verified";
    assessment_count?: number;
    indicative_green?: string | null;
    indicative_amber?: string | null;
    indicative_not_aligned?: string | null;
    indicative_undetermined?: string | null;
    indicative_unsupported?: string | null;
    indicative_methodology_blocked?: string | null;
    approved_green: string | null;
    approved_amber: string | null;
    not_aligned: string | null;
    undetermined: string | null;
    unsupported: string | null;
    methodology_blocked: string | null;
    pending_review: string | null;
    unclassified?: string | null;
    stale_current?: string | null;
    package_reassessment_required?: string | null;
    evidence_blocked?: string | null;
    allocation_conflict?: string | null;
    unallocated: string | null;
    eligible: string | null;
    note: string | null;
  };
  sector_breakdown: Array<{ sector: string; amount: string | null }>;
  activity_breakdown: Array<{ activity_code: string; amount: string | null }>;
  outstanding: Array<{
    assessment_id: string;
    activity_id: string | null;
    activity_code: string | null;
    proposal_id: string | null;
    status: string;
    proposed_outcome: string | null;
    reason: string;
  }>;
  facilities: Array<Record<string, unknown>>;
  assessment_drilldown: Array<{
    assessment_id: string;
    status: string;
    financing_instance_id: string;
    facility_id: string | null;
    counterparty_id: string;
    period_start: string;
    period_end: string;
    financing_bound: boolean;
    facility_amount: string | null;
    allocation_conflict?: boolean;
    synthetic_local_walkthrough: boolean;
    demo_pilot_fixture?: boolean;
    activities: Array<{
      activity_id: string;
      activity_code: string;
      line_role: string;
      allocation_share: string | null;
      allocation_amount: string | null;
      objectives: string[];
      contribution: string | null;
      contribution_status: string;
      classification_bucket: string;
      proposal_status: string | null;
      proposed_outcome: string | null;
      in_allowlist: boolean;
      priority_classifiable: boolean;
      evidence_blocked?: boolean;
    }>;
  }>;
  synthetic_assessment_ids: string[];
  demo_pilot_assessment_ids?: string[];
  data_quality: {
    stale_approvals_excluded: boolean;
    stale_not_resurrected_from_older_proposals?: boolean;
    pcaf_never_substituted: boolean;
    committed_never_substituted_for_outstanding: boolean;
    objectives_do_not_multiply_financing: boolean;
    zero_distinct_from_missing: boolean;
    allocation_conflicts_not_silently_capped?: boolean;
    evidence_expiry_blocks_positive_totals?: boolean;
    amounts_as_decimal_strings?: boolean;
  };
  feature_flags: {
    pgt_classification_enabled: boolean;
    financing_register_enabled: boolean;
  };
};

export type ActivityEligibility = {
  assessment_id: string;
  assessment_activity_id: string;
  activity_description: string;
  technology_project_type: string;
  financed_purpose: string;
  applicable_scope: string;
  activity_description_confirmed: boolean;
  technology_matches_card: boolean;
  financed_purpose_in_scope: boolean;
  applicable_scope_confirmed: boolean;
  evidence_document_ids: string[];
  reviewer_confirmed: boolean;
  reviewer_note: string | null;
  updated_at: string | null;
};

export type ActivityMeasurement = {
  assessment_id: string;
  assessment_activity_id: string;
  requirement_id: string;
  measured_value: string | null;
  unit: string | null;
  metric: string | null;
  measurement_boundary: string | null;
  reporting_period_start: string | null;
  reporting_period_end: string | null;
  reporting_period_matched: boolean;
  context_confirmed: boolean;
  uses_pcaf_attributed_emissions: boolean;
  evidence_document_ids: string[];
  reviewer_confirmed: boolean;
  reviewer_note: string | null;
  updated_at: string | null;
};

export type RequirementNode = {
  id: string;
  layer: string;
  text: string | null;
  role: string | null;
  obligation: string | null;
  logic: string | null;
  applies_when: string | null;
  pages: number[];
  discrepancy_ids: string[];
  verification_basis: string | null;
  resolution_status: string | null;
  counts_as_question: boolean;
  blocked: boolean;
  expert_review: boolean;
  referenced_activity_codes: string[];
  includes_referenced_specific_dnsh: boolean;
  pillar?: string | null;
  children: RequirementNode[];
};

export type RequirementTree = {
  assessment_activity_id: string;
  entry_route: string;
  activity_code: string | null;
  methodology_version: string;
  requirements: RequirementNode[];
};

export type SavedResponse = {
  id: string;
  assessment_activity_id?: string;
  mss_file_id?: string;
  requirement_id: string;
  answer_type: string;
  state: string;
  numeric_value?: string | null;
  unit?: string | null;
  boolean_value?: boolean | null;
  text_value?: string | null;
  selection_value?: string | null;
  document_ref?: string | null;
};

export type EvidenceRecord = {
  id: string;
  counterparty_id: string;
  assessment_activity_id: string | null;
  mss_file_id: string | null;
  requirement_id: string;
  storage_ref: string;
  valid_from: string;
  valid_until: string | null;
  current: boolean;
  document_state: string;
  uploaded: boolean;
  verified: boolean;
};

export type RevisionApproval = {
  id: string;
  decision: string;
  prepared_by: string;
  approved_by: string;
};

export type RevisionRecord = {
  id: string;
  revision_no: number;
  created_by: string | null;
  created_at: string | null;
  snapshot: Record<string, unknown>;
  approval: RevisionApproval | null;
};

export type FinancingSelection = {
  counterparty_id?: string | null;
  formula_id?: string | null;
  inputs?: unknown;
  exposure_id?: string | null;
};
