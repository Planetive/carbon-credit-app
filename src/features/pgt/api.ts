import { BACKEND_URL, getAccessToken } from "@/api/config";
import type { DocumentDecision, DocumentLink, DocumentLinkResult, DocumentTarget, DocumentUpload, PgtDocument } from "./documents";
import type {
  AssessmentDetail,
  AssessmentProgress,
  CatalogueActivityReference,
  CatalogueSummary,
  ActivityEligibility,
  ActivityMeasurement,
  ClassificationHistory,
  ClassificationProposal,
  EvidenceRecord,
  FinancingPosition,
  FinancingPositionQuery,
  PortfolioOverview,
  RegisterPage,
  RequirementNode,
  RequirementTree,
  RevisionRecord,
  SavedResponse,
} from "./types";

export class PgtRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "PgtRequestError";
    this.status = status;
  }
}

export function isStaleDraft(error: unknown): boolean {
  return error instanceof PgtRequestError && error.status === 409;
}

function detailFrom(body: string, status: number): string {
  try {
    const parsed = JSON.parse(body) as { detail?: unknown };
    if (typeof parsed.detail === "string") return parsed.detail;
    if (Array.isArray(parsed.detail)) {
      const messages = parsed.detail.flatMap((item) => {
        if (item && typeof item === "object" && "msg" in item && typeof (item as { msg: unknown }).msg === "string") {
          return [(item as { msg: string }).msg];
        }
        return [];
      });
      if (messages.length) return messages.join(" ");
    }
  } catch {
    // The body was plain text.
  }
  return body && !body.trimStart().startsWith("<") ? body : `Request failed (${status})`;
}

async function authenticatedResponse(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${BACKEND_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    throw new PgtRequestError(response.status, detailFrom(await response.text(), response.status));
  }
  return response;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authenticatedResponse(path, init);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function getCatalogue(): Promise<CatalogueSummary> {
  return request("/api/v1/pgt-taxonomy/catalogue");
}

export function getCatalogueActivity(activityCode: string): Promise<CatalogueActivityReference> {
  return request(`/api/v1/pgt-taxonomy/catalogue/activities/${encodeURIComponent(activityCode)}`);
}

export function getPortfolioOverview(params: {
  reporting_year: number;
  currency: string;
  amount_basis: string;
  period_start?: string;
  period_end?: string;
  exclude_synthetic_walkthrough?: boolean;
  exclude_extreme_amounts?: boolean;
  classification_view?: "indicative" | "verified";
}): Promise<PortfolioOverview> {
  const search = new URLSearchParams({
    reporting_year: String(params.reporting_year),
    currency: params.currency,
    amount_basis: params.amount_basis,
    classification_view: params.classification_view || "verified",
  });
  if (params.period_start) search.set("period_start", params.period_start);
  if (params.period_end) search.set("period_end", params.period_end);
  if (params.exclude_synthetic_walkthrough != null) {
    search.set("exclude_synthetic_walkthrough", String(params.exclude_synthetic_walkthrough));
  }
  if (params.exclude_extreme_amounts != null) {
    search.set("exclude_extreme_amounts", String(params.exclude_extreme_amounts));
  }
  return request(`/api/v1/pgt-taxonomy/portfolio/overview?${search.toString()}`);
}

async function downloadExport(path: string, fallbackName: string): Promise<void> {
  const response = await authenticatedResponse(path);
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") || "";
  const match = /filename="?([^"]+)"?/i.exec(disposition);
  const filename = match?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function exportPortfolioReport(params: {
  reporting_year: number;
  currency: string;
  amount_basis: string;
  format: "pdf" | "xlsx";
  exclude_synthetic_walkthrough?: boolean;
  exclude_extreme_amounts?: boolean;
}): Promise<void> {
  const search = new URLSearchParams({
    reporting_year: String(params.reporting_year),
    currency: params.currency,
    amount_basis: params.amount_basis,
    format: params.format,
  });
  if (params.exclude_synthetic_walkthrough != null) {
    search.set("exclude_synthetic_walkthrough", String(params.exclude_synthetic_walkthrough));
  }
  if (params.exclude_extreme_amounts != null) {
    search.set("exclude_extreme_amounts", String(params.exclude_extreme_amounts));
  }
  return downloadExport(
    `/api/v1/pgt-taxonomy/portfolio/report/export?${search.toString()}`,
    `pgt-portfolio.${params.format === "xlsx" ? "xlsx" : "pdf"}`,
  );
}

export function exportAssessmentReport(assessmentId: string, format: "pdf" | "xlsx"): Promise<void> {
  return downloadExport(
    `/api/v1/pgt-taxonomy/assessments/${assessmentId}/report/export?format=${format}`,
    `pgt-assessment.${format === "xlsx" ? "xlsx" : "pdf"}`,
  );
}

export function getMssRequirements(): Promise<{ methodology_version: string; classification_enabled: boolean; count: number; requirements: RequirementNode[] }> {
  return request("/api/v1/pgt-taxonomy/mss-requirements");
}

export function listAssessments(query: {
  counterparty_id?: string;
  sector?: string;
  reporting_year?: number;
  period_start?: string;
  period_end?: string;
  status?: string;
  limit: number;
  offset: number;
}): Promise<RegisterPage> {
  const search = new URLSearchParams();
  if (query.counterparty_id) search.set("counterparty_id", query.counterparty_id);
  if (query.sector) search.set("sector", query.sector);
  if (query.reporting_year) search.set("reporting_year", String(query.reporting_year));
  if (query.period_start) search.set("period_start", query.period_start);
  if (query.period_end) search.set("period_end", query.period_end);
  if (query.status) search.set("status", query.status);
  search.set("limit", String(query.limit));
  search.set("offset", String(query.offset));
  return request(`/api/v1/pgt-taxonomy/assessments?${search.toString()}`);
}

export function createAssessment(
  body: {
    counterparty_id: string;
    financing_instance_id: string;
    reporting_year: number;
    period_start: string;
    period_end: string;
    methodology_version: string;
    currency: string;
    amount_basis: string;
    financing_snapshot_id?: string;
  },
  idempotencyKey: string,
): Promise<AssessmentDetail> {
  return request("/api/v1/pgt-taxonomy/assessments", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(body),
  });
}

export function getAssessment(id: string): Promise<AssessmentDetail> {
  return request(`/api/v1/pgt-taxonomy/assessments/${id}`);
}

export function listFinancingPositions(
  query: FinancingPositionQuery,
  signal?: AbortSignal,
): Promise<{ items: FinancingPosition[]; total: number }> {
  const search = new URLSearchParams({ ...query, reporting_year: String(query.reporting_year) });
  return request(`/api/v1/pgt-taxonomy/financing-positions?${search.toString()}`, { signal });
}

export function updateFinancingPosition(
  assessmentId: string,
  body: { expected_lock_version: number; financing_snapshot_id: string | null },
): Promise<AssessmentDetail> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/financing-position`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function getProgress(id: string): Promise<AssessmentProgress> {
  return request(`/api/v1/pgt-taxonomy/assessments/${id}/progress`);
}

export function listRevisions(id: string): Promise<RevisionRecord[]> {
  return request(`/api/v1/pgt-taxonomy/assessments/${id}/revisions`);
}

export function addActivities(
  assessmentId: string,
  body: {
    expected_lock_version: number;
    activities: {
      activity_code?: string | null;
      entry_route: string;
      line_role: string;
      allocation_share?: string | null;
      allocation_amount?: string | null;
      objectives: string[];
    }[];
  },
): Promise<AssessmentDetail> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/activities`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getRequirements(assessmentId: string, activityId: string): Promise<RequirementTree> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/activities/${activityId}/requirements`);
}

export function listResponses(assessmentId: string, activityId: string): Promise<SavedResponse[]> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/activities/${activityId}/responses`);
}

export function saveResponse(
  assessmentId: string,
  activityId: string,
  body: {
    expected_lock_version: number;
    requirement_id: string;
    answer_type: string;
    state: string;
    numeric_value?: string | null;
    unit?: string | null;
    boolean_value?: boolean | null;
    text_value?: string | null;
    selection_value?: string | null;
    document_ref?: string | null;
  },
): Promise<SavedResponse> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/activities/${activityId}/responses`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function ensureMssFile(counterpartyId: string, methodologyVersion: string): Promise<{ id: string; counterparty_id: string; methodology_version: string }> {
  return request("/api/v1/pgt-taxonomy/mss-files", {
    method: "POST",
    body: JSON.stringify({ counterparty_id: counterpartyId, methodology_version: methodologyVersion }),
  });
}

export function listMssResponses(mssFileId: string): Promise<SavedResponse[]> {
  return request(`/api/v1/pgt-taxonomy/mss-files/${mssFileId}/responses`);
}

export function saveMssResponse(
  mssFileId: string,
  body: {
    requirement_id: string;
    answer_type: string;
    state: string;
    numeric_value?: string | null;
    unit?: string | null;
    boolean_value?: boolean | null;
    text_value?: string | null;
    selection_value?: string | null;
    document_ref?: string | null;
  },
): Promise<SavedResponse> {
  return request(`/api/v1/pgt-taxonomy/mss-files/${mssFileId}/responses`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function listEvidence(query: { assessment_activity_id?: string; mss_file_id?: string }): Promise<EvidenceRecord[]> {
  const search = new URLSearchParams();
  if (query.assessment_activity_id) search.set("assessment_activity_id", query.assessment_activity_id);
  if (query.mss_file_id) search.set("mss_file_id", query.mss_file_id);
  return request(`/api/v1/pgt-taxonomy/evidence?${search.toString()}`);
}

export function recordEvidence(body: {
  counterparty_id: string;
  requirement_id: string;
  storage_ref: string;
  valid_from: string;
  valid_until?: string | null;
  assessment_activity_id?: string | null;
  mss_file_id?: string | null;
  expected_lock_version?: number | null;
}): Promise<EvidenceRecord> {
  return request("/api/v1/pgt-taxonomy/evidence", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function recordApproval(
  assessmentId: string,
  revisionId: string,
  body: { expected_lock_version: number; decision: "recorded" | "returned" },
): Promise<RevisionRecord["approval"]> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/revisions/${revisionId}/approvals`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getActivityEligibility(
  assessmentId: string,
  activityId: string,
): Promise<ActivityEligibility> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/activities/${activityId}/eligibility`);
}

export function saveActivityEligibility(
  assessmentId: string,
  activityId: string,
  body: {
    expected_lock_version: number;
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
    reviewer_note?: string | null;
  },
): Promise<ActivityEligibility> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/activities/${activityId}/eligibility`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function getActivityMeasurement(
  assessmentId: string,
  activityId: string,
  requirementId: string,
): Promise<ActivityMeasurement> {
  const search = new URLSearchParams({ requirement_id: requirementId });
  return request(
    `/api/v1/pgt-taxonomy/assessments/${assessmentId}/activities/${activityId}/measurement?${search}`,
  );
}

export function saveActivityMeasurement(
  assessmentId: string,
  activityId: string,
  body: {
    expected_lock_version: number;
    requirement_id: string;
    measured_value?: string | null;
    unit?: string | null;
    metric?: string | null;
    measurement_boundary?: string | null;
    reporting_period_start?: string | null;
    reporting_period_end?: string | null;
    reporting_period_matched: boolean;
    context_confirmed: boolean;
    uses_pcaf_attributed_emissions?: boolean;
    evidence_document_ids: string[];
    reviewer_confirmed: boolean;
    reviewer_note?: string | null;
  },
): Promise<ActivityMeasurement> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/activities/${activityId}/measurement`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function evaluateClassification(
  assessmentId: string,
  revisionId: string,
  activityId: string,
  body: { expected_lock_version?: number } = {},
): Promise<ClassificationProposal> {
  return request(
    `/api/v1/pgt-taxonomy/assessments/${assessmentId}/revisions/${revisionId}/activities/${activityId}/classification/evaluate`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export function evaluateIndicativeClassification(
  assessmentId: string,
  revisionId: string,
  activityId: string,
  body: { expected_lock_version?: number } = {},
): Promise<ClassificationProposal> {
  return request(
    `/api/v1/pgt-taxonomy/assessments/${assessmentId}/revisions/${revisionId}/activities/${activityId}/classification/indicative`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export function getIndicativeClassificationHistory(
  assessmentId: string,
  activityId?: string,
): Promise<import("./types").IndicativeClassificationHistory> {
  const search = new URLSearchParams();
  if (activityId) search.set("activity_id", activityId);
  const query = search.toString();
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/classification/indicative${query ? `?${query}` : ""}`);
}

export function getClassificationProposal(
  assessmentId: string,
  proposalId: string,
): Promise<ClassificationProposal> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/classification/proposals/${proposalId}`);
}

export function getClassificationHistory(
  assessmentId: string,
  activityId?: string,
): Promise<ClassificationHistory> {
  const search = new URLSearchParams();
  if (activityId) search.set("activity_id", activityId);
  const query = search.toString();
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/classification/history${query ? `?${query}` : ""}`);
}

export function submitClassificationProposal(
  assessmentId: string,
  proposalId: string,
  body: { expected_lock_version?: number } = {},
): Promise<ClassificationProposal> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/classification/proposals/${proposalId}/submit`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function decideClassificationProposal(
  assessmentId: string,
  proposalId: string,
  body: {
    decision: "approved_local_pilot" | "returned_for_revision";
    decision_rationale: string;
    expected_lock_version: number;
    evidence_references: Array<Record<string, unknown>>;
  },
): Promise<ClassificationProposal> {
  return request(`/api/v1/pgt-taxonomy/assessments/${assessmentId}/classification/proposals/${proposalId}/decide`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const documentsPath = "/api/v1/pgt-taxonomy/documents";
const documentPath = (id: string) => `${documentsPath}/${encodeURIComponent(id)}`;
const linksPath = (id: string) => `/api/v1/pgt-taxonomy/assessments/${encodeURIComponent(id)}/document-links`;

export function listDocuments(counterpartyId: string, signal?: AbortSignal): Promise<PgtDocument[]> {
  return request(`${documentsPath}?${new URLSearchParams({ counterparty_id: counterpartyId })}`, { signal });
}

export function uploadDocument(
  input: DocumentUpload,
  onProgress: (progress: number | null) => void,
  signal?: AbortSignal,
): Promise<{ document: PgtDocument; reused: boolean }> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Upload cancelled.", "AbortError"));
      return;
    }
    const form = new FormData();
    form.set("file", input.file);
    for (const field of ["counterparty_id", "category", "issue_date", "expiry_date", "period_start", "period_end", "supersedes_id"] as const) {
      const value = input[field];
      if (value) form.set(field, value);
    }
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    xhr.open("POST", `${BACKEND_URL}${documentsPath}`);
    const token = getAccessToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => onProgress(event.lengthComputable ? Math.round(event.loaded * 100 / event.total) : null);
    xhr.onload = () => {
      if (xhr.status !== 200 && xhr.status !== 201) {
        reject(new PgtRequestError(xhr.status, detailFrom(xhr.responseText, xhr.status)));
        return;
      }
      try {
        resolve({ document: JSON.parse(xhr.responseText) as PgtDocument, reused: xhr.status === 200 });
      } catch {
        reject(new Error("The server did not return an uploaded document."));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled.", "AbortError"));
    xhr.onloadend = () => signal?.removeEventListener("abort", abort);
    signal?.addEventListener("abort", abort, { once: true });
    xhr.send(form);
  });
}

export async function downloadDocument(id: string): Promise<Blob> {
  const response = await authenticatedResponse(`${documentPath(id)}/download`, {
    cache: "no-store",
    redirect: "error",
  });
  return response.blob();
}

export async function reviewDocument(id: string, decision: DocumentDecision, note?: string): Promise<void> {
  await authenticatedResponse(`${documentPath(id)}/review`, {
    method: "POST",
    body: JSON.stringify({ decision, note }),
  });
}

export async function retryDocumentScan(id: string): Promise<void> {
  await authenticatedResponse(`${documentPath(id)}/scan`, { method: "POST" });
}

export function listDocumentLinks(assessmentId: string, signal?: AbortSignal): Promise<DocumentLink[]> {
  return request(linksPath(assessmentId), { signal });
}

export function linkDocument(assessmentId: string, body: DocumentTarget & {
  document_id: string;
  expected_lock_version: number;
}): Promise<DocumentLinkResult> {
  return request(linksPath(assessmentId), { method: "POST", body: JSON.stringify(body) });
}

export function unlinkDocument(assessmentId: string, linkId: string, lockVersion: number): Promise<DocumentLinkResult> {
  const query = new URLSearchParams({ expected_lock_version: String(lockVersion) });
  return request(`${linksPath(assessmentId)}/${encodeURIComponent(linkId)}?${query}`, { method: "DELETE" });
}
