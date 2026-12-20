import { FormEvent, useEffect, useState } from "react";
import { getActivityEligibility, isStaleDraft, saveActivityEligibility } from "./api";
import type { ActivityEligibility } from "./types";
import { buttonClass, inputClass, labelClass } from "./ui";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "Eligibility could not be saved.";
}

const EMPTY: ActivityEligibility = {
  assessment_id: "",
  assessment_activity_id: "",
  activity_description: "",
  technology_project_type: "",
  financed_purpose: "",
  applicable_scope: "",
  activity_description_confirmed: false,
  technology_matches_card: false,
  financed_purpose_in_scope: false,
  applicable_scope_confirmed: false,
  evidence_document_ids: [],
  reviewer_confirmed: false,
  reviewer_note: null,
  updated_at: null,
};

export function ActivityEligibilityForm({
  assessmentId,
  activityId,
  activityLabel,
  lockVersion,
  canEdit,
  canApprove = false,
  documentOptions,
  onSaved,
  onConflict,
}: {
  assessmentId: string;
  activityId: string;
  activityLabel: string;
  lockVersion: number;
  canEdit: boolean;
  canApprove?: boolean;
  documentOptions: Array<{ id: string; label: string }>;
  onSaved: () => void;
  onConflict: () => void;
}) {
  const [form, setForm] = useState<ActivityEligibility>(EMPTY);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getActivityEligibility(assessmentId, activityId)
      .then((row) => {
        if (!cancelled) setForm(row);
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

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      const saved = await saveActivityEligibility(assessmentId, activityId, {
        expected_lock_version: lockVersion,
        activity_description: form.activity_description,
        technology_project_type: form.technology_project_type,
        financed_purpose: form.financed_purpose,
        applicable_scope: form.applicable_scope,
        activity_description_confirmed: form.activity_description_confirmed,
        technology_matches_card: form.technology_matches_card,
        financed_purpose_in_scope: form.financed_purpose_in_scope,
        applicable_scope_confirmed: form.applicable_scope_confirmed,
        evidence_document_ids: form.evidence_document_ids,
        // Preparer saves never send reviewer_confirmed=true; server also rejects that.
        reviewer_confirmed: canApprove ? form.reviewer_confirmed : false,
        reviewer_note: canApprove ? form.reviewer_note : null,
      });
      setForm(saved);
      setError("");
      onSaved();
    } catch (exc) {
      if (isStaleDraft(exc)) onConflict();
      else setError(messageFrom(exc));
    } finally {
      setSaving(false);
    }
  }

  function toggleDocument(id: string) {
    setForm((current) => {
      const present = current.evidence_document_ids.includes(id);
      return {
        ...current,
        evidence_document_ids: present
          ? current.evidence_document_ids.filter((item) => item !== id)
          : [...current.evidence_document_ids, id],
      };
    });
  }

  if (loading) return <p className="text-[13px] text-[#64748B]">Loading eligibility for {activityLabel}…</p>;

  return (
    <form className="space-y-3 rounded-lg border border-[#EEF2F1] p-4" onSubmit={onSubmit}>
      <div>
        <h3 className="text-[15px] font-bold text-[#10221C]">Taxonomy Eligibility — {activityLabel}</h3>
        <p className="mt-1 text-[12px] leading-5 text-[#64748B]">
          Activity selection and financing alone do not confirm eligibility. Describe the activity, confirm each field,
          attach supporting evidence, and record reviewer confirmation.
        </p>
      </div>
      <label>
        <span className={labelClass}>Economic activity description</span>
        <textarea
          className={`${inputClass} min-h-[72px]`}
          value={form.activity_description}
          disabled={!canEdit}
          onChange={(event) => setForm({ ...form, activity_description: event.target.value })}
        />
      </label>
      <label>
        <span className={labelClass}>Technology and project type</span>
        <input
          className={inputClass}
          value={form.technology_project_type}
          disabled={!canEdit}
          onChange={(event) => setForm({ ...form, technology_project_type: event.target.value })}
        />
      </label>
      <label>
        <span className={labelClass}>Financed purpose</span>
        <input
          className={inputClass}
          value={form.financed_purpose}
          disabled={!canEdit}
          onChange={(event) => setForm({ ...form, financed_purpose: event.target.value })}
        />
      </label>
      <label>
        <span className={labelClass}>Applicable activity scope</span>
        <input
          className={inputClass}
          value={form.applicable_scope}
          disabled={!canEdit}
          onChange={(event) => setForm({ ...form, applicable_scope: event.target.value })}
        />
      </label>
      <fieldset className="space-y-2">
        <legend className={labelClass}>Confirmations</legend>
        {(
          [
            ["activity_description_confirmed", "Activity description confirmed"],
            ["technology_matches_card", "Technology matches the activity card"],
            ["financed_purpose_in_scope", "Financed purpose is in scope"],
            ["applicable_scope_confirmed", "Applicable scope confirmed"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(form[key])}
              disabled={!canEdit}
              onChange={(event) => setForm({ ...form, [key]: event.target.checked })}
            />
            {label}
          </label>
        ))}
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.reviewer_confirmed}
            disabled={!canEdit || !canApprove}
            onChange={(event) => setForm({ ...form, reviewer_confirmed: event.target.checked })}
          />
          Reviewer confirmation recorded
          {!canApprove ? (
            <span className="text-[12px] text-[#64748B]">(requires authenticated approve permission)</span>
          ) : null}
        </label>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className={labelClass}>Supporting evidence</legend>
        {documentOptions.length === 0 ? (
          <p className="text-[12px] text-[#64748B]">Upload documents on Evidence & Review, then select them here.</p>
        ) : (
          documentOptions.map((doc) => (
            <label key={doc.id} className="flex items-start gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.evidence_document_ids.includes(doc.id)}
                disabled={!canEdit}
                onChange={() => toggleDocument(doc.id)}
              />
              {doc.label}
            </label>
          ))
        )}
      </fieldset>
      <label>
        <span className={labelClass}>Reviewer note</span>
        <textarea
          className={`${inputClass} min-h-[56px]`}
          value={form.reviewer_note || ""}
          disabled={!canEdit}
          onChange={(event) => setForm({ ...form, reviewer_note: event.target.value || null })}
        />
      </label>
      {error ? <p className="text-[13px] text-[#B42318]">{error}</p> : null}
      {canEdit ? (
        <button className={buttonClass} type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save eligibility"}
        </button>
      ) : null}
    </form>
  );
}
