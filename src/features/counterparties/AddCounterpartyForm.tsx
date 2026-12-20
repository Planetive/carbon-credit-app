import { FormEvent, useEffect, useMemo, useState } from "react";
import { createCounterpartyApi, listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { FieldLabel } from "@/features/financing-register/FieldHint";
import { FIELD_HELP } from "@/features/financing-register/fieldHelp";
import { findDuplicateCounterparties } from "./duplicateMatch";

export const COUNTERPARTY_TYPE_OPTIONS = [
  { value: "SME", label: "SME" },
  { value: "Retail", label: "Retail" },
  { value: "Corporate", label: "Corporate" },
  { value: "Sovereign", label: "Sovereign" },
  { value: "Bank", label: "Bank" },
  { value: "Insurance", label: "Insurance" },
  { value: "Asset_Management", label: "Asset Management" },
  { value: "Other", label: "Other" },
] as const;

const fieldClass = "w-full rounded-lg border border-[#E4E8EA] bg-white px-3 py-2 text-[14px] text-[#10221C]";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The counterparty could not be created.";
}

export function AddCounterpartyForm({
  onCreated,
  onSelectExisting,
  onCancel,
  submitLabel = "Add Counterparty",
  formId,
  hideActions = false,
  nested = false,
}: {
  onCreated: (counterparty: CounterpartyOut) => void;
  onSelectExisting?: (counterparty: CounterpartyOut) => void;
  onCancel?: () => void;
  submitLabel?: string;
  formId?: string;
  hideActions?: boolean;
  nested?: boolean;
}) {
  const [name, setName] = useState("");
  const [counterpartyType, setCounterpartyType] = useState("Corporate");
  const [sector, setSector] = useState("");
  const [geography, setGeography] = useState("");
  const [parties, setParties] = useState<CounterpartyOut[]>([]);
  const [confirmSeparate, setConfirmSeparate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    listCounterparties()
      .then((rows) => {
        if (!cancelled) setParties(rows);
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const duplicates = useMemo(() => findDuplicateCounterparties(name, parties), [name, parties]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || !sector.trim() || !geography.trim()) {
      setError("Enter the counterparty name, sector and geography.");
      return;
    }
    if (duplicates.length > 0 && !confirmSeparate) {
      setError("A matching counterparty already exists. Select it, or confirm that this is a separate counterparty.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const created = await createCounterpartyApi({
        name: name.trim(),
        sector: sector.trim(),
        geography: geography.trim(),
        counterparty_type: counterpartyType,
      });
      setSuccess("Counterparty saved.");
      onCreated(created);
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      setSaving(false);
    }
  }

  const fields = (
    <>
      <div>
        <FieldLabel label="Counterparty" hint={FIELD_HELP.counterparty} htmlFor="counterparty-name" />
        <input
          id="counterparty-name"
          className={fieldClass}
          value={name}
          onChange={(event) => { setName(event.target.value); setConfirmSeparate(false); }}
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <FieldLabel label="Counterparty type" hint={FIELD_HELP.counterpartyType} htmlFor="counterparty-type" />
          <select id="counterparty-type" className={fieldClass} value={counterpartyType} onChange={(event) => setCounterpartyType(event.target.value)}>
            {COUNTERPARTY_TYPE_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel label="Sector" hint={FIELD_HELP.sector} htmlFor="counterparty-sector" />
          <input id="counterparty-sector" className={fieldClass} value={sector} onChange={(event) => setSector(event.target.value)} required />
        </div>
        <div className="md:col-span-2">
          <FieldLabel label="Geography" hint={FIELD_HELP.geography} htmlFor="counterparty-geography" />
          <input id="counterparty-geography" className={fieldClass} value={geography} onChange={(event) => setGeography(event.target.value)} required placeholder="City or country" />
        </div>
      </div>
      {duplicates.length > 0 ? (
        <div className="rounded-lg border border-[#F3E6C4] bg-[#FBF8F1] p-3 text-[14px] text-[#6B5420]">
          <p className="font-semibold">Possible existing counterparties</p>
          <ul className="mt-2 space-y-2">
            {duplicates.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{row.name} · {row.counterparty_type || "Counterparty"} · {row.geography || "—"}</span>
                {onSelectExisting ? (
                  <button
                    className="text-[13px] font-semibold text-[#0F6E56] underline"
                    type="button"
                    onClick={() => {
                      const existing = parties.find((item) => item.id === row.id);
                      if (existing) onSelectExisting(existing);
                    }}
                  >
                    Select existing counterparty
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          <label className="mt-3 flex items-start gap-2">
            <input type="checkbox" checked={confirmSeparate} onChange={(event) => setConfirmSeparate(event.target.checked)} />
            <span>Create a separate counterparty because these records are different borrowers.</span>
          </label>
        </div>
      ) : null}
      {error ? <p className="text-[14px] text-[#7A3030]" role="alert">{error}</p> : null}
      {success ? <p className="text-[14px] text-[#0F6E56]" role="status">{success}</p> : null}
      {hideActions ? (
        <button className="sr-only" type={nested ? "button" : "submit"} disabled={saving} onClick={nested ? (event) => { void onSubmit(event as unknown as FormEvent); } : undefined}>{saving ? "Saving…" : submitLabel}</button>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          {onCancel ? (
            <button
              className="rounded-lg border border-[#E4E8EA] bg-white px-4 py-2 text-[14px] font-semibold text-[#22634E]"
              type="button"
              onClick={onCancel}
              disabled={saving}
            >
              Cancel
            </button>
          ) : null}
          <button
            className="rounded-lg bg-[#0F6E56] px-4 py-2 text-[14px] font-semibold text-white disabled:opacity-60"
            type={nested ? "button" : "submit"}
            disabled={saving}
            onClick={nested ? (event) => { void onSubmit(event as unknown as FormEvent); } : undefined}
          >
            {saving ? "Saving…" : submitLabel}
          </button>
        </div>
      )}
    </>
  );

  if (nested) {
    return <div className="space-y-4">{fields}</div>;
  }

  return (
    <form id={formId} className="space-y-4" onSubmit={onSubmit}>
      {fields}
    </form>
  );
}
