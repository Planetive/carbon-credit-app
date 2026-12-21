import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { listCounterparties } from "@/api/portfolio";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganization } from "@/contexts/OrganizationContext";
import { FieldHint, FieldLabel } from "@/features/financing-register/FieldHint";
import { formatMoney, listFinancingOptions } from "@/features/financing-register/api";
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
import { allocationTotals } from "./allocationTotals";
import { coverageLabel, resolveAssessmentView, type AssessmentSection } from "./assessmentStages";
import { ClassificationPanel } from "./ClassificationPanel";
import { EvidenceDocumentRegister } from "./EvidenceDocumentRegister";
import { PGT_FIELD_HELP } from "./fieldHelp";
import { PgtLayout } from "./PgtLayout";
import { WizardActions, WizardFrame, type WizardSummary } from "./WizardFrame";
import { MssQuestions } from "./MssQuestions";
import { Questionnaire } from "./Questionnaire";
import { SavedFinancingPosition } from "./SavedFinancingPosition";
import { useEvidenceDocuments } from "./useEvidenceDocuments";
import { useWorkspaceReportingYear } from "./useFinancingPositions";
import { AMOUNT_BASIS_LABELS, objectiveLabel, workflowLabel } from "./rules";
import {
  OBJECTIVES,
  type AssessmentDetail,
  type AssessmentProgress,
  type CatalogueActivity,
  type CatalogueSummary,
  type RevisionRecord,
} from "./types";
import { buttonClass, cardClass, controlClass, inputClass, quietButtonClass } from "./ui";

type DraftLine = {
  key: string;
  entry_route: "listed_card" | "transversal_adaptation";
  activity_code: string;
  line_role: "whole_facility" | "component";
  allocation_share: string;
  allocation_amount: string;
  objectives: string[];
  wholeConfirmed: boolean;
  query: string;
};

const OBJECTIVE_HELP: Record<string, string> = {
  climate_change_mitigation: "Reducing or avoiding greenhouse gas emissions.",
  climate_change_adaptation: "Reducing climate-related risk or improving resilience.",
  sustainable_use_and_protection_of_water_resources: "Protecting water quality and using water sustainably.",
  protection_of_healthy_ecosystems_and_biodiversity: "Protecting ecosystems, habitats and species.",
  pollution_prevention_and_control: "Preventing or reducing pollution of air, water or land.",
  promotion_of_circular_economy: "Keeping materials in use and reducing waste.",
  sustainable_land_management: "Using land in a way that protects soil and long-term productivity.",
};

function lineStarted(line: DraftLine): boolean {
  return line.entry_route === "transversal_adaptation"
    || !!line.activity_code
    || line.line_role === "whole_facility"
    || !!line.allocation_share.trim()
    || !!line.allocation_amount.trim()
    || line.objectives.length > 0
    || line.wholeConfirmed;
}

function blankLine(): DraftLine {
  return {
    key: crypto.randomUUID(),
    entry_route: "listed_card",
    activity_code: "",
    line_role: "component",
    allocation_share: "",
    allocation_amount: "",
    objectives: [],
    wholeConfirmed: false,
    query: "",
  };
}

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The assessment could not be updated.";
}

export default function AssessmentWizard() {
  const { assessmentId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const view = resolveAssessmentView(params);
  const step = view.stage;
  const section = view.section;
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
  const [catalogueMeta, setCatalogueMeta] = useState<Pick<CatalogueSummary, "classification_local_pilot_enabled" | "indicative_classification_enabled"> | null>(null);
  const [progress, setProgress] = useState<AssessmentProgress | null>(null);
  const [revisions, setRevisions] = useState<RevisionRecord[]>([]);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [partyNames, setPartyNames] = useState<Record<string, string>>({});
  const [financingLookup, setFinancingLookup] = useState<{ orgId?: string; option: FinancingOption }>();
  const [activityId, setActivityId] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [questionCount, setQuestionCount] = useState(0);
  const [sectionProgress, setSectionProgress] = useState({ answered: 0, total: 0 });
  const [reviewTab, setReviewTab] = useState<"classification" | "evidence" | "history">("classification");
  const advanceAfterSave = useRef(false);
  const presetActivityApplied = useRef(false);
  const reportQuestionCount = useCallback((count: number) => setQuestionCount(count), []);
  const reportQuestionProgress = useCallback((progress: { answered: number; total: number }) => setSectionProgress(progress), []);
  const localPilotEnabled = pgtClassificationLocalPilotEnabled(catalogueMeta?.classification_local_pilot_enabled);
  const indicativeEnabled = catalogueMeta?.indicative_classification_enabled === true;
  const classificationExperienceEnabled = localPilotEnabled || indicativeEnabled;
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
    }).catch(() => undefined);
    return () => { active = false; };
  }, [financingKey, financingBorrower, orgId]);

  function go(next: number, nextSection: AssessmentSection = section) {
    const nextParams = new URLSearchParams(params);
    nextParams.set("stage", String(next));
    nextParams.set("section", nextSection);
    setParams(nextParams);
    setQuestionIndex(0);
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
      indicative_classification_enabled: cards.indicative_classification_enabled,
    });
    setProgress(counts);
    setRevisions([...history].sort((a, b) => b.revision_no - a.revision_no));
    setActivityId((current) => detail.activities.some((row) => row.id === current) ? current : detail.activities[0]?.id || "");
    return detail;
  }

  useEffect(() => {
    let cancelled = false;
    listCounterparties()
      .then((rows) => {
        if (!cancelled) setPartyNames(Object.fromEntries(rows.map((row) => [row.id, row.name])));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    reload()
      .catch((exc: unknown) => { if (!cancelled) setError(messageFrom(exc)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [assessmentId]);

  useEffect(() => {
    const preset = (params.get("activity_code") || "").trim();
    if (!preset || !assessment || catalogue.length === 0) return;
    if (assessment.activities.some((row) => row.activity_code === preset)) return;
    if (lines.some((line) => line.activity_code === preset)) return;
    if (!catalogue.some((item) => item.code === preset)) return;
    if (lines.length > 0 || presetActivityApplied.current) return;
    presetActivityApplied.current = true;
    setLines([{ ...blankLine(), activity_code: preset }]);
  }, [assessment, catalogue, lines, params]);

  async function onConflict() {
    setNotice("This draft was saved elsewhere. The page is showing the current version.");
    try { await reload(); } catch (exc) { setError(messageFrom(exc)); }
  }

  const evidenceDocs = useEvidenceDocuments({
    assessment,
    scope: currentOrganization?.id || "anonymous",
    enabled: !!assessment && step >= 2,
    onUpdated: (updated) => { setAssessment(updated); setError(""); },
    onStale: onConflict,
  });

  const boundAmount = assessment?.financing_context?.amount ?? null;
  const pendingLines = lines.map((line) => ({
    line_role: line.line_role,
    allocation_share: line.line_role === "whole_facility" && line.wholeConfirmed ? (line.allocation_share || "1") : (line.allocation_share.trim() || null),
    allocation_amount: line.line_role === "whole_facility" && line.wholeConfirmed ? (line.allocation_amount || boundAmount) : (line.allocation_amount.trim() || null),
  }));
  const totals = allocationTotals([
    ...(assessment?.activities || []).map((activity) => ({
      line_role: activity.line_role,
      allocation_share: activity.allocation_share,
      allocation_amount: activity.allocation_amount,
    })),
    ...pendingLines,
  ], boundAmount);

  function catalogueMatches(query: string, selectedCode: string) {
    const needle = query.trim().toLowerCase();
    const matches = !needle ? catalogue : catalogue.filter((item) =>
      item.code.toLowerCase().includes(needle)
      || item.title.toLowerCase().includes(needle)
      || item.sector.toLowerCase().includes(needle),
    );
    if (selectedCode && !matches.some((item) => item.code === selectedCode)) {
      const selected = catalogue.find((item) => item.code === selectedCode);
      return selected ? [selected, ...matches] : matches;
    }
    return matches;
  }

  async function saveActivities(event: FormEvent) {
    event.preventDefault();
    if (!assessment) return;
    setError("");
    const prepared = lines.filter(lineStarted);
    if (prepared.length === 0) {
      if (assessment.activities.length > 0) return;
      setError("Add an activity before saving.");
      return;
    }
    if (totals.conflict) {
      setError(totals.conflict);
      return;
    }
    for (const line of prepared) {
      if (line.entry_route === "listed_card" && !line.activity_code) {
        setError("Select a listed activity, or remove that line.");
        return;
      }
      if (line.line_role === "whole_facility" && !line.wholeConfirmed) {
        setError("Confirm the whole-facility allocation before saving.");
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
          allocation_share: line.line_role === "whole_facility" && line.wholeConfirmed
            ? (line.allocation_share.trim() || "1")
            : (line.allocation_share.trim() === "" ? null : line.allocation_share.trim()),
          allocation_amount: line.line_role === "whole_facility" && line.wholeConfirmed
            ? (line.allocation_amount.trim() || boundAmount)
            : (line.allocation_amount.trim() === "" ? null : line.allocation_amount.trim()),
          objectives: line.objectives,
        })),
      });
      setLines([]);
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
      await recordApproval(assessment.id, revision.id, { expected_lock_version: assessment.lock_version, decision });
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

  const selectedActivity = assessment.activities.find((row) => row.id === activityId) || assessment.activities[0] || null;
  const questionnaireComplete = !!progress
    && assessment.activities.length > 0
    && progress.activities.every((row) => row.unanswered === 0)
    && progress.mss.unanswered === 0;
  const answeredCount = progress
    ? progress.activities.reduce((sum, row) => sum + row.answered, 0) + progress.mss.answered
    : 0;
  const openCount = progress
    ? progress.activities.reduce((sum, row) => sum + row.unanswered, 0) + progress.mss.unanswered
    : 0;
  const pendingEvidenceCount = progress
    ? progress.activities.reduce((sum, row) => sum + row.pending_evidence, 0) + progress.mss.pending_evidence
    : 0;
  const linkedDocuments = evidenceDocs.links.data?.length ?? 0;
  const summary: WizardSummary = {
    counterparty: partyNames[assessment.counterparty_id] || assessment.counterparty_id,
    financing: financingName || "Financing reference on file",
    activities: assessment.activities.length,
    period: `${formatDay(assessment.period_start)} – ${formatDay(assessment.period_end)}`,
    methodology: assessment.methodology_version,
    workflow: workflowLabel(assessment.status),
    amount: boundAmount == null ? "Not recorded" : formatMoney(boundAmount, assessment.currency),
    reportingYear: String(assessment.reporting_year),
  };
  const reviewActivity = assessment.activities.map((activity) => {
    const match = catalogue.find((item) => item.code === activity.activity_code);
    return match?.title || activity.activity_code || "Transversal adaptation";
  }).join(", ") || "No economic activity recorded";
  const questionTotal = answeredCount + openCount;
  const completionPercent = questionTotal ? Math.round((answeredCount / questionTotal) * 100) : 0;

  return (
    <WizardFrame
      step={step}
      onStep={(next) => go(next)}
      summary={summary}
      completed={[
        true,
        assessment.activities.length > 0,
        questionnaireComplete,
        false,
      ]}
    >
      <section className={`${cardClass} p-6`}>
        {notice ? <p className="mb-3 rounded-lg border border-[#D5E4DE] bg-[#F7FCFA] px-3 py-2 text-[13px] text-[#0F6E56]">{notice}</p> : null}
        {error ? <p className="mb-3 rounded-lg border border-[#F0D2D2] bg-[#FDF7F7] px-3 py-2 text-[13px] text-[#7A3030]" role="alert">{error}</p> : null}

        {step === 1 ? (
          <div>
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">Financing</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div><FieldLabel label="Borrower" /><input className={controlClass} value={summary.counterparty} disabled /></div>
              <div><FieldLabel label="Financing facility" hint={PGT_FIELD_HELP.financingFacility} /><input className={controlClass} value={financingName || "Financing reference on file"} disabled /></div>
              <div><FieldLabel label="Reporting year" /><input className={controlClass} value={String(assessment.reporting_year)} disabled /><span className="mt-1 block text-[13px] text-[#64748B]">Workspace year: {workspaceYear}{assessment.reporting_year !== workspaceYear ? " (assessment year differs from workspace year)" : ""}.</span></div>
              <div><FieldLabel label="Currency" /><input className={controlClass} value={assessment.currency} disabled /></div>
              <details className="md:col-span-2"><summary className="cursor-pointer text-[13px] font-semibold text-[#0F6E56]">Advanced settings: reporting period</summary><div className="mt-3 grid gap-4 md:grid-cols-2"><div><FieldLabel label="Period start" /><input className={controlClass} value={assessment.period_start.slice(0, 10)} disabled /></div><div><FieldLabel label="Period end" /><input className={controlClass} value={assessment.period_end.slice(0, 10)} disabled /></div></div></details>
              <div className="md:col-span-2"><FieldLabel label="Amount basis" hint={PGT_FIELD_HELP.amountBasis} /><input className={controlClass} value={AMOUNT_BASIS_LABELS[assessment.amount_basis] || assessment.amount_basis} disabled /></div>
            </div>
            <SavedFinancingPosition
              key={`${currentOrganization?.id}/${assessment.id}`}
              assessment={assessment}
              option={currentOption}
              canEdit={canEdit}
              onRefresh={reload}
              onContinue={() => go(2)}
              onUpdated={(updated) => {
                setAssessment(updated);
                setError("");
                setNotice(updated.financing_context?.snapshot_id ? "Loan balance confirmed." : "Loan balance cleared.");
                listRevisions(updated.id).then(setRevisions).catch((exc: unknown) => setError(messageFrom(exc)));
              }}
            />
          </div>
        ) : null}

        {step === 2 ? (
          <section className="space-y-4">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">Activities</h2>
            {assessment.activities.length === 0 ? <p className="text-sm text-slate-600">No activities have been added.</p> : (
              <ul className="space-y-2 text-sm text-slate-700">
                {assessment.activities.map((activity) => {
                  const card = catalogue.find((item) => item.code === activity.activity_code);
                  return (
                    <li key={activity.id} className="rounded-lg border border-[#E6EBE8] p-3">
                      <p className="font-semibold text-[#10221C]">{activity.entry_route === "transversal_adaptation" ? "Transversal adaptation" : `${activity.activity_code} · ${card?.title || "Listed activity"}`}</p>
                      <p>{coverageLabel(activity.line_role)}{activity.allocation_share == null ? " · share not recorded" : ` · share ${activity.allocation_share}`}{activity.allocation_amount == null ? "" : ` · ${formatMoney(activity.allocation_amount, assessment.currency)}`}</p>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="rounded-lg bg-[#F7FCFA] p-3 text-[13px] text-[#31433E]">
              <p>Total allocated financing: {totals.allocated == null ? "Not recorded" : formatMoney(totals.allocated, assessment.currency)}</p>
              <p>Remaining unallocated financing: {totals.remaining == null ? "Not recorded" : formatMoney(totals.remaining, assessment.currency)}</p>
              {totals.conflict ? <p className="mt-1 text-[#7A3030]">{totals.conflict}</p> : null}
            </div>
            <form id="pgt-activity-form" className="space-y-4" onSubmit={saveActivities}>
              {lines.map((line) => {
                const card = catalogue.find((item) => item.code === line.activity_code);
                return (
                  <div key={line.key} className="grid gap-3 rounded-lg border border-[#EEF2F1] p-4 md:grid-cols-2">
                    <div>
                      <FieldLabel label="Pathway" />
                      <select className={inputClass} value={line.entry_route} onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, entry_route: event.target.value as DraftLine["entry_route"], activity_code: "" } : item))}>
                        <option value="listed_card">Listed activity</option>
                        <option value="transversal_adaptation">Transversal adaptation</option>
                      </select>
                      <p className="mt-1 flex items-center gap-1 text-[12px] text-[#64748B]">
                        <FieldHint label={line.entry_route === "listed_card" ? "Listed activity" : "Transversal adaptation"} text={line.entry_route === "listed_card" ? PGT_FIELD_HELP.listedActivity : PGT_FIELD_HELP.transversalAdaptation} />
                        {line.entry_route === "listed_card" ? "Listed activity" : "Transversal adaptation"}
                      </p>
                    </div>
                    <div>
                      <FieldLabel label="Economic activity" hint={PGT_FIELD_HELP.economicActivity} />
                      <input className={`${inputClass} mb-2`} value={line.query} onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, query: event.target.value } : item))} placeholder="Search by sector, code or title" disabled={line.entry_route !== "listed_card"} />
                      <select className={inputClass} value={line.activity_code} disabled={line.entry_route !== "listed_card"} onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, activity_code: event.target.value } : item))}>
                        <option value="">{line.entry_route === "listed_card" ? "Select a listed activity" : "Not used for transversal adaptation"}</option>
                        {catalogueMatches(line.query, line.activity_code).map((item) => <option key={item.id} value={item.code}>{item.sector} · {item.code} — {item.title}</option>)}
                      </select>
                    </div>
                    {card ? (
                      <div className="md:col-span-2 rounded-lg bg-[#F7FCFA] p-3 text-[13px] leading-6 text-[#334155]">
                        <p>{card.description || "No catalogue description was returned."}</p>
                        <p className="mt-1">Pathway: {objectiveLabel(card.pathway)}{card.pages.length ? ` · pages ${card.pages.join(", ")}` : ""}</p>
                      </div>
                    ) : null}
                    <div>
                      <FieldLabel label="Activity coverage" hint={line.line_role === "whole_facility" ? PGT_FIELD_HELP.wholeFacility : PGT_FIELD_HELP.partOfFacility} />
                      {line.line_role === "component" ? (
                        <p className="mb-2 flex items-center gap-1 text-[12px] text-[#64748B]">
                          <FieldHint label="Component" text={PGT_FIELD_HELP.component} />
                          Component
                        </p>
                      ) : null}
                      <select className={inputClass} value={line.line_role} onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, line_role: event.target.value as DraftLine["line_role"], wholeConfirmed: false } : item))}>
                        <option value="whole_facility">Whole facility</option>
                        <option value="component">Part of facility</option>
                      </select>
                    </div>
                    {line.line_role === "whole_facility" ? (
                      <div className="md:col-span-2">
                        <p className="text-[14px] text-[#31433E]">Applicable financing amount: {boundAmount == null ? "Not recorded" : formatMoney(boundAmount, assessment.currency)}</p>
                        <label className="mt-2 flex items-start gap-2 text-[14px]">
                          <input type="checkbox" checked={line.wholeConfirmed} onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, wholeConfirmed: event.target.checked, allocation_share: event.target.checked ? "1" : "", allocation_amount: event.target.checked && boundAmount ? boundAmount : "" } : item))} />
                          Confirm that this activity covers the whole facility.
                        </label>
                      </div>
                    ) : (
                      <>
                        <div>
                          <FieldLabel label="Allocation share" hint={PGT_FIELD_HELP.allocationShare} />
                          <input className={inputClass} value={line.allocation_share} placeholder="Leave blank if unknown" onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, allocation_share: event.target.value } : item))} />
                        </div>
                        <div>
                          <FieldLabel label="Allocation amount" hint={PGT_FIELD_HELP.allocationAmount} />
                          <input className={inputClass} value={line.allocation_amount} placeholder="Leave blank if unknown" onChange={(event) => setLines(lines.map((item) => item.key === line.key ? { ...item, allocation_amount: event.target.value } : item))} />
                        </div>
                      </>
                    )}
                    <fieldset className="md:col-span-2">
                      <legend className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                        Environmental objectives
                        <FieldHint label="Environmental objective" text={PGT_FIELD_HELP.environmentalObjective} />
                      </legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {OBJECTIVES.map((objective) => (
                          <label key={objective} className="flex items-start gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={line.objectives.includes(objective)}
                              onChange={(event) => {
                                const objectives = event.target.checked ? [...line.objectives, objective] : line.objectives.filter((item) => item !== objective);
                                setLines(lines.map((item) => item.key === line.key ? { ...item, objectives } : item));
                              }}
                            />
                            <span>
                              {objectiveLabel(objective)}
                              <span className="mt-0.5 block text-[12px] text-[#64748B]">{OBJECTIVE_HELP[objective]}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <button className={quietButtonClass} type="button" onClick={() => setLines(lines.filter((item) => item.key !== line.key))}>Remove activity</button>
                  </div>
                );
              })}
              <button className={quietButtonClass} type="button" onClick={() => setLines([...lines, blankLine()])}>Add Activity</button>
            </form>
            {classificationExperienceEnabled && assessment.activities.length > 0 ? (
              <div className="space-y-4">
                <p className="text-[13px] leading-5 text-[#64748B]">Eligibility for classification is recorded separately from activity selection.</p>
                {assessment.activities.map((activity) => (
                  <ActivityEligibilityForm
                    key={`elig-${activity.id}`}
                    assessmentId={assessment.id}
                    activityId={activity.id}
                    activityLabel={activity.activity_code || "Transversal adaptation"}
                    lockVersion={assessment.lock_version}
                    canEdit={canEdit}
                    canApprove={canApprove}
                    documentOptions={(evidenceDocs.documents.data || []).map((doc) => ({ id: doc.id, label: `${doc.original_filename} · ${doc.review_status}` }))}
                    onSaved={() => { reload().catch((exc: unknown) => setError(messageFrom(exc))); }}
                    onConflict={() => { onConflict().catch((exc: unknown) => setError(messageFrom(exc))); }}
                  />
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {step === 3 ? (
          <section className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {([
                ["tsc", "Technical Criteria (TSC)", PGT_FIELD_HELP.tsc],
                ["dnsh", "Environmental Safeguards (DNSH)", PGT_FIELD_HELP.dnsh],
                ["mss", "Social Safeguards (MSS)", PGT_FIELD_HELP.mss],
              ] as const).map(([value, label, hint]) => (
                <button
                  key={value}
                  type="button"
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-[13px] font-semibold ${section === value ? "border-[#0F6E56] bg-[#E8F7F0] text-[#0F6E56]" : "border-[#E6EBE8] text-[#334155]"}`}
                  onClick={() => go(3, value)}
                >
                  {label}
                  <FieldHint label={label} text={hint} />
                </button>
              ))}
            </div>
            <p className="text-[13px] text-[#64748B]">
              Completion is not compliance. This section: {sectionProgress.answered} of {sectionProgress.total} answered.
              {progress ? ` Safeguards file: ${progress.mss.answered} stored.` : ""}
            </p>
            {section !== "mss" ? (
              assessment.activities.length === 0 ? <p className="text-sm text-slate-600">Add an activity before opening the questionnaire.</p> : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {assessment.activities.map((activity) => (
                      <button key={activity.id} type="button" className={`rounded-lg border px-3 py-2 text-[13px] font-semibold ${selectedActivity?.id === activity.id ? "border-[#0F6E56] bg-[#E8F7F0] text-[#0F6E56]" : "border-[#E6EBE8]"}`} onClick={() => { setActivityId(activity.id); setQuestionIndex(0); }}>
                        {activity.activity_code || "Transversal adaptation"}
                        {progress?.activities.find((row) => row.assessment_activity_id === activity.id)
                          ? ` · ${progress.activities.find((row) => row.assessment_activity_id === activity.id)?.answered || 0} answered`
                          : ""}
                      </button>
                    ))}
                  </div>
                  {selectedActivity ? (
                    <>
                      {section === "tsc" ? <ActivitySourceHint activityCode={selectedActivity.activity_code} /> : null}
                      {section === "tsc" && classificationExperienceEnabled ? (
                        <ActivityMeasurementForm
                          assessmentId={assessment.id}
                          activityId={selectedActivity.id}
                          activityCode={selectedActivity.activity_code}
                          lockVersion={assessment.lock_version}
                          canEdit={canEdit}
                          canApprove={canApprove}
                          periodStart={assessment.period_start}
                          periodEnd={assessment.period_end}
                          documentOptions={(evidenceDocs.documents.data || []).map((doc) => ({ id: doc.id, label: `${doc.original_filename} · ${doc.review_status}` }))}
                          onSaved={() => { reload().catch((exc: unknown) => setError(messageFrom(exc))); }}
                          onConflict={() => { onConflict().catch((exc: unknown) => setError(messageFrom(exc))); }}
                        />
                      ) : null}
                      <Questionnaire
                        assessmentId={assessment.id}
                        activityId={selectedActivity.id}
                        activityLabel={selectedActivity.activity_code || "transversal adaptation"}
                        lockVersion={assessment.lock_version}
                        layers={section === "tsc" ? ["screening"] : ["generic_dnsh", "specific_dnsh"]}
                        canEdit={canEdit}
                        evidence={evidenceDocs}
                        counterpartyId={assessment.counterparty_id}
                        focused
                        questionIndex={questionIndex}
                        onQuestionCount={reportQuestionCount}
                        onQuestionProgress={reportQuestionProgress}
                        onSaved={() => {
                          reload().catch((exc: unknown) => setError(messageFrom(exc)));
                          if (advanceAfterSave.current) {
                            advanceAfterSave.current = false;
                            setQuestionIndex((value) => Math.min(value + 1, Math.max(questionCount - 1, 0)));
                          }
                        }}
                        onSaveFailed={() => { advanceAfterSave.current = false; }}
                        onConflict={() => { advanceAfterSave.current = false; onConflict().catch((exc: unknown) => setError(messageFrom(exc))); }}
                      />
                    </>
                  ) : null}
                </>
              )
            ) : (
              <MssQuestions
                counterpartyId={assessment.counterparty_id}
                methodologyVersion={assessment.methodology_version}
                canEdit={canEdit}
                evidence={evidenceDocs}
                focused
                questionIndex={questionIndex}
                onQuestionCount={reportQuestionCount}
                onQuestionProgress={reportQuestionProgress}
                onFile={() => undefined}
                onSaved={() => {
                  reload().catch((exc: unknown) => setError(messageFrom(exc)));
                  if (advanceAfterSave.current) {
                    advanceAfterSave.current = false;
                    setQuestionIndex((value) => Math.min(value + 1, Math.max(questionCount - 1, 0)));
                  }
                }}
                onSaveFailed={() => { advanceAfterSave.current = false; }}
                onConflict={() => { advanceAfterSave.current = false; onConflict().catch((exc: unknown) => setError(messageFrom(exc))); }}
              />
            )}
          </section>
        ) : null}

        {step === 4 ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">Review & Approval</h2>
              <div className="flex gap-2">
                <button type="button" className={quietButtonClass} onClick={() => { exportAssessmentReport(assessmentId, "pdf").catch((exc: unknown) => setError(messageFrom(exc))); }}>Export PDF</button>
                <button type="button" className={quietButtonClass} onClick={() => { exportAssessmentReport(assessmentId, "xlsx").catch((exc: unknown) => setError(messageFrom(exc))); }}>Export Excel</button>
              </div>
            </div>

            <dl className="grid gap-px overflow-hidden rounded-xl border border-[#DDE8E3] bg-[#DDE8E3] sm:grid-cols-2 xl:grid-cols-6">
              {[
                ["Borrower", summary.counterparty],
                ["Facility reference", summary.financing],
                ["Outstanding financing", summary.amount],
                ["Economic activity", reviewActivity],
                ["Reporting year", String(assessment.reporting_year)],
                ["Workflow status", summary.workflow],
              ].map(([label, value]) => <div key={label} className="min-w-0 bg-white px-3 py-3">
                <dt className="text-[11px] font-medium text-[#64748B]">{label}</dt>
                <dd className="mt-1 truncate text-[13px] font-semibold text-[#10221C]" title={value}>{value}</dd>
              </div>)}
            </dl>

            <div role="tablist" aria-label="Assessment review sections" className="flex flex-wrap gap-1 border-b border-[#DDE8E3]">
              {([
                ["classification", "Classification"],
                ["evidence", "Evidence & Documents"],
                ["history", "Review History"],
              ] as const).map(([tab, label]) => <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={reviewTab === tab}
                className={`border-b-2 px-3 py-2.5 text-[13px] font-semibold ${reviewTab === tab ? "border-[#0F6E56] text-[#0F6E56]" : "border-transparent text-[#64748B] hover:text-[#10221C]"}`}
                onClick={() => setReviewTab(tab)}
              >
                {label}{tab === "evidence" ? <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] ${pendingEvidenceCount ? "bg-[#FBF1DF] text-[#945B11]" : "bg-[#F4F7F6] text-[#64748B]"}`}>{pendingEvidenceCount}</span> : null}
              </button>)}
            </div>

            {reviewTab === "classification" ? <div role="tabpanel" className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E6EBE8] bg-white p-3">
                  <p className="text-[12px] text-[#64748B]">Questionnaire completion</p>
                  <p className="mt-1 text-[18px] font-bold text-[#10221C]">{progress ? `${answeredCount} / ${questionTotal}` : "—"}</p>
                  <div className="mt-2 h-1.5 rounded-full bg-[#E7F0EC]"><div className="h-1.5 rounded-full bg-[#1D9E75]" style={{ width: `${progress ? completionPercent : 0}%` }} /></div>
                  <p className="mt-1 text-[11px] text-[#64748B]">{progress ? `${completionPercent}% answered · completion is not compliance` : "Progress unavailable"}</p>
                </div>
                <div className="rounded-xl border border-[#E6EBE8] bg-white p-3">
                  <p className="text-[12px] text-[#64748B]">Pending evidence</p>
                  <p className="mt-1 text-[18px] font-bold text-[#945B11]">{progress ? pendingEvidenceCount : "—"}</p>
                  <p className="mt-1 text-[11px] text-[#64748B]">Responses still need supporting evidence</p>
                </div>
                <div className="rounded-xl border border-[#E6EBE8] bg-white p-3">
                  <p className="text-[12px] text-[#64748B]">Supporting documents</p>
                  <p className="mt-1 text-[18px] font-bold text-[#10221C]">{linkedDocuments}</p>
                  <p className="mt-1 text-[11px] text-[#64748B]">Linked to this assessment</p>
                </div>
              </div>
              <ClassificationPanel
                assessment={assessment}
                revisions={revisions}
                membership={membership}
                localPilotEnabled={localPilotEnabled}
                indicativeEnabled={indicativeEnabled}
                onAssessmentRefresh={async () => { await reload(); }}
                onOpenRequirement={(targetActivityId, requirementId) => {
                  const key = requirementId.toLowerCase();
                  const targetSection: AssessmentSection = /mss|social|safeguard/.test(key) ? "mss" : /dnsh|environment|water|pollution|biodiversity|circular/.test(key) ? "dnsh" : "tsc";
                  setActivityId(targetActivityId);
                  go(3, targetSection);
                }}
              />
            </div> : null}

            {reviewTab === "evidence" ? <div role="tabpanel" className="space-y-4">
              <div className="rounded-xl border border-[#E6EBE8] bg-white p-4">
                <h3 className="text-[14px] font-semibold text-[#10221C]">Pending evidence requirements</h3>
                <p className="mt-1 text-[13px] text-[#64748B]">{progress ? (pendingEvidenceCount ? `${pendingEvidenceCount} questionnaire responses are waiting for supporting evidence.` : "No questionnaire responses are waiting for supporting evidence.") : "Evidence requirement status is unavailable."}</p>
                {progress && pendingEvidenceCount > 0 ? <ul className="mt-3 divide-y divide-[#E7F0EC]">
                  {progress.activities.filter((item) => item.pending_evidence > 0).map((item) => {
                    const activity = assessment.activities.find((row) => row.id === item.assessment_activity_id);
                    const title = catalogue.find((row) => row.code === item.activity_code)?.title || item.activity_code || "Economic activity";
                    return <li key={item.assessment_activity_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
                      <span>{title} · {item.pending_evidence} pending</span>
                      <button type="button" className="font-semibold text-[#0F6E56] hover:underline" onClick={() => { if (activity) setActivityId(activity.id); go(3, "tsc"); }}>Review activity questions →</button>
                    </li>;
                  })}
                  {progress.mss.pending_evidence > 0 ? <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
                    <span>Entity-wide social safeguards · {progress.mss.pending_evidence} pending</span>
                    <button type="button" className="font-semibold text-[#0F6E56] hover:underline" onClick={() => go(3, "mss")}>Review safeguards questions →</button>
                  </li> : null}
                </ul> : null}
              </div>
              <EvidenceDocumentRegister
                assessment={assessment}
                scope={currentOrganization?.id || "anonymous"}
                evidence={evidenceDocs}
                canEdit={canEdit}
                canApprove={canApprove}
                userId={membership.userId}
              />
            </div> : null}

            {reviewTab === "history" ? <div role="tabpanel" className="space-y-4">
              <ClassificationPanel
                view="history"
                assessment={assessment}
                revisions={revisions}
                membership={membership}
                localPilotEnabled={localPilotEnabled}
                indicativeEnabled={indicativeEnabled}
                onAssessmentRefresh={async () => { await reload(); }}
              />
              <section className={`${cardClass} space-y-3 p-5`}>
                <h3 className="text-[16px] font-bold text-[#10221C]">Assessment revisions & approvals</h3>
                {revisions.length === 0 ? <p className="text-[13px] text-[#64748B]">No saved revisions are available.</p> : <ul className="divide-y divide-[#E7F0EC]">
                  {revisions.map((revision) => {
                    const allowed = canApproveRevision(membership, revision.created_by) && !revision.approval;
                    const revisionActivities = Array.isArray(revision.snapshot.activities) ? revision.snapshot.activities as Array<Record<string, unknown>> : [];
                    return <li key={revision.id} className="py-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#10221C]">Revision {revision.revision_no}</p>
                          <p className="mt-1 text-[12px] text-[#64748B]">Saved {formatWhen(revision.created_at)} · prepared by {revision.created_by || "Unknown user"}</p>
                          {revision.approval ? <p className="mt-1 text-[12px] text-[#475569]">{revision.approval.decision === "recorded" ? "Review recorded" : "Returned for revision"} by {revision.approval.approved_by}</p> : <p className="mt-1 text-[12px] text-[#64748B]">No review decision recorded</p>}
                        </div>
                        {allowed ? <div className="flex gap-2">
                          <button className={buttonClass} type="button" onClick={() => { approve(revision, "recorded").catch((exc: unknown) => setError(messageFrom(exc))); }}>Record review</button>
                          <button className={quietButtonClass} type="button" onClick={() => { approve(revision, "returned").catch((exc: unknown) => setError(messageFrom(exc))); }}>Return</button>
                        </div> : null}
                      </div>
                      <details className="mt-2 text-[12px] text-[#64748B]">
                        <summary className="w-fit cursor-pointer font-semibold text-[#22634E]">Open recorded revision</summary>
                        <div className="mt-2 rounded-lg bg-[#F7FCFA] p-3">
                          <p>Reporting year {String(revision.snapshot.reporting_year ?? "not recorded")}</p>
                          <ul className="mt-2 space-y-1">{revisionActivities.map((activity, index) => <li key={index}>Activity {index + 1}: {String(activity.activity_code || "Transversal adaptation")} · {String(activity.line_role || "Scope not recorded")}{activity.objectives && Array.isArray(activity.objectives) ? ` · ${activity.objectives.length} objectives` : ""}</li>)}</ul>
                          <details className="mt-3"><summary className="w-fit cursor-pointer font-semibold text-[#22634E]">Technical Details</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(revision.snapshot, null, 2)}</pre></details>
                        </div>
                      </details>
                    </li>;
                  })}
                </ul>}
              </section>
            </div> : null}
          </section>
        ) : null}

        <WizardActions
          onBack={() => {
            if (step === 3 && questionIndex > 0) {
              setQuestionIndex((value) => value - 1);
              return;
            }
            go(step - 1);
          }}
          backLabel={step === 3 ? "Previous" : "Back"}
          backDisabled={step === 1 && questionIndex === 0}
          saveType={step === 2 ? "submit" : step === 3 ? "submit" : "button"}
          saveForm={step === 2 ? "pgt-activity-form" : step === 3 ? "pgt-question-form" : undefined}
          showSave={step === 2 || step === 3}
          saveDisabled={!canEdit}
          saveLabel={step === 3 ? "Save & Next" : "Save draft"}
          onSave={() => {
            if (step === 3) advanceAfterSave.current = true;
          }}
          onContinue={() => {
            if (step === 2) {
              if (lines.some(lineStarted)) {
                setError("Save the activity before continuing.");
                return;
              }
              if (assessment.activities.length === 0) {
                setError("Add an activity before continuing.");
                return;
              }
              go(3);
              return;
            }
            if (step === 3 && questionIndex < questionCount - 1) {
              setQuestionIndex((value) => value + 1);
              return;
            }
            if (step === 3 && section === "tsc") {
              go(3, "dnsh");
              return;
            }
            if (step === 3 && section === "dnsh") {
              go(3, "mss");
              return;
            }
            if (step < 4) go(step + 1);
          }}
          continueLabel={step === 3 ? "Next question" : step === 1 ? "Continue to activities" : "Continue"}
          continueDisabled={step === 4}
          showContinue={step < 4 && step !== 1}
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
