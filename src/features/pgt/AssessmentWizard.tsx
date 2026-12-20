import { FormEvent, useEffect, useState } from "react";
import { Layers } from "lucide-react";
import { useParams, useSearchParams } from "react-router-dom";
import { listCounterparties } from "@/api/portfolio";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganization } from "@/contexts/OrganizationContext";
import { listFinancingOptions } from "@/features/financing-register/api";
import { financingOptionLabel } from "@/features/financing-register/labels";
import type { FinancingOption } from "@/features/financing-register/types";
import {
  addActivities,
  exportAssessmentReport,
  getAssessment,
  getCatalogue,
  getProgress,
  isStaleDraft,
  listRevisions,
  recordApproval,
} from "./api";
import {
  canApprovePgt,
  canApproveRevision,
  canEditPgt,
  pgtClassificationLocalPilotEnabled,
  type PgtMembership,
} from "./access";
import { ActivityEligibilityForm } from "./ActivityEligibilityForm";
import { ActivityMeasurementForm } from "./ActivityMeasurementForm";
import { ActivitySourceHint } from "./ActivitySourceHint";
import { ClassificationPanel } from "./ClassificationPanel";
import { EvidenceDocumentRegister } from "./EvidenceDocumentRegister";
import { PgtLayout } from "./PgtLayout";
import { WIZARD_STEPS, WizardActions, WizardFrame, type WizardSummary } from "./WizardFrame";
import { MssQuestions } from "./MssQuestions";
import { Questionnaire } from "./Questionnaire";
import { SavedFinancingPosition } from "./SavedFinancingPosition";
import { useEvidenceDocuments } from "./useEvidenceDocuments";
import { useWorkspaceReportingYear } from "./useFinancingPositions";
import {
  AMOUNT_BASIS_LABELS,
  objectiveLabel,
  sumCounts,
  workflowLabel,
} from "./rules";
import {
  OBJECTIVES,
  type AssessmentDetail,
  type AssessmentProgress,
  type CatalogueActivity,
  type CatalogueSummary,
  type RevisionRecord,
} from "./types";
import { buttonClass, cardClass, controlClass, inputClass, labelClass, quietButtonClass } from "./ui";

type DraftLine = {
  key: string;
  entry_route: "listed_card" | "transversal_adaptation";
  activity_code: string;
  line_role: "whole_facility" | "component";
  allocation_share: string;
  allocation_amount: string;
  objectives: string[];
};

function blankLine(): DraftLine {
  return {
    key: crypto.randomUUID(),
    entry_route: "listed_card",
    activity_code: "",
    line_role: "component",
    allocation_share: "",
    allocation_amount: "",
    objectives: [],
  };
}

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The assessment could not be updated.";
}

export default function AssessmentWizard() {
  const { assessmentId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const step = Math.min(WIZARD_STEPS.length, Math.max(1, Number(params.get("step") || "1")));
  const { user } = useAuth();
  const { currentOrganization } = useOrganization();
  const workspaceYear = useWorkspaceReportingYear();
  const membership: PgtMembership = {
    role: currentOrganization?.role || "viewer",
    userId: user?.id || null,
    permissions: { ...(currentOrganization?.permissions || {}) },
  };
  const canEdit = canEditPgt(membership);
  const canApprove = canApprovePgt(membership);
  const [assessment, setAssessment] = useState<AssessmentDetail | null>(null);
  const [catalogue, setCatalogue] = useState<CatalogueActivity[]>([]);
  const [catalogueMeta, setCatalogueMeta] = useState<Pick<CatalogueSummary, "classification_local_pilot_enabled"> | null>(null);
  const [progress, setProgress] = useState<AssessmentProgress | null>(null);
  const [revisions, setRevisions] = useState<RevisionRecord[]>([]);
  const [lines, setLines] = useState<DraftLine[]>([blankLine()]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [partyNames, setPartyNames] = useState<Record<string, string>>({});
  const [financingLookup, setFinancingLookup] = useState<{ orgId?: string; option: FinancingOption }>();
  const localPilotEnabled = pgtClassificationLocalPilotEnabled(catalogueMeta?.classification_local_pilot_enabled);
  const financingKey = assessment?.financing_instance_id;
  const financingBorrower = assessment?.counterparty_id;
  const orgId = currentOrganization?.id;
  const currentOption = financingLookup?.orgId === orgId
    && financingLookup?.option.financing_instance_id === financingKey
    && financingLookup?.option.counterparty_id === financingBorrower
    ? financingLookup?.option ?? null : null;
  const financingName = currentOption ? financingOptionLabel(currentOption) : "";

  useEffect(() => {
    if (!financingKey || !financingBorrower) return;
    let active = true;
    listFinancingOptions(financingBorrower).then(({ items }) => {
      const option = items.find((item) => item.financing_instance_id === financingKey);
      if (active && option) setFinancingLookup({ orgId, option });
    }).catch(() => { /* Existing assessments stay readable if financing options are unavailable. */ });
    return () => { active = false; };
  }, [financingKey, financingBorrower, orgId]);

  function go(next: number) {
    setParams({ step: String(next) });
  }

  async function reload() {
    const [detail, cards, counts, history] = await Promise.all([
      getAssessment(assessmentId),
      getCatalogue(),
      getProgress(assessmentId),
      listRevisions(assessmentId),
    ]);
    setAssessment(detail);
    setCatalogue(cards.activities);
    setCatalogueMeta({
      classification_local_pilot_enabled: cards.classification_local_pilot_enabled,
    });
    setProgress(counts);
    setRevisions([...history].sort((a, b) => b.revision_no - a.revision_no));
    return detail;
  }

  useEffect(() => {
    let cancelled = false;
    listCounterparties()
      .then((rows) => {
        if (!cancelled) setPartyNames(Object.fromEntries(rows.map((row) => [row.id, row.name])));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    reload()
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [assessmentId]);

  async function onConflict() {
    setNotice("This draft was saved elsewhere. The page is showing the current version.");
    try {
      await reload();
    } catch (exc) {
      setError(messageFrom(exc));
    }
  }

  const evidenceDocs = useEvidenceDocuments({
    assessment,
    scope: currentOrganization?.id || "anonymous",
    enabled: !!assessment && step >= 3,
    onUpdated: (updated) => {
      setAssessment(updated);
      setError("");
    },
    onStale: onConflict,
  });

  async function saveActivities(event: FormEvent) {
    event.preventDefault();
    if (!assessment) return;
    setError("");
    const prepared = lines.filter((line) => (
      line.entry_route === "transversal_adaptation"
      || line.activity_code
      || line.allocation_share.trim()
      || line.allocation_amount.trim()
      || line.objectives.length > 0
    ));
    if (prepared.length === 0) {
      setError("Add an activity before saving.");
      return;
    }
    for (const line of prepared) {
      if (line.entry_route === "listed_card" && !line.activity_code) {
        setError("Select a listed activity, or remove that line.");
        return;
      }
      if (line.allocation_share.trim()) {
        const share = Number(line.allocation_share);
        if (!Number.isFinite(share) || share < 0 || share > 1) {
          setError("Allocation share must be between 0 and 1.");
          return;
        }
      }
    }
    try {
      await addActivities(assessment.id, {
        expected_lock_version: assessment.lock_version,
        activities: prepared.map((line) => ({
          entry_route: line.entry_route,
          activity_code: line.entry_route === "listed_card" ? line.activity_code : null,
          line_role: line.line_role,
          allocation_share: line.allocation_share.trim() === "" ? null : line.allocation_share.trim(),
          allocation_amount: line.allocation_amount.trim() === "" ? null : line.allocation_amount.trim(),
          objectives: line.objectives,
        })),
      });
      setLines([blankLine()]);
      await reload();
      setNotice("Activities were saved on a new revision.");
    } catch (exc) {
      if (isStaleDraft(exc)) await onConflict();
      else setError(messageFrom(exc));
    }
  }

  async function approve(revision: RevisionRecord, decision: "recorded" | "returned") {
    if (!assessment) return;
    setError("");
    try {
      await recordApproval(assessment.id, revision.id, {
        expected_lock_version: assessment.lock_version,
        decision,
      });
      await reload();
    } catch (exc) {
      if (isStaleDraft(exc)) await onConflict();
      else setError(messageFrom(exc));
    }
  }

  if (loading) return <PgtLayout><p className="text-sm text-slate-500">Loading the assessment…</p></PgtLayout>;
  if (!assessment) {
    return <PgtLayout><div className={cardClass}><h2 className="text-lg font-semibold">The assessment could not be loaded</h2><p className="mt-2 text-sm text-slate-600">{error || "No assessment was returned."}</p></div></PgtLayout>;
  }

  const summary: WizardSummary = {
    counterparty: partyNames[assessment.counterparty_id] || assessment.counterparty_id,
    financing: financingName || "Financing reference on file",
    activities: assessment.activities.length,
    period: `${formatDay(assessment.period_start)} – ${formatDay(assessment.period_end)}`,
    methodology: assessment.methodology_version,
    workflow: workflowLabel(assessment.status),
  };

  return (
    <WizardFrame step={step} onStep={go} summary={summary}>
      <section className={`${cardClass} p-6`}>
      {notice ? <p className="mb-3 rounded-lg border border-[#D5E4DE] bg-[#F7FCFA] px-3 py-2 text-[13px] text-[#0F6E56]">{notice}</p> : null}
      {error ? <p className="mb-3 rounded-lg border border-[#F0D2D2] bg-[#FDF7F7] px-3 py-2 text-[13px] text-[#7A3030]" role="alert">{error}</p> : null}

      {step === 1 ? (
        <div>
          <h2 className="flex items-center gap-2 text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">
            <Layers className="h-5 w-5 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
            Borrower & financing
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-[#5C6B66]">These values were stored with the draft. Approval is recorded on a revision and does not change this status.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label><span className={labelClass}>Counterparty</span><input className={controlClass} value={summary.counterparty} disabled /></label>
            <label><span className={labelClass}>Financing</span><input className={controlClass} value={financingName || "Financing reference on file"} disabled /></label>
            <label>
              <span className={labelClass}>Assessment reporting year</span>
              <input className={controlClass} value={String(assessment.reporting_year)} disabled />
              <span className="mt-1 block text-[13px] text-[#64748B]">Workspace reporting year: {workspaceYear}. Matching positions use the assessment year.</span>
            </label>
            <label><span className={labelClass}>Currency</span><input className={controlClass} value={assessment.currency} disabled /></label>
            <label><span className={labelClass}>Period start</span><input className={controlClass} value={assessment.period_start.slice(0, 10)} disabled /></label>
            <label><span className={labelClass}>Period end</span><input className={controlClass} value={assessment.period_end.slice(0, 10)} disabled /></label>
            <label className="md:col-span-2"><span className={labelClass}>Amount basis</span><input className={controlClass} value={AMOUNT_BASIS_LABELS[assessment.amount_basis] || assessment.amount_basis} disabled /></label>
          </div>
          <SavedFinancingPosition
            key={`${currentOrganization?.id}/${assessment.id}`}
            assessment={assessment}
            option={currentOption}
            canEdit={canEdit}
            onRefresh={reload}
            onUpdated={(updated) => {
              setAssessment(updated);
              setError("");
              setNotice(updated.financing_context?.snapshot_id ? "Financing position saved." : "Financing position link cleared.");
              listRevisions(updated.id).then(setRevisions).catch((exc: unknown) => setError(messageFrom(exc)));
            }}
          />
        </div>
      ) : null}

      {step === 2 ? (
        <section className="space-y-4">
          <div>
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">Activities</h2>
            <p className="mt-1 text-[13px] font-medium text-[#334155]">Recorded activities</p>
            {assessment.activities.length === 0 ? <p className="mt-2 text-sm text-slate-600">No activities have been added.</p> : (
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {assessment.activities.map((activity) => (
                  <li key={activity.id}>
                    {activity.entry_route === "transversal_adaptation" ? "Transversal adaptation" : activity.activity_code} · {activity.line_role}
                    {activity.allocation_share == null ? " · share not recorded" : ` · share ${activity.allocation_share}`}
                    {activity.objectives.length ? ` · ${activity.objectives.map(objectiveLabel).join(", ")}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <form id="pgt-activity-form" className="space-y-4" onSubmit={saveActivities}>
            {lines.map((line) => (
              <div key={line.key} className="grid gap-3 rounded-lg border border-[#EEF2F1] p-4 md:grid-cols-2">
                <label>
                  <span className={labelClass}>Route</span>
                  <select className={inputClass} value={line.entry_route} onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, entry_route: event.target.value as DraftLine["entry_route"] } : item))}>
                    <option value="listed_card">Listed card</option>
                    <option value="transversal_adaptation">Transversal adaptation</option>
                  </select>
                </label>
                <label>
                  <span className={labelClass}>Activity</span>
                  <select className={inputClass} value={line.activity_code} disabled={line.entry_route !== "listed_card"} onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, activity_code: event.target.value } : item))}>
                    <option value="">{line.entry_route === "listed_card" ? "Select a listed activity" : "Not used for transversal adaptation"}</option>
                    {catalogue.map((item) => <option key={item.id} value={item.code}>{item.code} — {item.title}</option>)}
                  </select>
                </label>
                <label>
                  <span className={labelClass}>Line role</span>
                  <select className={inputClass} value={line.line_role} onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, line_role: event.target.value as DraftLine["line_role"] } : item))}>
                    <option value="component">Component</option>
                    <option value="whole_facility">Whole facility</option>
                  </select>
                </label>
                <label>
                  <span className={labelClass}>Allocation share</span>
                  <input className={inputClass} value={line.allocation_share} placeholder="Leave blank if unknown" onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, allocation_share: event.target.value } : item))} />
                </label>
                <label>
                  <span className={labelClass}>Allocation amount</span>
                  <input className={inputClass} value={line.allocation_amount} placeholder="Leave blank if unknown" onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, allocation_amount: event.target.value } : item))} />
                </label>
                <fieldset className="md:col-span-2">
                  <legend className={labelClass}>Environmental objectives</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {OBJECTIVES.map((objective) => (
                      <label key={objective} className="flex items-start gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={line.objectives.includes(objective)}
                          onChange={(event) => {
                            const objectives = event.target.checked
                              ? [...line.objectives, objective]
                              : line.objectives.filter((item) => item !== objective);
                            setLines(lines.map((item) => item.key === line.key ? { ...item, objectives } : item));
                          }}
                        />
                        {objectiveLabel(objective)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button className={quietButtonClass} type="button" onClick={() => setLines([...lines, blankLine()])}>Add another activity</button>
            </div>
          </form>
          {localPilotEnabled && assessment.activities.length > 0 ? (
            <div className="space-y-4">
              <p className="text-[13px] leading-5 text-[#64748B]">
                Eligibility for local-pilot classification is recorded separately from activity selection. Financing and
                activity choice never auto-confirm eligibility.
              </p>
              {assessment.activities.map((activity) => (
                <ActivityEligibilityForm
                  key={`elig-${activity.id}`}
                  assessmentId={assessment.id}
                  activityId={activity.id}
                  activityLabel={activity.activity_code || "Transversal adaptation"}
                  lockVersion={assessment.lock_version}
                  canEdit={canEdit}
                  canApprove={canApprove}
                  documentOptions={(evidenceDocs.documents.data || []).map((doc) => ({
                    id: doc.id,
                    label: `${doc.original_filename} · ${doc.review_status}`,
                  }))}
                  onSaved={() => { reload().catch((exc: unknown) => setError(messageFrom(exc))); }}
                  onConflict={() => { onConflict().catch((exc: unknown) => setError(messageFrom(exc))); }}
                />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {step === 3 || step === 4 ? (
        <section className="space-y-5">
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">{step === 3 ? "Technical Screening Criteria (TSC)" : "Do No Significant Harm (DNSH)"}</h2>
          <p className="text-[13px] leading-5 text-[#64748B]">A saved response is evidence. It is not a taxonomy class. Automatic substantial-contribution eligibility does not finish the assessment.</p>
          {assessment.activities.length === 0 ? <p className="text-sm text-slate-600">Add an activity before opening the questionnaire.</p> : assessment.activities.map((activity) => (
            <div key={activity.id} className="space-y-3">
              <h2 className="text-[16px] font-bold text-[#10221C]">{activity.activity_code || "Transversal adaptation"}</h2>
              {step === 3 ? <ActivitySourceHint activityCode={activity.activity_code} /> : null}
              {step === 3 && localPilotEnabled ? (
                <ActivityMeasurementForm
                  assessmentId={assessment.id}
                  activityId={activity.id}
                  activityCode={activity.activity_code}
                  lockVersion={assessment.lock_version}
                  canEdit={canEdit}
                  canApprove={canApprove}
                  periodStart={assessment.period_start}
                  periodEnd={assessment.period_end}
                  documentOptions={(evidenceDocs.documents.data || []).map((doc) => ({
                    id: doc.id,
                    label: `${doc.original_filename} · ${doc.review_status}`,
                  }))}
                  onSaved={() => { reload().catch((exc: unknown) => setError(messageFrom(exc))); }}
                  onConflict={() => { onConflict().catch((exc: unknown) => setError(messageFrom(exc))); }}
                />
              ) : null}
              <Questionnaire
                assessmentId={assessment.id}
                activityId={activity.id}
                activityLabel={activity.activity_code || "transversal adaptation"}
                lockVersion={assessment.lock_version}
                layers={step === 3 ? ["screening"] : ["generic_dnsh", "specific_dnsh"]}
                canEdit={canEdit}
                evidence={evidenceDocs}
                counterpartyId={assessment.counterparty_id}
                onSaved={() => { reload().catch((exc: unknown) => setError(messageFrom(exc))); }}
                onConflict={() => { onConflict().catch((exc: unknown) => setError(messageFrom(exc))); }}
              />
            </div>
          ))}
        </section>
      ) : null}

      {step === 5 ? (
        <div className="space-y-4">
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">Minimum Social Safeguards (MSS)</h2>
          {progress ? <CountStrip title="Safeguards on this assessment" counts={progress.mss} /> : null}
          <MssQuestions
            counterpartyId={assessment.counterparty_id}
            methodologyVersion={assessment.methodology_version}
            canEdit={canEdit}
            evidence={evidenceDocs}
            onFile={() => undefined}
            onSaved={() => { reload().catch((exc: unknown) => setError(messageFrom(exc))); }}
            onConflict={() => { onConflict().catch((exc: unknown) => setError(messageFrom(exc))); }}
          />
        </div>
      ) : null}

      {step === 6 ? (
        <section className="space-y-4">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">Supporting Documentation and Review</h2>
                {progress ? <CountStrip title="Activity responses" counts={sumCounts(progress.activities)} extra={`Safeguards pending ${progress.mss.pending_evidence} · in review ${progress.mss.in_review}`} /> : <p className="mt-2 text-[13px] text-[#64748B]">Progress is unavailable.</p>}
                <p className="mt-2 text-[12px] text-[#64748B]">These counts are not a percentage and they are not taxonomy alignment.</p>
                <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[#1D9E75]">Local Pilot — Not Reportable</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={quietButtonClass}
                  onClick={() => {
                    exportAssessmentReport(assessmentId, "pdf").catch((exc: unknown) => setError(messageFrom(exc)));
                  }}
                >
                  Export PDF
                </button>
                <button
                  type="button"
                  className={quietButtonClass}
                  onClick={() => {
                    exportAssessmentReport(assessmentId, "xlsx").catch((exc: unknown) => setError(messageFrom(exc)));
                  }}
                >
                  Export Excel
                </button>
              </div>
            </div>
          </div>
          <ClassificationPanel
            assessment={assessment}
            revisions={revisions}
            membership={membership}
            localPilotEnabled={localPilotEnabled}
            onAssessmentRefresh={async () => {
              await reload();
            }}
          />
          <EvidenceDocumentRegister
            assessment={assessment}
            scope={currentOrganization?.id || "anonymous"}
            evidence={evidenceDocs}
            canEdit={canEdit}
            canApprove={canApprove}
            userId={membership.userId}
          />
          <div className="border-t border-[#EEF2F1] pt-4">
            <h2 className="text-[16px] font-bold text-[#10221C]">Revision history</h2>
            <ul className="mt-3 space-y-3">
              {revisions.map((revision) => {
                const allowed = canApproveRevision(membership, revision.created_by) && !revision.approval;
                return (
                  <li key={revision.id} className="border-t border-[#F3F8F6] pt-3 text-[13px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-[#0F172A]">Revision {revision.revision_no}</p>
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${revision.approval ? "bg-[#E7F6EF] text-[#0F6E56]" : "bg-[#F4F7F6] text-[#64748B]"}`}>
                        {revision.approval ? revision.approval.decision : "No approval"}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#64748B]">{formatWhen(revision.created_at)} · prepared by {revision.created_by || "unknown"}</p>
                    {revision.approval ? <p className="mt-1 text-[12px] text-[#334155]">Recorded by {revision.approval.approved_by}. This does not set alignment.</p> : null}
                    {allowed ? (
                      <div className="mt-2 flex gap-2">
                        <button className={buttonClass} type="button" onClick={() => { approve(revision, "recorded").catch((exc: unknown) => setError(messageFrom(exc))); }}>Record</button>
                        <button className={quietButtonClass} type="button" onClick={() => { approve(revision, "returned").catch((exc: unknown) => setError(messageFrom(exc))); }}>Return</button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}

      <WizardActions
        onBack={() => go(step - 1)}
        backDisabled={step === 1}
        saveType={step === 2 ? "submit" : "button"}
        saveForm={step === 2 ? "pgt-activity-form" : undefined}
        showSave={step !== 1}
        saveDisabled={!canEdit || step !== 2}
        saveLabel={step >= 3 ? "Saved on each question" : "Save draft"}
        onContinue={() => (step < WIZARD_STEPS.length ? go(step + 1) : undefined)}
        continueDisabled={step === WIZARD_STEPS.length}
        showContinue={step < WIZARD_STEPS.length}
      />
      </section>
    </WizardFrame>
  );
}

function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function formatWhen(value: string | null): string {
  if (!value) return "No timestamp was stored";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function CountStrip({ title, counts, extra }: { title: string; counts: { answered: number; unanswered: number; pending_evidence: number; in_review: number; blocked_requirements: number; expert_review_requirements: number }; extra?: string }) {
  const facts: [string, number][] = [
    ["Answered", counts.answered],
    ["Open", counts.unanswered],
    ["Pending", counts.pending_evidence],
    ["Review", counts.in_review],
    ["Blocked", counts.blocked_requirements],
    ["Expert", counts.expert_review_requirements],
  ];
  return (
    <div className="mt-3">
      <p className="text-[14px] font-semibold text-[#334155]">{title}</p>
      <dl className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-[#F7FCFA] px-2 py-1.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#94A3B8]">{label}</dt>
            <dd className="text-[18px] font-bold tabular-nums text-[#10221C]">{value}</dd>
          </div>
        ))}
      </dl>
      {extra ? <p className="mt-2 text-[12px] text-[#64748B]">{extra}</p> : null}
    </div>
  );
}
