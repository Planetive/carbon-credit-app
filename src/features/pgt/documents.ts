import type { AssessmentDetail } from "./types";

export type PgtDocument = {
  id: string;
  counterparty_id: string;
  original_filename: string;
  media_type: string;
  size_bytes: number;
  sha256: string;
  category: string;
  issue_date: string | null;
  expiry_date: string | null;
  period_start: string | null;
  period_end: string | null;
  uploaded_by: string;
  uploaded_at: string;
  scan_status: "unscanned" | "clean" | "rejected";
  review_status: "pending" | "reviewed" | "rejected" | "superseded" | "expired";
  validity: "not_confirmed" | "expired" | "within_dates";
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  version: number;
  supersedes_id: string | null;
  can_download: boolean;
};

export type DocumentTarget = ({ assessment_activity_id: string; mss_file_id?: never }
  | { mss_file_id: string; assessment_activity_id?: never }) & { requirement_id: string };

export type DocumentLink = {
  id: string;
  document_id: string;
  assessment_activity_id: string | null;
  mss_file_id: string | null;
  requirement_id: string;
  linked_at: string;
  document: PgtDocument;
};

export type DocumentLinkResult = { assessment: AssessmentDetail; link: DocumentLink };
export type DocumentDecision = "reviewed" | "rejected";
export type DocumentUpload = {
  file: File;
  counterparty_id: string;
  category: string;
  issue_date?: string;
  expiry_date?: string;
  period_start?: string;
  period_end?: string;
  supersedes_id?: string;
};

export const scanLabels: Record<PgtDocument["scan_status"], string> = {
  unscanned: "Quarantined · Unscanned",
  clean: "Scan clean",
  rejected: "Quarantined · Scan rejected",
};
export const reviewLabels: Record<PgtDocument["review_status"], string> = {
  pending: "Pending review",
  reviewed: "Reviewed",
  rejected: "Review rejected",
  superseded: "Superseded",
  expired: "Expired",
};
export const validityLabels: Record<PgtDocument["validity"], string> = {
  not_confirmed: "Validity not confirmed",
  expired: "Validity expired",
  within_dates: "Within validity dates",
};

export function canDownloadDocument(document: PgtDocument) {
  return document.scan_status === "clean" && document.can_download;
}

export function canReviewDocument(document: PgtDocument, canApprove: boolean, userId: string | null) {
  return canApprove && !!userId && !!document.uploaded_by && document.uploaded_by !== userId
    && document.scan_status === "clean" && document.review_status === "pending";
}

export function canLinkDocument(document: PgtDocument) {
  return document.scan_status !== "rejected" && !["rejected", "superseded", "expired"].includes(document.review_status);
}

export function linksForRequirement(links: DocumentLink[], target: DocumentTarget) {
  return links.filter((link) => link.requirement_id === target.requirement_id
    && (link.assessment_activity_id ?? null) === (target.assessment_activity_id ?? null)
    && (link.mss_file_id ?? null) === (target.mss_file_id ?? null));
}

export function documentVersions(document: PgtDocument, documents: PgtDocument[]) {
  const byId = new Map(documents.map((item) => [item.id, item]));
  byId.set(document.id, document);
  const children = new Map<string, PgtDocument[]>();
  for (const item of byId.values()) {
    if (item.supersedes_id) children.set(item.supersedes_id, [...(children.get(item.supersedes_id) ?? []), item]);
  }
  const connected = new Set<string>();
  const pending = [document];
  while (pending.length) {
    const item = pending.pop()!;
    if (connected.has(item.id)) continue;
    connected.add(item.id);
    const parent = item.supersedes_id ? byId.get(item.supersedes_id) : undefined;
    if (parent) pending.push(parent);
    pending.push(...(children.get(item.id) ?? []));
  }
  return [...connected].map((id) => byId.get(id)!).sort((a, b) => b.version - a.version);
}

export function documentDateError({ issue_date, expiry_date, period_start, period_end }: Omit<DocumentUpload, "file" | "counterparty_id" | "category">) {
  if (!!period_start !== !!period_end) return "Enter both reporting period dates or leave both blank.";
  if (period_start && period_end && period_start > period_end) return "Reporting period end must be on or after its start.";
  if (issue_date && expiry_date && issue_date > expiry_date) return "Expiry date must be on or after the issue date.";
  return "";
}
