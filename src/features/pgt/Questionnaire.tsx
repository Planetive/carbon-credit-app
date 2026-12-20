import { FormEvent, useEffect, useRef, useState } from "react";
import { getRequirements, isStaleDraft, listResponses, saveResponse } from "./api";
import { flattenQuestions, inferredAnswerType, plainRequirementExplanation } from "./answerControls";
import { PGT_FIELD_HELP } from "./fieldHelp";
import { RequirementEvidence } from "./RequirementEvidence";
import { allowedResponseStates, layerTitle, LOGIC_LABELS, nodesForLayer, requirementMarks, STATE_LABELS } from "./rules";
import { ANSWER_TYPES, type RequirementNode, type ResponseState, type SavedResponse } from "./types";
import { buttonClass, inputClass, labelClass } from "./ui";
import type { EvidenceDocuments } from "./useEvidenceDocuments";

function booleanFrom(value: FormDataEntryValue | null): boolean | null {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The questionnaire could not be saved.";
}

export function Questionnaire({
  assessmentId,
  activityId,
  activityLabel,
  lockVersion,
  layers,
  canEdit,
  evidence,
  counterpartyId,
  onSaved,
  onConflict,
  onSaveFailed,
  focused = false,
  questionIndex = 0,
  onQuestionCount,
  onQuestionProgress,
}: {
  assessmentId: string;
  activityId: string;
  activityLabel: string;
  lockVersion: number;
  layers: string[];
  canEdit: boolean;
  evidence: EvidenceDocuments;
  counterpartyId: string;
  onSaved: () => void;
  onConflict: () => void;
  onSaveFailed?: () => void;
  focused?: boolean;
  questionIndex?: number;
  onQuestionCount?: (count: number) => void;
  onQuestionProgress?: (progress: { answered: number; total: number }) => void;
}) {
  const [nodes, setNodes] = useState<RequirementNode[]>([]);
  const [saved, setSaved] = useState<Record<string, SavedResponse>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([getRequirements(assessmentId, activityId), listResponses(assessmentId, activityId)])
      .then(([tree, responses]) => {
        if (cancelled) return;
        setNodes(tree.requirements);
        setSaved(Object.fromEntries(responses.map((row) => [row.requirement_id, row])));
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [assessmentId, activityId, lockVersion]);

  const visible = layers.flatMap((layer) => nodesForLayer(nodes, layer));
  const groups = groupByLayer(visible);
  const questions = flattenQuestions(visible);

  const progressKey = questions.map((question) => `${question.id}:${saved[question.id] ? "1" : "0"}`).join("|");

  useEffect(() => {
    onQuestionCount?.(questions.length);
    onQuestionProgress?.({
      answered: questions.filter((question) => saved[question.id]).length,
      total: questions.length,
    });
  }, [progressKey, questions.length, onQuestionCount, onQuestionProgress]);

  async function onAnswer(event: FormEvent<HTMLFormElement>, node: RequirementNode) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const answerType = String(form.get("answer_type"));
    const numeric = String(form.get("numeric_value") || "").trim();
    try {
      const row = await saveResponse(assessmentId, activityId, {
        expected_lock_version: lockVersion,
        requirement_id: node.id,
        answer_type: answerType,
        state: String(form.get("state")),
        numeric_value: answerType === "numeric" && numeric ? numeric : null,
        unit: String(form.get("unit") || "") || null,
        boolean_value: answerType === "boolean" ? booleanFrom(form.get("boolean_value")) : null,
        text_value: String(form.get("text_value") || "") || null,
        selection_value: String(form.get("selection_value") || "") || null,
        // Preserve any legacy metadata reference. New files use requirement document links.
        document_ref: saved[node.id]?.document_ref ?? null,
      });
      setSaved((current) => ({ ...current, [row.requirement_id]: row }));
      setError("");
      onSaved();
    } catch (exc) {
      if (isStaleDraft(exc)) onConflict();
      else setError(messageFrom(exc));
      onSaveFailed?.();
      throw exc;
    }
  }

  if (loading) return <p className="text-[13px] text-[#64748B]">Loading {activityLabel}…</p>;
  if (visible.length === 0 && !error) {
    return <p className="text-[13px] text-[#64748B]">No {layers.map(layerTitle).join(" or ")} requirements were returned for {activityLabel}.</p>;
  }

  if (focused) {
    const node = questions[Math.min(questionIndex, Math.max(questions.length - 1, 0))];
    return (
      <div className="space-y-4">
        {error ? <p className="rounded-lg border border-[#F0D2D2] bg-[#FDF7F7] px-3 py-2 text-[13px] text-[#7A3030]" role="alert">{error}</p> : null}
        <p className="text-[13px] text-[#64748B]">Question {questions.length ? Math.min(questionIndex, questions.length - 1) + 1 : 0} of {questions.length}</p>
        {node ? (
          <RequirementCard
            node={node}
            saved={saved}
            canEdit={canEdit}
            evidence={evidence}
            counterpartyId={counterpartyId}
            assessmentActivityId={activityId}
            onAnswer={onAnswer}
            hideChildren
          />
        ) : (
          <p className="text-[13px] text-[#64748B]">No questions were returned for this section.</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error ? <p className="rounded-lg border border-[#F0D2D2] bg-[#FDF7F7] px-3 py-2 text-[13px] text-[#7A3030]" role="alert">{error}</p> : null}
      {groups.map((group) => (
        <section key={group.layer} className="space-y-3">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#1D9E75]">{layerTitle(group.layer)}</h3>
          {group.nodes.map((node) => (
            <RequirementCard
              key={node.id}
              node={node}
              saved={saved}
              canEdit={canEdit}
              evidence={evidence}
              counterpartyId={counterpartyId}
              assessmentActivityId={activityId}
              onAnswer={onAnswer}
            />
          ))}
        </section>
      ))}
    </div>
  );
}

function groupByLayer(nodes: RequirementNode[]): { layer: string; nodes: RequirementNode[] }[] {
  const groups: { layer: string; nodes: RequirementNode[] }[] = [];
  for (const node of nodes) {
    const last = groups[groups.length - 1];
    if (last && last.layer === node.layer) last.nodes.push(node);
    else groups.push({ layer: node.layer, nodes: [node] });
  }
  return groups;
}

export function RequirementCard({
  node,
  saved,
  canEdit,
  onAnswer,
  evidence,
  counterpartyId,
  assessmentActivityId,
  mssFileId,
  hideChildren = false,
}: {
  node: RequirementNode;
  saved: Record<string, SavedResponse>;
  canEdit: boolean;
  onAnswer: (event: FormEvent<HTMLFormElement>, node: RequirementNode) => void | Promise<void>;
  evidence?: EvidenceDocuments;
  counterpartyId?: string;
  assessmentActivityId?: string;
  mssFileId?: string;
  hideChildren?: boolean;
}) {
  const response = saved[node.id];
  const marks = requirementMarks(node);
  const section = node.children.length > 0 && !node.counts_as_question;
  if (section) {
    return (
      <section className="space-y-3 rounded-lg border border-[#E6EBE8] p-4">
        <header>
          <MarkList marks={marks} />
          <h4 className="text-[16px] font-bold leading-6 text-[#10221C]">{node.text || "Requirement group"}</h4>
          <RequirementMeta node={node} />
        </header>
        <div className="space-y-3">
          {node.children.map((child) => (
            <RequirementCard
              key={child.id}
              node={child}
              saved={saved}
              canEdit={canEdit}
              onAnswer={onAnswer}
              evidence={evidence}
              counterpartyId={counterpartyId}
              assessmentActivityId={assessmentActivityId}
              mssFileId={mssFileId}
            />
          ))}
        </div>
      </section>
    );
  }
  return (
    <article className="rounded-lg border border-[#E6EBE8] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <MarkList marks={marks} />
        {response ? <span className="text-[11px] font-medium text-[#0F6E56]">Stored · {STATE_LABELS[response.state] || response.state}</span> : <span className="text-[11px] font-medium text-[#64748B]">Missing response</span>}
      </div>
      <p className="mt-2 text-[13px] leading-6 text-[#5C6B66]">{plainRequirementExplanation(node)}</p>
      <p className="mt-2 text-[14px] font-medium leading-6 text-[#14221F]">{node.text || "No requirement text was returned."}</p>
      <RequirementMeta node={node} />
      {node.counts_as_question ? (
        <ResponseForm
          key={`${node.id}-${response?.id || "new"}-${response?.state || ""}`}
          node={node}
          response={response}
          canEdit={canEdit}
          onAnswer={onAnswer}
        />
      ) : null}
      {node.counts_as_question && evidence && counterpartyId && (assessmentActivityId || mssFileId) ? (
        <RequirementEvidence
          evidence={evidence}
          counterpartyId={counterpartyId}
          canEdit={canEdit}
          legacyReference={response?.document_ref}
          target={assessmentActivityId
            ? { assessment_activity_id: assessmentActivityId, requirement_id: node.id }
            : { mss_file_id: mssFileId!, requirement_id: node.id }}
        />
      ) : null}
      {node.children.length && !hideChildren ? (
        <div className="mt-3 space-y-3 border-l border-[#D5E4DE] pl-3">
          {node.children.map((child) => (
            <RequirementCard
              key={child.id}
              node={child}
              saved={saved}
              canEdit={canEdit}
              onAnswer={onAnswer}
              evidence={evidence}
              counterpartyId={counterpartyId}
              assessmentActivityId={assessmentActivityId}
              mssFileId={mssFileId}
            />
          ))}
        </div>
      ) : null}
    </article>
  );
}

function MarkList({ marks }: { marks: string[] }) {
  if (marks.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {marks.map((mark) => (
        <span key={mark} className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${markClass(mark)}`}>{mark}</span>
      ))}
    </div>
  );
}

function markClass(mark: string): string {
  if (mark === "Blocked") return "bg-[#FBF6EA] text-[#8A6A2F]";
  if (mark === "Expert review") return "bg-[#F3F0FA] text-[#5C4D8A]";
  if (mark === "Mandatory") return "bg-[#E7F6EF] text-[#0F6E56]";
  if (mark === "Recommended") return "bg-[#E7F4FA] text-[#1F6F8B]";
  if (mark === "Conditional") return "bg-[#F4F7F6] text-[#334155]";
  return "bg-[#F4F7F6] text-[#64748B]";
}

function RequirementMeta({ node }: { node: RequirementNode }) {
  const lines = [
    node.logic ? LOGIC_LABELS[node.logic] || node.logic : "",
    node.applies_when ? `Applies when ${node.applies_when}` : "",
    node.discrepancy_ids.length ? `Unresolved ${node.discrepancy_ids.join(", ")}` : "",
    node.referenced_activity_codes.length ? `References ${node.referenced_activity_codes.join(", ")}` : "",
    node.includes_referenced_specific_dnsh ? "Specific DNSH stays on the referenced activity." : "",
    node.pages.length ? `Pages ${node.pages.join(", ")}` : "",
  ].filter(Boolean);
  if (lines.length === 0) return null;
  return <p className="mt-1.5 text-[12px] leading-5 text-[#64748B]">{lines.join(" · ")}</p>;
}

function ResponseForm({
  node,
  response,
  canEdit,
  onAnswer,
}: {
  node: RequirementNode;
  response: SavedResponse | undefined;
  canEdit: boolean;
  onAnswer: (event: FormEvent<HTMLFormElement>, node: RequirementNode) => void | Promise<void>;
}) {
  const states = allowedResponseStates(node);
  const determinedType = inferredAnswerType(node, response);
  const [answerType, setAnswerType] = useState(response?.answer_type || determinedType || "text");
  const [state, setState] = useState(response?.state || "");
  const [showType, setShowType] = useState(!determinedType);
  const [localError, setLocalError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const formRef = useRef<HTMLFormElement>(null);
  const autosaveTimer = useRef<number | null>(null);

  function validForSave(form: HTMLFormElement): string | null {
    if (!state) return "Select a response before saving.";
    const data = new FormData(form);
    const numeric = String(data.get("numeric_value") || "").trim();
    const relaxed = state === "pending_evidence" || state === "insufficient_information";
    if (answerType === "numeric" && !relaxed && !numeric) return "A numeric answer needs a value.";
    if (state === "not_applicable_with_justification" && !String(data.get("text_value") || "").trim()) {
      return "Not applicable needs a justification.";
    }
    return null;
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const problem = validForSave(event.currentTarget);
    if (problem) {
      event.preventDefault();
      setLocalError(problem);
      setSaveState("failed");
      return;
    }
    setLocalError("");
    setSaveState("saving");
    Promise.resolve(onAnswer(event, node))
      .then(() => setSaveState("saved"))
      .catch(() => setSaveState("failed"));
  }

  function scheduleAutosave() {
    if (!canEdit || !formRef.current) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => {
      const form = formRef.current;
      if (!form) return;
      const problem = validForSave(form);
      if (problem) return;
      form.requestSubmit();
    }, 700);
  }

  return (
    <form ref={formRef} id="pgt-question-form" className="mt-3 grid gap-3 border-t border-[#E7F0EC] pt-3 md:grid-cols-2" onSubmit={onSubmit} onChange={scheduleAutosave}>
      <label>
        <span className={labelClass}>Response</span>
        <select className={inputClass} name="state" value={state} onChange={(event) => setState(event.target.value as ResponseState)} required>
          <option value="">Select a response</option>
          {states.map((item) => <option key={item} value={item}>{STATE_LABELS[item]}</option>)}
        </select>
      </label>
      {showType ? (
        <label>
          <span className={labelClass}>Answer type</span>
          <select className={inputClass} name="answer_type" value={answerType} onChange={(event) => setAnswerType(event.target.value)}>
            {ANSWER_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
      ) : (
        <input type="hidden" name="answer_type" value={answerType} />
      )}
      {!showType ? (
        <button className="text-left text-[12px] font-semibold text-[#0F6E56] md:col-span-2" type="button" onClick={() => setShowType(true)}>
          Use a different answer type
        </button>
      ) : null}
      {answerType === "numeric" ? (
        <>
          <label>
            <span className={labelClass}>Number</span>
            <input className={inputClass} name="numeric_value" defaultValue={response?.numeric_value || ""} />
          </label>
          <label>
            <span className={labelClass}>Unit</span>
            <input className={inputClass} name="unit" defaultValue={response?.unit || ""} />
          </label>
        </>
      ) : null}
      {answerType === "boolean" ? (
        <label>
          <span className={labelClass}>Yes or no</span>
          <select className={inputClass} name="boolean_value" defaultValue={response?.boolean_value == null ? "" : String(response.boolean_value)}>
            <option value="">Select yes or no</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label>
      ) : null}
      {answerType === "selection" ? (
        <label className="md:col-span-2">
          <span className={labelClass}>Selection</span>
          <input className={inputClass} name="selection_value" defaultValue={response?.selection_value || ""} />
        </label>
      ) : null}
      {answerType === "text" || answerType === "selection" || state === "not_applicable_with_justification" ? (
        <label className="md:col-span-2">
          <span className={labelClass}>{state === "not_applicable_with_justification" ? "Justification" : "Text"}</span>
          <textarea className={inputClass} name="text_value" rows={3} defaultValue={response?.text_value || ""} />
        </label>
      ) : null}
      {answerType === "document" ? (
        <p className="md:col-span-2 text-[12px] leading-5 text-[#64748B]">
          {response?.document_ref
            ? "A legacy metadata reference remains on this answer. Attach files below without changing that reference."
            : "Use Attach evidence below for file uploads. Document answers no longer store a typed file reference."}
        </p>
      ) : null}
      {localError ? <p className="text-[12px] text-[#7A3030] md:col-span-2" role="alert">{localError}</p> : null}
      {saveState === "saving" ? <p className="text-[12px] text-[#64748B] md:col-span-2" role="status">Saving response…</p> : null}
      {saveState === "saved" ? <p className="text-[12px] text-[#0F6E56] md:col-span-2" role="status">Response saved. This is not evidence verification or classification approval.</p> : null}
      {saveState === "failed" && !localError ? <p className="text-[12px] text-[#7A3030] md:col-span-2" role="alert">The response could not be saved.</p> : null}
      <div>
        <button className={buttonClass} type="submit" disabled={!canEdit}>Save response</button>
      </div>
    </form>
  );
}
