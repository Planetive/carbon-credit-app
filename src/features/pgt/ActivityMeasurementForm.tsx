import { FormEvent, useEffect, useState } from "react";
import { getActivityMeasurement, isStaleDraft, saveActivityMeasurement } from "./api";
import type { ActivityMeasurement } from "./types";
import { buttonClass, inputClass, labelClass } from "./ui";

type MeasurementProfile = {
  requirementId: string;
  metric: string;
  unit: string;
  boundary: string;
  label: string;
};

const MEASUREMENT_PROFILES: Record<string, MeasurementProfile> = {
  E4: {
    requirementId: "pgt2025:mitigation:e4:criterion:green:001",
    metric: "Power plant lifecycle emissions intensity",
    unit: "gCO2e/kWh",
    boundary: "verified_lifecycle",
    label: "Geothermal lifecycle intensity (printed threshold)",
  },
  E11: {
    requirementId: "pgt2025:mitigation:e11:criterion:green:001",
    metric: "Hydrogen production lifecycle GHG emissions intensity",
    unit: "tCO2e/t hydrogen",
    boundary: "verified_lifecycle",
    label: "Hydrogen lifecycle intensity (≤ 3 tCO2e/t on printed card)",
  },
  B2: {
    requirementId: "pgt2025:mitigation:b2:criterion:green:008",
    metric: "Renovation final energy demand savings versus baseline",
    unit: "percent",
    boundary: "building_final_energy_demand",
    label: "Optional renovation savings % (reviewed; not an automatic classification)",
  },
  E5: {
    requirementId: "pgt2025:mitigation:e5:criterion:green:002",
    metric: "Bioenergy lifecycle GHG emissions intensity",
    unit: "gCO2e/kWh",
    boundary: "verified_lifecycle",
    label: "Bioenergy lifecycle intensity (&lt; 100 gCO2e/kWh on printed card)",
  },
  B3: {
    requirementId: "pgt2025:mitigation:b3:criterion:green:016",
    metric: "Electric heat pump refrigerant GWP",
    unit: "GWP",
    boundary: "heat_pump_refrigerant",
    label: "Heat pump refrigerant GWP (≤ 675) when that conditioned pathway is used",
  },
};

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "Measurement context could not be saved.";
}

const EMPTY: ActivityMeasurement = {
  assessment_id: "",
  assessment_activity_id: "",
  requirement_id: MEASUREMENT_PROFILES.E4.requirementId,
  measured_value: null,
  unit: MEASUREMENT_PROFILES.E4.unit,
  metric: MEASUREMENT_PROFILES.E4.metric,
  measurement_boundary: MEASUREMENT_PROFILES.E4.boundary,
  reporting_period_start: null,
  reporting_period_end: null,
  reporting_period_matched: false,
  context_confirmed: false,
  uses_pcaf_attributed_emissions: false,
  evidence_document_ids: [],
  reviewer_confirmed: false,
  reviewer_note: null,
  updated_at: null,
};

export function ActivityMeasurementForm({
  assessmentId,
  activityId,
  activityCode,
  lockVersion,
  canEdit,
  canApprove = false,
  periodStart,
  periodEnd,
  documentOptions,
  onSaved,
  onConflict,
}: {
  assessmentId: string;
  activityId: string;
  activityCode: string | null;
  lockVersion: number;
  canEdit: boolean;
  canApprove?: boolean;
  periodStart: string;
  periodEnd: string;
  documentOptions: Array<{ id: string; label: string }>;
  onSaved: () => void;
  onConflict: () => void;
}) {
  const [form, setForm] = useState<ActivityMeasurement>({
    ...EMPTY,
    reporting_period_start: periodStart,
    reporting_period_end: periodEnd,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const code = (activityCode || "").toUpperCase();
  const profile = MEASUREMENT_PROFILES[code];

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    setLoading(true);
    getActivityMeasurement(assessmentId, activityId, profile.requirementId)
      .then((row) => {
        if (!cancelled) {
          setForm({
            ...row,
            unit: row.unit || profile.unit,
            metric: row.metric || profile.metric,
            measurement_boundary: row.measurement_boundary || profile.boundary,
            reporting_period_start: row.reporting_period_start || periodStart,
            reporting_period_end: row.reporting_period_end || periodEnd,
          });
        }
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
  }, [assessmentId, activityId, lockVersion, profile, periodStart, periodEnd]);

  if (!profile) return null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canEdit || !profile) return;
    setSaving(true);
    try {
      const saved = await saveActivityMeasurement(assessmentId, activityId, {
        expected_lock_version: lockVersion,
        requirement_id: profile.requirementId,
        measured_value: form.measured_value,
        unit: form.unit || profile.unit,
        metric: form.metric || profile.metric,
        measurement_boundary: form.measurement_boundary || profile.boundary,
        reporting_period_start: form.reporting_period_start,
        reporting_period_end: form.reporting_period_end,
        reporting_period_matched: form.reporting_period_matched,
        context_confirmed: form.context_confirmed,
        uses_pcaf_attributed_emissions: false,
        evidence_document_ids: form.evidence_document_ids,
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

  if (loading) return <p className="text-[13px] text-[#64748B]">Loading measurement context…</p>;

  return (
    <form className="space-y-3 rounded-lg border border-[#EEF2F1] bg-[#F8FBFA] p-4" onSubmit={onSubmit}>
      <div>
        <h3 className="text-[15px] font-bold text-[#10221C]">{profile.label}</h3>
        <p className="mt-1 text-[12px] leading-5 text-[#64748B]">
          Quantitative intensity requires a measurement boundary, reporting period, supporting evidence, and
          reviewer confirmation. Document period coverage alone does not establish measurement validity.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <label>
          <span className={labelClass}>Lifecycle emissions intensity</span>
          <input
            className={inputClass}
            value={form.measured_value || ""}
            disabled={!canEdit}
            placeholder="e.g. 90"
            onChange={(event) => setForm({ ...form, measured_value: event.target.value || null })}
          />
        </label>
        <label>
          <span className={labelClass}>Unit</span>
          <input className={inputClass} value={form.unit || profile.unit} disabled readOnly />
        </label>
        <label className="md:col-span-2">
          <span className={labelClass}>Metric</span>
          <input className={inputClass} value={form.metric || profile.metric} disabled readOnly />
        </label>
        <label className="md:col-span-2">
          <span className={labelClass}>Measurement boundary</span>
          <select
            className={inputClass}
            value={form.measurement_boundary || profile.boundary}
            disabled={!canEdit}
            onChange={(event) => setForm({ ...form, measurement_boundary: event.target.value })}
          >
            <option value="verified_lifecycle">verified_lifecycle</option>
          </select>
        </label>
        <label>
          <span className={labelClass}>Reporting period start</span>
          <input
            className={inputClass}
            type="date"
            value={form.reporting_period_start || ""}
            disabled={!canEdit}
            onChange={(event) => setForm({ ...form, reporting_period_start: event.target.value || null })}
          />
        </label>
        <label>
          <span className={labelClass}>Reporting period end</span>
          <input
            className={inputClass}
            type="date"
            value={form.reporting_period_end || ""}
            disabled={!canEdit}
            onChange={(event) => setForm({ ...form, reporting_period_end: event.target.value || null })}
          />
        </label>
      </div>
      <fieldset className="space-y-2">
        <legend className={labelClass}>Measurement validity</legend>
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.reporting_period_matched}
            disabled={!canEdit}
            onChange={(event) => setForm({ ...form, reporting_period_matched: event.target.checked })}
          />
          Reporting period matched to assessment (reviewed)
        </label>
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.context_confirmed}
            disabled={!canEdit}
            onChange={(event) => setForm({ ...form, context_confirmed: event.target.checked })}
          />
          Measurement context confirmed
        </label>
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.reviewer_confirmed}
            disabled={!canEdit || !canApprove}
            onChange={(event) => setForm({ ...form, reviewer_confirmed: event.target.checked })}
          />
          Reviewer confirmation of measurement context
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
          {saving ? "Saving…" : "Save measurement context"}
        </button>
      ) : null}
    </form>
  );
}
