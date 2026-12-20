import { FormEvent, useEffect, useState } from "react";
import { ensureMssFile, getMssRequirements, isStaleDraft, listMssResponses, saveMssResponse } from "./api";
import { flattenQuestions } from "./answerControls";
import { RequirementCard } from "./Questionnaire";
import type { RequirementNode, SavedResponse } from "./types";
import type { EvidenceDocuments } from "./useEvidenceDocuments";

function booleanFrom(value: FormDataEntryValue | null): boolean | null {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The safeguard questions could not be loaded.";
}

export function MssQuestions({
  counterpartyId,
  methodologyVersion,
  canEdit,
  evidence,
  onFile,
  onSaved,
  onConflict,
  onSaveFailed,
  focused = false,
  questionIndex = 0,
  onQuestionCount,
  onQuestionProgress,
}: {
  counterpartyId: string;
  methodologyVersion: string;
  canEdit: boolean;
  evidence: EvidenceDocuments;
  onFile: (fileId: string) => void;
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
  const [fileId, setFileId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      getMssRequirements(),
      ensureMssFile(counterpartyId, methodologyVersion),
    ])
      .then(async ([catalogue, file]) => {
        if (cancelled) return;
        const responses = await listMssResponses(file.id);
        if (cancelled) return;
        setNodes(catalogue.requirements);
        setFileId(file.id);
        setSaved(Object.fromEntries(responses.map((row) => [row.requirement_id, row])));
        onFile(file.id);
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
  }, [counterpartyId, methodologyVersion]);

  async function onAnswer(event: FormEvent<HTMLFormElement>, node: RequirementNode) {
    event.preventDefault();
    if (!fileId) return;
    const form = new FormData(event.currentTarget);
    const answerType = String(form.get("answer_type"));
    const numeric = String(form.get("numeric_value") || "").trim();
    try {
      const row = await saveMssResponse(fileId, {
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

  const groups: { pillar: string; nodes: RequirementNode[] }[] = [];
  for (const node of nodes) {
    const pillar = node.pillar || "Safeguards";
    const last = groups[groups.length - 1];
    if (last && last.pillar === pillar) last.nodes.push(node);
    else groups.push({ pillar, nodes: [node] });
  }
  const answered = Object.keys(saved).length;
  const questions = flattenQuestions(nodes);

  const progressKey = questions.map((question) => `${question.id}:${saved[question.id] ? "1" : "0"}`).join("|");

  useEffect(() => {
    onQuestionCount?.(questions.length);
    onQuestionProgress?.({
      answered: questions.filter((question) => saved[question.id]).length,
      total: questions.length,
    });
  }, [progressKey, questions.length, onQuestionCount, onQuestionProgress]);

  if (loading) return <p className="text-[13px] text-[#64748B]">Loading the 20 safeguard questions…</p>;

  if (focused) {
    const node = questions[Math.min(questionIndex, Math.max(questions.length - 1, 0))];
    return (
      <section className="space-y-4">
        {error ? <p className="rounded-lg border border-[#F0D2D2] bg-[#FDF7F7] px-3 py-2 text-[13px] text-[#7A3030]" role="alert">{error}</p> : null}
        <p className="text-[13px] text-[#64748B]">Question {questions.length ? Math.min(questionIndex, questions.length - 1) + 1 : 0} of {questions.length}</p>
        {node ? (
          <RequirementCard
            node={node}
            saved={saved}
            canEdit={canEdit}
            onAnswer={onAnswer}
            evidence={evidence}
            counterpartyId={counterpartyId}
            mssFileId={fileId || undefined}
            hideChildren
          />
        ) : <p className="text-[13px] text-[#64748B]">No safeguard questions were returned.</p>}
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <p className="text-[14px] leading-6 text-[#64748B]">
        Official entity safeguards. A saved answer is not taxonomy alignment. {nodes.length} requirements · {answered} stored.
      </p>
      {error ? <p className="rounded-lg border border-[#F0D2D2] bg-[#FDF7F7] px-3 py-2 text-[13px] text-[#7A3030]" role="alert">{error}</p> : null}
      {groups.map((group) => (
        <section key={group.pillar} className="space-y-3">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#1D9E75]">{group.pillar}</h3>
          {group.nodes.map((node) => (
            <RequirementCard
              key={node.id}
              node={node}
              saved={saved}
              canEdit={canEdit}
              onAnswer={onAnswer}
              evidence={evidence}
              counterpartyId={counterpartyId}
              mssFileId={fileId || undefined}
            />
          ))}
        </section>
      ))}
    </section>
  );
}
