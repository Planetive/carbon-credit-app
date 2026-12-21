import { useCallback, useEffect, useMemo, useState } from "react";
import {
  evaluateClassification,
  evaluateIndicativeClassification,
  getClassificationHistory,
  getIndicativeClassificationHistory,
  submitClassificationProposal,
  decideClassificationProposal,
  isStaleDraft,
} from "./api";
import { FieldHint } from "@/features/financing-register/FieldHint";
import { canApprovePgt, canEditPgt, type PgtMembership } from "./access";
import { PGT_FIELD_HELP } from "./fieldHelp";
import type {
  AssessmentDetail,
  ClassificationHistory,
  ClassificationProposal,
  RevisionRecord,
} from "./types";
import { buttonClass, cardClass, quietButtonClass } from "./ui";

const OUTCOME_LABELS: Record<string, string> = {
  green_aligned: "Green (proposed)",
  amber_aligned: "Amber (proposed)",
  not_aligned: "Not aligned",
  not_eligible: "Not eligible",
  undetermined: "Undetermined",
  methodology_blocked: "Methodology blocked",
  unsupported_activity: "Unsupported activity",
};

const STATUS_LABELS: Record<string, string> = {
  draft_proposal: "Draft proposal",
  submitted_for_review: "Submitted for review",
  approved_local_pilot: "Approved",
  returned_for_revision: "Returned for revision",
  superseded_stale: "Superseded",
};

function statusLabel(status: string): string {
  return STATUS_LABELS[status] || status.replace(/_/g, " ");
}

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "Classification could not be updated.";
}

function outcomeTone(outcome: string): string {
  if (outcome === "green_aligned") return "bg-[#E7F6EF] text-[#0F6E56]";
  if (outcome === "amber_aligned") return "bg-[#FBF6EA] text-[#8A6A2F]";
  if (outcome === "not_aligned" || outcome === "not_eligible") return "bg-[#F8EBEA] text-[#A32D2D]";
  if (outcome === "methodology_blocked") return "bg-[#F4F0FA] text-[#5B4B8A]";
  return "bg-[#F4F7F6] text-[#64748B]";
}

function requirementSection(id: string): "tsc" | "dnsh" | "mss" {
  const value = id.toLowerCase();
  if (/mss|social|safeguard/.test(value)) return "mss";
  if (/dnsh|environment|water|pollution|biodiversity|circular/.test(value)) return "dnsh";
  return "tsc";
}

function requirementLabel(id: string, index: number): string {
  const section = requirementSection(id);
  const label = section === "mss" ? "social safeguard" : section === "dnsh" ? "environmental safeguard" : "technical screening";
  const suffix = /(?:\d+)$/.exec(id)?.[0];
  return `${label[0].toUpperCase()}${label.slice(1)} requirement${suffix ? ` ${suffix}` : ` ${index + 1}`}`;
}

function humanCheck(value: string | undefined): { label: string; tone: string } {
  const normalized = (value || "").toLowerCase().replace(/[_-]+/g, " ").trim();
  if (!normalized) return { label: "Not assessed", tone: "bg-[#F4F7F6] text-[#64748B]" };
  if (/not eligible/.test(normalized)) return { label: "Not eligible", tone: "bg-[#F8EBEA] text-[#A32D2D]" };
  if (/not applicable/.test(normalized)) return { label: "Not applicable", tone: "bg-[#F4F7F6] text-[#64748B]" };
  if (/pending|undetermined|insufficient|expert review|blocked|unknown/.test(normalized)) return { label: "Needs review", tone: "bg-[#FBF6EA] text-[#8A6A2F]" };
  if (/non compliant|not met|failed|unsatisfied|excluded/.test(normalized)) return { label: "Not satisfied", tone: "bg-[#F8EBEA] text-[#A32D2D]" };
  if (/compliant|satisfied|demonstrated|passed|^met$|eligible|clear/.test(normalized)) return { label: "Satisfied", tone: "bg-[#E7F6EF] text-[#0F6E56]" };
  return { label: normalized.replace(/\b\w/g, (letter) => letter.toUpperCase()), tone: "bg-[#F4F7F6] text-[#64748B]" };
}

function outcomeExplanation(outcome: string): string {
  if (outcome === "green_aligned") return "The activity meets the applicable Green contribution and safeguard checks in this proposal.";
  if (outcome === "amber_aligned") return "The activity meets the applicable Amber contribution and safeguard checks in this proposal.";
  if (outcome === "not_eligible") return "The activity does not meet the taxonomy eligibility requirements for this proposal.";
  if (outcome === "not_aligned") return "The activity does not demonstrate an eligible Green or Amber contribution in this proposal.";
  if (outcome === "methodology_blocked") return "A methodology limitation prevents a supported classification result.";
  if (outcome === "unsupported_activity") return "This activity is outside the classification coverage supported by this assessment.";
  return "Available answers or evidence are not sufficient to determine an outcome yet.";
}

function RequirementList({
  ids,
  empty,
  onOpen,
}: {
  ids: string[];
  empty: string;
  onOpen?: (requirementId: string) => void;
}) {
  return (
    <div className="rounded-xl border border-[#E6EBE8] p-4">
      <p className="text-[14px] font-semibold text-[#10221C]">Outstanding requirements</p>
      {ids.length === 0 ? (
        <p className="mt-1 text-[12px] text-[#64748B]">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-[#E7F0EC] text-[13px]">
          {ids.map((id, index) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{requirementLabel(id, index)}</span>
              <button type="button" className="text-[12px] font-semibold text-[#0F6E56] hover:underline" onClick={() => onOpen?.(id)}>
                Open related questions →
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function snapshotDimensions(proposal: ClassificationProposal) {
  const dims = (proposal.snapshot?.dimensions || {}) as Record<string, unknown>;
  const env = (dims.environmental_safeguards || {}) as Record<string, string>;
  return {
    eligibility: String(dims.activity_eligibility || ""),
    green: String(dims.green_substantial_contribution || ""),
    amber: String(dims.amber_substantial_contribution || ""),
    exclusion: String(dims.exclusion_findings || ""),
    genericDnsh: String(env.generic_dnsh || ""),
    specificDnsh: String(env.specific_dnsh || ""),
    mss: String(dims.social_safeguards || ""),
  };
}

function auditLists(proposal: ClassificationProposal) {
  const audit = (proposal.snapshot?.audit || {}) as Record<string, unknown>;
  const outstanding = Array.isArray(audit.outstanding_requirements)
    ? (audit.outstanding_requirements as string[])
    : [];
  const limitations = Array.isArray(audit.evidence_limitations)
    ? audit.evidence_limitations.map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
    : [];
  const sources = audit.source_references;
  const assessmentDetails = (proposal.snapshot?.assessment as { details?: { failed_requirement_explanations?: unknown[] } } | undefined)?.details;
  const failedRaw =
    assessmentDetails?.failed_requirement_explanations
    || (audit as { failed_requirement_explanations?: unknown[] }).failed_requirement_explanations
    || [];
  const failed = Array.isArray(failedRaw)
    ? failedRaw.map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const row = item as { requirement_id?: string; outcome?: string; explanation?: string; reason?: string };
        return [row.requirement_id, row.outcome, row.explanation || row.reason].filter(Boolean).join(" — ");
      }
      return JSON.stringify(item);
    })
    : [];
  return { outstanding, limitations, sources, failed };
}

export function ClassificationPanel({
  assessment,
  revisions,
  membership,
  localPilotEnabled,
  indicativeEnabled = false,
  onAssessmentRefresh,
  view = "classification",
  onOpenRequirement,
}: {
  assessment: AssessmentDetail;
  revisions: RevisionRecord[];
  membership: PgtMembership;
  localPilotEnabled: boolean;
  indicativeEnabled?: boolean;
  onAssessmentRefresh: () => Promise<void>;
  view?: "classification" | "history";
  onOpenRequirement?: (activityId: string, requirementId: string) => void;
}) {
  const canEdit = canEditPgt(membership);
  const canApprove = canApprovePgt(membership);
  const latestRevision = revisions[0] || null;
  const [selectedActivityId, setSelectedActivityId] = useState(assessment.activities[0]?.id || "");
  const activeActivityId = assessment.activities.some((item) => item.id === selectedActivityId)
    ? selectedActivityId
    : assessment.activities[0]?.id || "";
  const [history, setHistory] = useState<ClassificationHistory | null>(null);
  const [current, setCurrent] = useState<ClassificationProposal | null>(null);
  const [indicativeHistory, setIndicativeHistory] = useState<ClassificationProposal[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rationale, setRationale] = useState("");

  const selectedActivity = useMemo(
    () => assessment.activities.find((item) => item.id === activeActivityId) || null,
    [assessment.activities, activeActivityId],
  );

  const loadHistory = useCallback(async () => {
    let payload: ClassificationHistory | null = null;
    if (localPilotEnabled) {
      payload = await getClassificationHistory(assessment.id, view === "history" ? undefined : activeActivityId || undefined);
    }
    setHistory(payload);
    const open = payload?.items.find((item) => item.status !== "superseded_stale") || payload?.items[0] || null;
    const indicative = indicativeEnabled
      ? await getIndicativeClassificationHistory(assessment.id, view === "history" ? undefined : activeActivityId || undefined)
      : null;
    setIndicativeHistory(indicative?.items || []);
    const currentIndicative = indicative?.items.find((item) => item.revision_id === latestRevision?.id) || null;
    setCurrent(currentIndicative || open);
  }, [assessment.id, activeActivityId, indicativeEnabled, localPilotEnabled, view, latestRevision?.id]);

  useEffect(() => {
    let cancelled = false;
    if (!localPilotEnabled && !indicativeEnabled) return;
    const timer = window.setTimeout(() => {
      loadHistory().catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loadHistory, localPilotEnabled, indicativeEnabled]);

  if (!localPilotEnabled && !indicativeEnabled) {
    return (
      <section className={`${cardClass} p-5`}>
        <h2 className="text-[16px] font-bold text-[#10221C]">Classification</h2>
        <p className="mt-2 text-[13px] leading-5 text-[#64748B]">
          Classification is disabled. Evidence collection continues without proposed alignment.
        </p>
      </section>
    );
  }

  const dims = current ? snapshotDimensions(current) : null;
  const lists = current ? auditLists(current) : null;
  const staleNotice = current?.status === "superseded_stale"
    || (current && latestRevision && current.revision_id !== latestRevision.id);
  const canSubmit = localPilotEnabled && canEdit && !current?.indicative && current?.status === "draft_proposal" && !staleNotice;
  const preparedBy = current?.prepared_by || null;
  const canDecide = localPilotEnabled && canApprove
    && membership.userId
    && preparedBy
    && membership.userId !== preparedBy
    && current?.status === "submitted_for_review"
    && !staleNotice;

  async function runEvaluate() {
    if (!latestRevision || !selectedActivity) {
      setError("Save a revision and select an activity before evaluating.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const proposal = indicativeEnabled
        ? await evaluateIndicativeClassification(
          assessment.id, latestRevision.id, selectedActivity.id,
          { expected_lock_version: assessment.lock_version },
        )
        : await evaluateClassification(
          assessment.id, latestRevision.id, selectedActivity.id,
          { expected_lock_version: assessment.lock_version },
        );
      setCurrent(proposal);
      try {
        if (indicativeEnabled) {
          const payload = await getIndicativeClassificationHistory(assessment.id, selectedActivity.id);
          setIndicativeHistory(payload.items);
        } else {
          const payload = await getClassificationHistory(assessment.id, selectedActivity.id);
          setHistory(payload);
        }
      } catch {
        // Keep the evaluate response even if history reload fails.
      }
      await onAssessmentRefresh();
    } catch (exc) {
      if (isStaleDraft(exc)) {
        setNotice("The draft changed elsewhere. Reload and evaluate again.");
        await onAssessmentRefresh();
      } else {
        setError(messageFrom(exc));
      }
    } finally {
      setBusy(false);
    }
  }

  async function runFormalEvaluation() {
    if (!latestRevision || !selectedActivity) return;
    if (!localPilotEnabled) return;
    setBusy(true);
    setError("");
    try {
      const proposal = await evaluateClassification(assessment.id, latestRevision.id, selectedActivity.id, {
        expected_lock_version: assessment.lock_version,
      });
      await loadHistory();
      setCurrent(proposal);
      await onAssessmentRefresh();
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      setBusy(false);
    }
  }

  async function runSubmit() {
    if (!current) return;
    setBusy(true);
    setError("");
    try {
      const proposal = await submitClassificationProposal(assessment.id, current.id, {
        expected_lock_version: assessment.lock_version,
      });
      setCurrent(proposal);
      await loadHistory();
      await onAssessmentRefresh();
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      setBusy(false);
    }
  }

  async function runDecide(decision: "approved_local_pilot" | "returned_for_revision") {
    if (!current) return;
    if (!rationale.trim()) {
      setError("Decision rationale is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const proposal = await decideClassificationProposal(assessment.id, current.id, {
        decision,
        decision_rationale: rationale.trim(),
        expected_lock_version: assessment.lock_version,
        evidence_references: current.evidence_refs?.length
          ? current.evidence_refs
          : [{ note: "Reviewer decision against server-side proposal snapshot" }],
      });
      setCurrent(proposal);
      setRationale("");
      await loadHistory();
      await onAssessmentRefresh();
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      setBusy(false);
    }
  }

  if (view === "history") {
    return (
      <section className={`${cardClass} space-y-4 p-5`}>
        <div>
          <h2 className="text-[16px] font-bold text-[#10221C]">Classification proposals</h2>
          <p className="mt-1 text-[13px] text-[#64748B]">Recorded outcomes, review status and decisions for this assessment.</p>
        </div>
        {indicativeHistory.length ? <div className="rounded-xl border border-[#E6EBE8] p-4">
          <h3 className="text-[14px] font-semibold text-[#10221C]">Indicative results</h3>
          <ul className="mt-2 divide-y divide-[#E7F0EC]">{indicativeHistory.map((item) => <li key={item.id} className="py-2 text-[13px]">
            <span className="font-semibold">{OUTCOME_LABELS[item.proposed_outcome] || "Undetermined"}</span>
            <span className="ml-2 text-[#8A6A2F]">Evidence verification pending</span>
            <span className="ml-2 text-[#64748B]">{formatTimestamp(item.created_at)}</span>
          </li>)}</ul>
        </div> : null}
        {!history?.items?.length ? <p className="text-[13px] text-[#64748B]">No classification proposals have been recorded.</p> : (
          <ul className="divide-y divide-[#E7F0EC]">
            {history.items.map((item) => (
              <li key={item.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#10221C]">Activity {assessment.activities.findIndex((activity) => activity.id === item.assessment_activity_id) + 1 || 1} · {OUTCOME_LABELS[item.proposed_outcome] || "Classification result"}</p>
                    <p className="mt-1 text-[12px] text-[#64748B]">{statusLabel(item.status)} · {formatTimestamp(item.created_at)}</p>
                    {item.approval ? <p className="mt-1 text-[12px] text-[#475569]">{statusLabel(item.approval.decision)} by {item.approval.approved_by} · {formatTimestamp(item.approval.created_at)}</p> : null}
                  </div>
                  <button className={quietButtonClass} type="button" onClick={() => setCurrent(item)}>View proposal</button>
                </div>
                {current?.id === item.id ? <p className="mt-2 rounded-lg bg-[#F7FCFA] p-3 text-[13px] text-[#475569]">{outcomeExplanation(item.proposed_outcome)}</p> : null}
                <details className="mt-2 text-[12px] text-[#64748B]">
                  <summary className="w-fit cursor-pointer font-semibold text-[#22634E]">Technical Details</summary>
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#F7FCFA] p-3">{JSON.stringify({
                    proposal_id: item.id,
                    revision_id: item.revision_id,
                    activity_code: item.activity_code,
                    methodology_version: item.methodology_version,
                    package_version: item.package_version,
                    engine_version: item.engine_version,
                    candidate_version: item.candidate_version,
                    snapshot: item.snapshot,
                    evidence_refs: item.evidence_refs,
                  }, null, 2)}</pre>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  const resultLabel = current ? OUTCOME_LABELS[current.proposed_outcome] || "Classification result" : "No result yet";
  const checkRows = dims ? [
    ["Taxonomy eligibility", dims.eligibility],
    ["Green contribution", dims.green],
    ["Amber contribution", dims.amber],
    ["Exclusions", dims.exclusion],
    ["Generic environmental safeguards", dims.genericDnsh],
    ["Activity-specific safeguards", dims.specificDnsh],
    ["Social safeguards", dims.mss],
  ] as const : [];

  return (
    <section className={`${cardClass} space-y-4 p-5`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="block text-[13px]">
          <span className="font-semibold text-[#334155]">Economic activity</span>
          <select className="mt-1 min-w-56 rounded-lg border border-[#D7E3DE] bg-white px-3 py-2 text-[13px] text-[#10221C]" value={activeActivityId} onChange={(event) => setSelectedActivityId(event.target.value)}>
          {assessment.activities.map((activity, index) => <option key={activity.id} value={activity.id}>Activity {index + 1}</option>)}
          </select>
        </label>
        {(localPilotEnabled || indicativeEnabled) && canEdit ? <button className={buttonClass} type="button" disabled={busy || !latestRevision || !selectedActivity} onClick={() => { runEvaluate().catch(() => undefined); }}>{busy ? "Evaluating…" : indicativeEnabled ? "Generate indicative classification" : "Evaluate Assessment"}</button> : null}
      </div>

      {error ? <p role="alert" className="rounded-lg bg-[#F8EBEA] px-3 py-2 text-[13px] text-[#A32D2D]">{error}</p> : null}
      {notice ? <p role="status" className="rounded-lg bg-[#FBF6EA] px-3 py-2 text-[13px] text-[#8A6A2F]">{notice}</p> : null}
      {staleNotice ? <p className="rounded-lg bg-[#FBF6EA] px-3 py-2 text-[13px] text-[#8A6A2F]">This result is based on an earlier revision. Re-evaluate before submitting it for review.</p> : null}

      {current ? (
        <>
          <div className="grid gap-4 rounded-xl border border-[#E6EBE8] bg-[#FBFDFC] p-4 md:grid-cols-[minmax(0,1fr)_minmax(220px,0.7fr)]">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[#64748B]">{current.indicative ? "Indicative classification — evidence verification pending" : "Verified classification proposal"}</p>
              <p className={`mt-2 text-2xl font-bold ${outcomeTone(current.proposed_outcome).split(" ").slice(1).join(" ")}`}>{resultLabel}</p>
              <span className="mt-2 inline-flex rounded-full bg-[#FBF6EA] px-2.5 py-1 text-[12px] font-semibold text-[#8A6A2F]">{current.indicative ? "Evidence verification pending" : statusLabel(current.status)}</span>
              {current.proposed_outcome === "undetermined" ? <FieldHint label="Undetermined" text={PGT_FIELD_HELP.undetermined} /> : null}
            </div>
            <div className="border-t border-[#E6EBE8] pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
              <h3 className="text-[14px] font-semibold text-[#10221C]">Why this result?</h3>
              <p className="mt-2 text-[13px] leading-5 text-[#52615B]">{outcomeExplanation(current.proposed_outcome)}</p>
            </div>
          </div>

          {checkRows.length > 0 ? <div>
            <h3 className="mb-2 text-[14px] font-semibold text-[#10221C]">Classification checks</h3>
            <dl className="divide-y divide-[#E7F0EC] rounded-xl border border-[#E6EBE8] px-3">
              {checkRows.map(([title, value]) => {
                const check = humanCheck(value);
                return <div key={title} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]"><dt>{title}</dt><dd className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${check.tone}`}>{check.label}</dd></div>;
              })}
            </dl>
          </div> : null}

          {lists ? <RequirementList
            ids={lists.outstanding}
            empty="No outstanding requirements were recorded for this proposal."
            onOpen={(requirementId) => onOpenRequirement?.(activeActivityId, requirementId)}
          /> : null}

          {current.indicative && canEdit ? <div className="rounded-lg bg-[#FBFDFC] p-3 text-[13px] text-[#52615B]">
            This result uses saved questionnaire answers only. Submit evidence during formal review to verify the classification.
            {localPilotEnabled ? <button className={`${buttonClass} ml-3`} type="button" disabled={busy} onClick={() => { runFormalEvaluation().catch(() => undefined); }}>Prepare formal review</button> : null}
          </div> : null}

          {canSubmit ? <div className="flex justify-end"><button className={buttonClass} type="button" disabled={busy} onClick={() => { runSubmit().catch(() => undefined); }}>Submit for Review</button></div> : null}

          {canDecide ? <div className="space-y-2 rounded-xl border border-[#E3EFE8] bg-[#F7FCFA] p-4">
            <p className="text-[14px] font-semibold text-[#10221C]">Reviewer decision</p>
            <textarea className="w-full rounded-lg border border-[#D7E3DE] bg-white px-3 py-2 text-[13px] text-[#10221C]" rows={3} value={rationale} onChange={(event) => setRationale(event.target.value)} placeholder="Decision rationale (required)" />
            <div className="flex flex-wrap gap-2">
              <button className={buttonClass} type="button" disabled={busy} onClick={() => { runDecide("approved_local_pilot").catch(() => undefined); }}>Approve</button>
              <button className={quietButtonClass} type="button" disabled={busy} onClick={() => { runDecide("returned_for_revision").catch(() => undefined); }}>Return for revision</button>
            </div>
          </div> : null}
        </>
      ) : <div className="rounded-xl border border-dashed border-[#D7E3DE] p-5 text-[13px] text-[#64748B]">No classification proposal is recorded yet. Evaluate the saved assessment revision to create one.</div>}

      {current ? <details className="border-t border-[#EEF2F1] pt-3 text-[12px] text-[#64748B]">
        <summary className="w-fit cursor-pointer font-semibold text-[#22634E]">Technical Details</summary>
        <div className="mt-3 space-y-3">
          {lists?.outstanding.length ? <div><h4 className="font-semibold">Requirement references</h4><ul className="mt-1 space-y-1 font-mono">{lists.outstanding.map((id) => <li key={id}>{id}</li>)}</ul></div> : null}
          {lists?.failed.length ? <div><h4 className="font-semibold">Detailed check explanations</h4><ul className="mt-1 space-y-1">{lists.failed.map((item, index) => <li key={index}>{item}</li>)}</ul></div> : null}
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#F7FCFA] p-3">{JSON.stringify({ methodology_version: current.methodology_version, package_version: current.package_version, engine_version: current.engine_version, candidate_version: current.candidate_version, proposal_id: current.id, revision_id: current.revision_id, source_references: lists?.sources, evidence_limitations: lists?.limitations, snapshot: current.snapshot }, null, 2)}</pre>
        </div>
      </details> : null}
    </section>
  );
}

function formatTimestamp(value: string | null): string {
  if (!value) return "Timestamp unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}
