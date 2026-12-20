import { FormEvent, useEffect, useMemo, useState } from "react";
import { createCounterpartyApi, listCounterparties, type CounterpartyOut } from "@/api/portfolio";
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

const fieldClass = "mt-1 w-full rounded-lg border border-[#E4E8EA] bg-white px-3 py-2 text-[14px] text-[#10221C]";
const labelClass = "text-[13px] font-semibold text-[#31433E]";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The counterparty could not be created.";
}

export function AddCounterpartyForm({
  onCreated,
  onSelectExisting,
  submitLabel = "Add Counterparty",
}: {
  onCreated: (counterparty: CounterpartyOut) => void;
  onSelectExisting?: (counterparty: CounterpartyOut) => void;
  submitLabel?: string;
}) {
  const [name, setName] = useState("");
  const [counterpartyType, setCounterpartyType] = useState("Corporate");
  const [sector, setSector] = useState("");
  const [geography, setGeography] = useState("");
  const [parties, setParties] = useState<CounterpartyOut[]>([]);
  const [confirmSeparate, setConfirmSeparate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
    try {
      const created = await createCounterpartyApi({
        name: name.trim(),
        sector: sector.trim(),
        geography: geography.trim(),
        counterparty_type: counterpartyType,
      });
      onCreated(created);
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <p className="text-[13px] leading-5 text-[#5C6B66]">
        This records the borrower identity only. It does not create a credit-risk exposure or a financing facility.
      </p>
      <label className="block">
        <span className={labelClass}>Counterparty</span>
        <input className={fieldClass} value={name} onChange={(event) => { setName(event.target.value); setConfirmSeparate(false); }} required />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className={labelClass}>Counterparty type</span>
          <select className={fieldClass} value={counterpartyType} onChange={(event) => setCounterpartyType(event.target.value)}>
            {COUNTERPARTY_TYPE_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Sector</span>
          <input className={fieldClass} value={sector} onChange={(event) => setSector(event.target.value)} required />
        </label>
        <label className="block md:col-span-2">
          <span className={labelClass}>Geography</span>
          <input className={fieldClass} value={geography} onChange={(event) => setGeography(event.target.value)} required placeholder="City or country" />
        </label>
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
                    onClick={() => onSelectExisting(row)}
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
      <button
        className="rounded-lg bg-[#0F6E56] px-4 py-2 text-[14px] font-semibold text-white disabled:opacity-60"
        type="submit"
        disabled={saving}
      >
        {saving ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
