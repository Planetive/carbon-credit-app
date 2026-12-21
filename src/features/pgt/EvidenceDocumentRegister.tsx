import { useState, type FormEvent } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { FileText, FileUp } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ensureMssFile, getMssRequirements, getRequirements, listEvidence } from "./api";
import { DocumentStatus, DownloadDocumentButton, smallButton } from "./DocumentControls";
import { DocumentError, DocumentUploadForm, documentError } from "./DocumentUploadForm";
import {
  canLinkDocument, canReviewDocument, documentVersions, type DocumentDecision, type DocumentLink, type DocumentTarget, type PgtDocument,
} from "./documents";
import { LinkedEvidenceRow } from "./RequirementEvidence";
import { evidenceDocumentLabel, layerTitle } from "./rules";
import type { AssessmentDetail, RequirementNode } from "./types";
import { buttonClass, inputClass, labelClass } from "./ui";
import type { EvidenceDocuments } from "./useEvidenceDocuments";

type RequirementChoice = { id: string; label: string };
type RequirementGroup = {
  key: string;
  label: string;
  activityId?: string;
  fileId?: string;
  requirements: RequirementChoice[];
};

function requirementChoices(nodes: RequirementNode[]): RequirementChoice[] {
  const choices = new Map<string, RequirementChoice>();
  const visit = (node: RequirementNode) => {
    if (node.counts_as_question) {
      choices.set(node.id, { id: node.id, label: `${node.pillar || layerTitle(node.layer)} — ${node.text || "Related requirement"}` });
    }
    node.children.forEach(visit);
  };
  nodes.forEach(visit);
  return [...choices.values()];
}

function groupLabel(
  groups: RequirementGroup[],
  link: Pick<DocumentLink, "assessment_activity_id" | "mss_file_id" | "requirement_id">,
) {
  const group = groups.find((item) => item.key === link.assessment_activity_id || (item.fileId && item.fileId === link.mss_file_id));
  const requirement = group?.requirements.find((item) => item.id === link.requirement_id);
  return `${group?.label ?? (link.mss_file_id ? "Entity safeguards (MSS)" : "Activity requirement")} · ${requirement?.label ?? "Requirement"}`;
}

function documentSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function EvidenceDocumentRegister({
  assessment, scope, evidence, canEdit, canApprove, userId,
}: {
  assessment: AssessmentDetail;
  scope: string;
  evidence: EvidenceDocuments;
  canEdit: boolean;
  canApprove: boolean;
  userId: string | null;
}) {
  const mss = useQuery({
    queryKey: ["pgt-evidence-mss", scope, assessment.counterparty_id, assessment.methodology_version],
    queryFn: () => ensureMssFile(assessment.counterparty_id, assessment.methodology_version),
    retry: false,
  });
  const requirements = useQueries({
    queries: [
      ...assessment.activities.map((activity) => ({
        queryKey: ["pgt-evidence-requirements", scope, assessment.id, activity.id],
        queryFn: () => getRequirements(assessment.id, activity.id),
        retry: false,
      })),
      {
        queryKey: ["pgt-evidence-mss-requirements", scope, assessment.methodology_version],
        queryFn: getMssRequirements,
        retry: false,
      },
    ],
  });
  const groups: RequirementGroup[] = [
    ...assessment.activities.map((activity, index) => ({
      key: activity.id,
      label: `${activity.activity_code || "Transversal adaptation"} · Activity ${index + 1}`,
      activityId: activity.id,
      requirements: requirementChoices(requirements[index]?.data?.requirements ?? []),
    })),
    {
      key: "mss",
      label: "Entity safeguards (MSS)",
      fileId: mss.data?.id,
      requirements: requirementChoices(requirements[assessment.activities.length]?.data?.requirements ?? []),
    },
  ];
  const legacy = useQueries({
    queries: groups.map((group) => ({
      queryKey: ["pgt-legacy-evidence", scope, group.activityId, group.fileId],
      queryFn: () => listEvidence({ assessment_activity_id: group.activityId, mss_file_id: group.fileId }),
      enabled: !!(group.activityId || group.fileId),
      retry: false,
    })),
  });
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("");
  const documentsById = new Map((evidence.links.data ?? []).map((link) => [link.document_id, link.document]));
  evidence.documents.data?.forEach((document) => documentsById.set(document.id, document));
  const documents = [...documentsById.values()].sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));
  const filtered = documents.filter((document) => `${document.original_filename} ${document.category}`.toLowerCase().includes(filter.trim().toLowerCase()));
  const legacyRows = legacy.flatMap((entry) => entry.data ?? []);
  const unavailableRequirements = mss.isError || requirements.some((query) => query.isError);
  const loadingLegacy = mss.isPending || legacy.some((query) => query.isFetching && !query.data);
  const legacyError = mss.isError || legacy.some((query) => query.isError);

  return (
    <div className="space-y-5 border-t border-[#EEF2F1] pt-4">
      <section className="space-y-3" aria-label="Document register">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[16px] font-bold text-[#10221C]">
              <FileText className="h-4 w-4 text-[#1D9E75]" aria-hidden />
              Document register
            </h3>
            <p className="mt-1 text-[13px] text-[#64748B]">Private counterparty files. Quarantined files cannot be reviewed or downloaded.</p>
          </div>
          {canEdit ? <RegisterUpload assessment={assessment} evidence={evidence} onDone={setNotice} /> : null}
        </div>
        {notice ? <p role="status" className="text-[13px] text-[#0F6E56]">{notice}</p> : null}
        {evidence.documents.isError ? (
          <div className="flex flex-wrap items-center gap-2">
            <DocumentError>{documentError(evidence.documents.error)}</DocumentError>
            <button className={smallButton} type="button" onClick={() => void evidence.documents.refetch()}>Retry documents</button>
          </div>
        ) : null}
        {unavailableRequirements ? (
          <div className="flex flex-wrap items-center gap-2">
            <DocumentError>Some requirement lists could not be loaded.</DocumentError>
            <button
              type="button"
              className={smallButton}
              onClick={() => {
                if (mss.isError) void mss.refetch();
                requirements.filter((query) => query.isError).forEach((query) => void query.refetch());
              }}
            >
              Retry requirements
            </button>
          </div>
        ) : null}
        {documents.length ? (
          <>
            <input
              aria-label="Filter documents by name or category"
              className={`${inputClass} !py-1.5 sm:max-w-xs`}
              placeholder="Filter by file name or category"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
            <ul className="divide-y divide-[#E7F0EC] rounded-lg border border-[#E6EBE8]">
              {filtered.map((document) => (
                <DocumentRow
                  key={document.id}
                  document={document}
                  documents={documents}
                  assessment={assessment}
                  evidence={evidence}
                  groups={groups}
                  canEdit={canEdit}
                  canApprove={canApprove}
                  userId={userId}
                  onDone={setNotice}
                />
              ))}
            </ul>
            {filtered.length === 0 ? <p className="text-[13px] text-[#64748B]">No files match this filter.</p> : null}
          </>
        ) : evidence.documents.isPending ? (
          <p className="text-[13px] text-[#64748B]">Loading documents…</p>
        ) : evidence.documents.data ? (
          <p className="text-[13px] text-[#64748B]">No files have been uploaded for this counterparty.</p>
        ) : null}
      </section>

      <section className="space-y-2" aria-label="Assessment document links">
        <h3 className="text-[15px] font-bold text-[#10221C]">Links on this assessment</h3>
        {evidence.links.isPending ? <p className="text-[13px] text-[#64748B]">Loading links…</p> : null}
        {evidence.links.isError ? (
          <div className="flex flex-wrap items-center gap-2">
            <DocumentError>{documentError(evidence.links.error)}</DocumentError>
            <button type="button" className={smallButton} onClick={() => void evidence.links.refetch()}>Retry links</button>
          </div>
        ) : null}
        {evidence.links.data?.length === 0 ? <p className="text-[13px] text-[#64748B]">No documents are linked to this assessment.</p> : null}
        {evidence.links.data?.map((link) => (
          <LinkedEvidenceRow key={link.id} link={link} evidence={evidence} canEdit={canEdit} targetLabel={groupLabel(groups, link)} />
        ))}
      </section>

      <section className="space-y-2" aria-label="Legacy evidence">
        <h3 className="text-[15px] font-bold text-[#10221C]">Legacy evidence metadata</h3>
        <p className="text-[13px] text-[#64748B]">These reference records remain on file. They do not have a downloadable attachment in the document register.</p>
        {loadingLegacy ? <p className="text-[13px] text-[#64748B]">Loading metadata records…</p> : null}
        {legacyError ? <DocumentError>Some legacy metadata could not be loaded.</DocumentError> : null}
        {!loadingLegacy && !legacyError && !legacyRows.length ? (
          <p className="text-[13px] text-[#64748B]">No legacy evidence metadata was recorded.</p>
        ) : null}
        {legacyRows.length ? (
          <ul className="divide-y divide-[#E7F0EC] rounded-lg border border-[#E6EBE8]">
            {legacyRows.map((row) => (
              <li key={row.id} className="px-3 py-2 text-[12px] text-[#64748B]">
                <p className="font-semibold text-[#334155]">{groupLabel(groups, row)}</p>
                <p>{evidenceDocumentLabel(row)}</p>
                <p className="break-all">{row.storage_ref}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

function RegisterUpload({
  assessment, evidence, previous, onDone,
}: {
  assessment: AssessmentDetail;
  evidence: EvidenceDocuments;
  previous?: PgtDocument;
  onDone: (notice: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) setOpen(next); }}>
      <DialogTrigger asChild>
        <button type="button" className={previous ? smallButton : buttonClass}>
          <FileUp className="h-4 w-4" aria-hidden />
          {previous ? "Upload replacement" : "Upload document"}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{previous ? "Upload replacement" : "Upload evidence document"}</DialogTitle>
        <DialogDescription>
          {previous
            ? `Upload a new version of ${previous.original_filename}. Existing requirement links stay on their original version.`
            : "Upload a private file for this counterparty. You can link it to requirements after uploading."}
        </DialogDescription>
        <DocumentUploadForm
          counterpartyId={assessment.counterparty_id}
          previous={previous}
          onBusyChange={setBusy}
          onUploaded={async ({ document, reused }) => {
            await evidence.rememberUpload(document);
            onDone(reused
              ? (previous
                ? "These bytes are already on file. No replacement version was created."
                : "These bytes are already on file. The existing document was reused.")
              : previous
                ? "Replacement uploaded. Existing requirement links still point to their original version."
                : "Document uploaded to the register.");
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function DocumentRow({
  document, documents, assessment, evidence, groups, canEdit, canApprove, userId, onDone,
}: {
  document: PgtDocument;
  documents: PgtDocument[];
  assessment: AssessmentDetail;
  evidence: EvidenceDocuments;
  groups: RequirementGroup[];
  canEdit: boolean;
  canApprove: boolean;
  userId: string | null;
  onDone: (notice: string) => void;
}) {
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const versions = documentVersions(document, documents);
  const dates = [
    document.issue_date && `Issued ${document.issue_date}`,
    document.expiry_date && `Expires ${document.expiry_date}`,
    document.period_start && document.period_end && `Period ${document.period_start} to ${document.period_end}`,
  ].filter(Boolean);

  async function scan() {
    setError("");
    setScanning(true);
    try {
      await evidence.scan(document.id);
      onDone("Scan retry submitted.");
    } catch (error) {
      setError(documentError(error));
    } finally {
      setScanning(false);
    }
  }

  return (
    <li className="space-y-2 px-3 py-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className="break-all text-[14px] font-semibold text-[#10221C]">
            {document.original_filename}{" "}
            <span className="text-[11px] text-[#64748B]">· v{document.version}</span>
          </p>
          <p className="break-words text-[12px] text-[#64748B]">
            {document.category} · {documentSize(document.size_bytes)} · Uploaded {document.uploaded_at.slice(0, 10)}
          </p>
          <DocumentStatus document={document} includeValidity />
        </div>
        <div className="flex flex-wrap gap-1">
          <DownloadDocumentButton document={document} />
          {canEdit && document.scan_status === "unscanned" ? (
            <button className={smallButton} type="button" disabled={scanning} onClick={() => void scan()}>
              {scanning ? "Retrying scan…" : "Retry scan"}
            </button>
          ) : null}
          {canReviewDocument(document, canApprove, userId) ? (
            <ReviewDocument document={document} evidence={evidence} onDone={onDone} />
          ) : null}
        </div>
      </div>
      {dates.length ? <p className="text-[12px] text-[#64748B]">{dates.join(" · ")}</p> : null}
      {document.reviewed_at || document.review_note ? (
        <p className="whitespace-pre-wrap break-words text-[12px] text-[#64748B]">
          {document.reviewed_at ? `Decision recorded ${document.reviewed_at.slice(0, 10)}.` : ""}
          {document.review_note ? ` Review note: ${document.review_note}` : ""}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {canEdit && canLinkDocument(document) && evidence.links.data ? (
          <RegisterLink document={document} evidence={evidence} groups={groups} onDone={onDone} />
        ) : null}
        {canEdit && document.review_status !== "superseded" && !documents.some((item) => item.supersedes_id === document.id) ? (
          <RegisterUpload assessment={assessment} evidence={evidence} previous={document} onDone={onDone} />
        ) : null}
        {versions.length > 1 || document.supersedes_id ? (
          <details className="w-full text-[12px] text-[#64748B]">
            <summary className="w-fit cursor-pointer font-semibold text-[#22634E]">Version history</summary>
            <ul className="mt-2 space-y-2 border-l border-[#D5E4DE] pl-3">
              {versions.map((item) => (
                <li key={item.id} className="space-y-1">
                  <p className="break-all">
                    v{item.version} · {item.original_filename} · {item.uploaded_at.slice(0, 10)}
                    {item.id === document.id ? " (this row)" : ""}
                  </p>
                  <DocumentStatus document={item} />
                </li>
              ))}
              {document.supersedes_id && versions.length === 1 ? (
                <li>The earlier version is not available in this register.</li>
              ) : null}
            </ul>
          </details>
        ) : null}
      </div>
      {error ? <DocumentError>{error}</DocumentError> : null}
    </li>
  );
}

function ReviewDocument({
  document, evidence, onDone,
}: {
  document: PgtDocument;
  evidence: EvidenceDocuments;
  onDone: (notice: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const decision = form.get("decision") as DocumentDecision;
    if (busy || (decision !== "reviewed" && decision !== "rejected")) return;
    const note = String(form.get("note") || "").trim();
    setBusy(true);
    setError("");
    try {
      await evidence.review(document.id, decision, note || undefined);
      onDone(decision === "reviewed" ? "Document marked reviewed." : "Document rejected.");
      setOpen(false);
    } catch (error) {
      setError(documentError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setOpen(next); setError(""); } }}>
      <DialogTrigger asChild>
        <button type="button" className={smallButton}>Review document</button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Review document</DialogTitle>
        <DialogDescription className="break-all">
          {document.original_filename} · v{document.version}. This does not record an assessment approval.
        </DialogDescription>
        <form className="space-y-3" onSubmit={(event) => void submit(event)}>
          <label className="block">
            <span className={labelClass}>Decision</span>
            <select className={inputClass} name="decision" required disabled={busy} defaultValue="">
              <option value="">Select a decision</option>
              <option value="reviewed">Mark reviewed</option>
              <option value="rejected">Reject document</option>
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Review note (optional)</span>
            <textarea rows={3} className={inputClass} name="note" disabled={busy} />
          </label>
          {error ? <DocumentError>{error}</DocumentError> : null}
          <button className={buttonClass} type="submit" disabled={busy}>{busy ? "Saving…" : "Save review"}</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RegisterLink({
  document, evidence, groups, onDone,
}: {
  document: PgtDocument;
  evidence: EvidenceDocuments;
  groups: RequirementGroup[];
  onDone: (notice: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [groupKey, setGroupKey] = useState(groups[0]?.key || "");
  const group = groups.find((item) => item.key === groupKey) ?? groups[0];
  const linked = evidence.links.data ?? [];
  const available = (group?.requirements ?? []).filter((requirement) => {
    if (!group) return false;
    const target: DocumentTarget = group.activityId
      ? { assessment_activity_id: group.activityId, requirement_id: requirement.id }
      : { mss_file_id: group.fileId!, requirement_id: requirement.id };
    return !linked.some((item) =>
      item.document_id === document.id
      && item.requirement_id === target.requirement_id
      && (item.assessment_activity_id ?? null) === (target.assessment_activity_id ?? null)
      && (item.mss_file_id ?? null) === (target.mss_file_id ?? null));
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!group || busy) return;
    const requirementId = String(new FormData(event.currentTarget).get("requirement_id") || "");
    if (!requirementId) return;
    if (group.fileId === undefined && !group.activityId) {
      setError("Entity safeguards are still loading. Try again in a moment.");
      return;
    }
    const target: DocumentTarget = group.activityId
      ? { assessment_activity_id: group.activityId, requirement_id: requirementId }
      : { mss_file_id: group.fileId!, requirement_id: requirementId };
    setBusy(true);
    setError("");
    try {
      await evidence.attach(target, document.id);
      onDone("Document linked to the selected requirement.");
      setOpen(false);
    } catch (error) {
      setError(documentError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setOpen(next); setError(""); } }}>
      <DialogTrigger asChild>
        <button type="button" className={smallButton}>Link to requirement</button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Link document</DialogTitle>
        <DialogDescription className="break-all">
          Link {document.original_filename} to a screening, DNSH, or MSS requirement on this assessment.
        </DialogDescription>
        <form className="space-y-3" onSubmit={(event) => void submit(event)}>
          <label className="block">
            <span className={labelClass}>Applies to</span>
            <select
              className={inputClass}
              value={group?.key || ""}
              disabled={busy || groups.length === 0}
              onChange={(event) => setGroupKey(event.target.value)}
            >
              {groups.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Requirement</span>
            <select className={inputClass} name="requirement_id" required disabled={busy || available.length === 0} defaultValue="">
              <option value="">{available.length ? "Select a requirement" : "No open requirements to link"}</option>
              {available.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          {error ? <DocumentError>{error}</DocumentError> : null}
          <button className={buttonClass} type="submit" disabled={busy || available.length === 0}>
            {busy ? "Linking…" : "Link document"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
