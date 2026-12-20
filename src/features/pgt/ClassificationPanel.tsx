import { useCallback, useEffect, useMemo, useState } from "react";
import {
  evaluateClassification,
  getClassificationHistory,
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

const LOCAL_PILOT_LABEL = "Local Pilot — Not Reportable";

const OUTCOME_LABELS: Record<string, string> = {
  green_aligned: "Green (proposed)",
  amber_aligned: "Amber (proposed)",
  not_aligned: "Not aligned",
  not_eligible: "Not eligible",
  undetermined: "Undetermined",
  methodology_blocked: "Methodology blocked",
  unsupported_activity: "Unsupported activity",
};

const PRIORITY_CODES = new Set([
  "E1",
  "E2",
  "E4",
  "E10",
  "E11",
  "E12",
  "T2",
  "T8",
  "M7",
  "W2",
  "B2",
  "B3",
  "E8",
  "W3",
  "W4",
  "B1",
  "E5",
  "T1",
  "M6",
  "M8",
]);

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

function LayerResult({ title, outcome }: { title: string; outcome: string | undefined }) {
  return (
    <div className="rounded-lg bg-[#F7FCFA] px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#94A3B8]">{title}</p>
      <p className="mt-0.5 text-[13px] font-semibold text-[#10221C]">{outcome || "—"}</p>
    </div>
  );
}

function RequirementList({ title, ids, empty }: { title: string; ids: string[]; empty: string }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-[#334155]">{title}</p>
      {ids.length === 0 ? (
        <p className="mt-1 text-[12px] text-[#64748B]">{empty}</p>
      ) : (
        <ul className="mt-1 max-h-36 space-y-1 overflow-y-auto text-[12px] text-[#475569]">
          {ids.map((id) => (
            <li key={id} className="font-mono leading-5">{id}</li>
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
  onAssessmentRefresh,
}: {
  assessment: AssessmentDetail;
  revisions: RevisionRecord[];
  membership: PgtMembership;
  localPilotEnabled: boolean;
  onAssessmentRefresh: () => Promise<void>;
}) {
  const canEdit = canEditPgt(membership);
  const canApprove = canApprovePgt(membership);
  const latestRevision = revisions[0] || null;
  const [selectedActivityId, setSelectedActivityId] = useState(assessment.activities[0]?.id || "");
  const [history, setHistory] = useState<ClassificationHistory | null>(null);
  const [current, setCurrent] = useState<ClassificationProposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rationale, setRationale] = useState("");

  const selectedActivity = useMemo(
    () => assessment.activities.find((item) => item.id === selectedActivityId) || null,
    [assessment.activities, selectedActivityId],
  );

  const loadHistory = useCallback(async () => {
    if (!localPilotEnabled) return;
    const payload = await getClassificationHistory(assessment.id, selectedActivityId || undefined);
    setHistory(payload);
    const open = payload.items.find((item) => item.status !== "superseded_stale") || payload.items[0] || null;
    setCurrent(open);
  }, [assessment.id, localPilotEnabled, selectedActivityId]);

  useEffect(() => {
    if (!assessment.activities.some((item) => item.id === selectedActivityId)) {
      setSelectedActivityId(assessment.activities[0]?.id || "");
    }
  }, [assessment.activities, selectedActivityId]);

  useEffect(() => {
    let cancelled = false;
    if (!localPilotEnabled) return;
    loadHistory().catch((exc: unknown) => {
      if (!cancelled) setError(messageFrom(exc));
    });
    return () => {
      cancelled = true;
    };
  }, [loadHistory, localPilotEnabled]);

  if (!localPilotEnabled) {
    return (
      <section className={`${cardClass} p-5`}>
        <h2 className="text-[16px] font-bold text-[#10221C]">Local classification</h2>
        <p className="mt-2 text-[13px] leading-5 text-[#64748B]">
          Local-pilot classification is disabled. Evidence collection continues without proposed alignment.
        </p>
      </section>
    );
  }

  const dims = current ? snapshotDimensions(current) : null;
  const lists = current ? auditLists(current) : null;
  const staleNotice = current?.status === "superseded_stale"
    || (current && latestRevision && current.revision_id !== latestRevision.id);
  const code = selectedActivity?.activity_code || "";
  const priority = PRIORITY_CODES.has(code);
  const canSubmit = canEdit && current?.status === "draft_proposal" && !staleNotice;
  const preparedBy = current?.prepared_by || null;
  const canDecide = canApprove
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
      const proposal = await evaluateClassification(
        assessment.id,
        latestRevision.id,
        selectedActivity.id,
        { expected_lock_version: assessment.lock_version },
      );
      setCurrent(proposal);
      setNotice(`Proposed ${OUTCOME_LABELS[proposal.proposed_outcome] || proposal.proposed_outcome}. ${LOCAL_PILOT_LABEL}.`);
      try {
        const payload = await getClassificationHistory(assessment.id, selectedActivity.id);
        setHistory(payload);
        const matched = payload.items.find((item) => item.id === proposal.id);
        if (matched) setCurrent(matched);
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

  async function runSubmit() {
    if (!current) return;
    setBusy(true);
    setError("");
    try {
      const proposal = await submitClassificationProposal(assessment.id, current.id, {
        expected_lock_version: assessment.lock_version,
      });
      setCurrent(proposal);
      setNotice("Proposal submitted for review. Still a local pilot — not reportable.");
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
      setNotice(
        decision === "approved_local_pilot"
          ? "Local-pilot approval recorded. Not official. Not reportable."
          : "Proposal returned for revision.",
      );
      setRationale("");
      await loadHistory();
      await onAssessmentRefresh();
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${cardClass} space-y-4 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-[#10221C]">Local classification</h2>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#8A6A2F]">
            {LOCAL_PILOT_LABEL}
            <FieldHint label="Local Pilot — Not Reportable" text={PGT_FIELD_HELP.localPilot} />
          </p>
          <p className="mt-2 max-w-2xl text-[13px] leading-5 text-[#64748B]">
            Evaluate a saved revision server-side. Proposed outcomes are internal pilot results only.
            E1, E2 and E4 support positive proposals; other activities remain available for data collection without unsupported positive classification.
          </p>
        </div>
        {canEdit ? (
          <button className={buttonClass} type="button" disabled={busy || !latestRevision || !selectedActivity} onClick={() => { runEvaluate().catch(() => undefined); }}>
            Evaluate Assessment
          </button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px]">
          <span className="font-semibold text-[#334155]">Activity</span>
          <select
            className="mt-1 w-full rounded-lg border border-[#D7E3DE] bg-white px-3 py-2 text-[13px] text-[#10221C]"
            value={selectedActivityId}
            onChange={(event) => setSelectedActivityId(event.target.value)}
          >
            {assessment.activities.map((activity) => (
              <option key={activity.id} value={activity.id}>
                {activity.activity_code || "Transversal adaptation"}
                {PRIORITY_CODES.has(activity.activity_code || "") ? " · priority" : " · data collection"}
              </option>
            ))}
          </select>
        </label>
        <div className="rounded-lg bg-[#FBF6EA] px-3 py-2 text-[12px] leading-5 text-[#8A6A2F]">
          {priority
            ? "This activity can receive a local-pilot Green/Amber proposal when criteria and safeguards are satisfied."
            : "This activity cannot receive a positive local-pilot classification in this release. You can still collect answers and evidence."}
          {latestRevision ? ` Latest revision: ${latestRevision.revision_no}.` : " No revision available yet."}
        </div>
      </div>

      {error ? <p className="rounded-lg bg-[#F8EBEA] px-3 py-2 text-[13px] text-[#A32D2D]">{error}</p> : null}
      {notice ? <p className="rounded-lg bg-[#E7F6EF] px-3 py-2 text-[13px] text-[#0F6E56]">{notice}</p> : null}
      {staleNotice ? (
        <p className="rounded-lg bg-[#FBF6EA] px-3 py-2 text-[13px] text-[#8A6A2F]">
          This classification result is stale relative to the current assessment revision. Re-evaluate before review or approval.
        </p>
      ) : null}

      {current ? (
        <div className="space-y-4 border-t border-[#EEF2F1] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-semibold ${outcomeTone(current.proposed_outcome)}`}>
              {OUTCOME_LABELS[current.proposed_outcome] || current.proposed_outcome}
              {current.proposed_outcome === "undetermined" ? <FieldHint label="Undetermined" text={PGT_FIELD_HELP.undetermined} /> : null}
            </span>
            <span className="rounded-md bg-[#F4F7F6] px-2.5 py-1 text-[12px] font-medium text-[#64748B]">{current.status.replaceAll("_", " ")}</span>
            <span className="rounded-md bg-[#FBF6EA] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8A6A2F]">{LOCAL_PILOT_LABEL}</span>
          </div>

          {dims ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <LayerResult title="Taxonomy Eligibility" outcome={dims.eligibility} />
              <LayerResult title="Green contribution" outcome={dims.green} />
              <LayerResult title="Amber contribution" outcome={dims.amber} />
              <LayerResult title="Exclusions" outcome={dims.exclusion} />
              <LayerResult title="Generic DNSH" outcome={dims.genericDnsh} />
              <LayerResult title="Specific DNSH" outcome={dims.specificDnsh} />
              <LayerResult title="Minimum Social Safeguards (MSS)" outcome={dims.mss} />
              <LayerResult title="Proposed classification" outcome={OUTCOME_LABELS[current.proposed_outcome] || current.proposed_outcome} />
            </div>
          ) : null}

          {lists ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <RequirementList title="Outstanding requirements" ids={lists.outstanding} empty="No outstanding requirements on this proposal." />
              <RequirementList title="Evidence limitations" ids={lists.limitations} empty="No evidence limitations recorded." />
            </div>
          ) : null}

          {lists?.failed && lists.failed.length > 0 ? (
            <div>
              <p className="text-[13px] font-semibold text-[#334155]">Failed safeguard explanations</p>
              <ul className="mt-1 space-y-1 text-[12px] text-[#475569]">
                {lists.failed.map((item, index) => (
                  <li key={index}>{typeof item === "string" ? item : JSON.stringify(item)}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {lists?.sources ? (
            <div>
              <p className="text-[13px] font-semibold text-[#334155]">Source references</p>
              <pre className="mt-1 overflow-x-auto rounded-lg bg-[#F7FCFA] p-3 text-[11px] text-[#475569]">
                {JSON.stringify(lists.sources, null, 2)}
              </pre>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {canSubmit ? (
              <button className={buttonClass} type="button" disabled={busy} onClick={() => { runSubmit().catch(() => undefined); }}>
                Submit for Review
              </button>
            ) : null}
          </div>

          {canDecide ? (
            <div className="space-y-2 rounded-lg border border-[#E3EFE8] bg-[#F7FCFA] p-3">
              <p className="text-[13px] font-semibold text-[#10221C]">Reviewer decision</p>
              <p className="text-[12px] text-[#64748B]">Approval never converts a local pilot into a reportable classification.</p>
              <textarea
                className="mt-1 w-full rounded-lg border border-[#D7E3DE] bg-white px-3 py-2 text-[13px] text-[#10221C]"
                rows={3}
                value={rationale}
                onChange={(event) => setRationale(event.target.value)}
                placeholder="Decision rationale (required)"
              />
              <div className="flex flex-wrap gap-2">
                <button className={buttonClass} type="button" disabled={busy} onClick={() => { runDecide("approved_local_pilot").catch(() => undefined); }}>
                  Approve local pilot
                </button>
                <button className={quietButtonClass} type="button" disabled={busy} onClick={() => { runDecide("returned_for_revision").catch(() => undefined); }}>
                  Return for revision
                </button>
              </div>
            </div>
          ) : null}

          {current.approval ? (
            <p className="text-[12px] text-[#334155]">
              Decision {current.approval.decision.replaceAll("_", " ")} by {current.approval.approved_by}.
              Still not reportable.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-[13px] text-[#64748B]">No classification proposal yet for this activity. Evaluate a saved revision to create one.</p>
      )}

      <div className="border-t border-[#EEF2F1] pt-4">
        <h3 className="text-[14px] font-bold text-[#10221C]">Classification history</h3>
        {!history?.items?.length ? (
          <p className="mt-2 text-[12px] text-[#64748B]">No historical local-pilot results.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {history.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F8F6] pt-2 text-[12px]">
                <div>
                  <p className="font-medium text-[#0F172A]">
                    {item.activity_code} · {OUTCOME_LABELS[item.proposed_outcome] || item.proposed_outcome}
                  </p>
                  <p className="text-[#64748B]">{item.status.replaceAll("_", " ")} · {item.created_at || "no timestamp"}</p>
                </div>
                <button className={quietButtonClass} type="button" onClick={() => setCurrent(item)}>View</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
