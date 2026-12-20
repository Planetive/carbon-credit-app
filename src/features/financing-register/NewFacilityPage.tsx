import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Info, Landmark } from "lucide-react";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { AddCounterpartyForm } from "@/features/counterparties/AddCounterpartyForm";
import { createFacility, moneyOrNull } from "./api";
import { greaterThan } from "./decimal";
import {
  AMOUNT_TOOLTIPS,
  FACILITY_STATUSES,
  FACILITY_STATUS_LABELS,
  FINANCING_REGISTER_PATH,
  INSTRUMENT_LABELS,
  INSTRUMENT_TYPES,
  type Facility,
} from "./types";
import { amountInputClass, buttonClass, cardClass, controlClass, iconClass, labelClass, quietButtonClass } from "./ui";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The facility could not be created.";
}

type Step = 1 | 2 | 3;

export default function NewFacilityPage({
  embedded = false,
  fixedCounterpartyId,
  defaultCurrency = "PKR",
  defaultInstrumentType = "term_loan",
  defaultReportingYear,
  defaultOutstanding = "",
  requireInitialPosition = false,
  onCreated,
  onCancel,
}: {
  embedded?: boolean;
  fixedCounterpartyId?: string;
  defaultCurrency?: string;
  defaultInstrumentType?: string;
  defaultReportingYear?: string;
  defaultOutstanding?: string;
  requireInitialPosition?: boolean;
  onCreated?: (facility: Facility) => void;
  onCancel?: () => void;
}) {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(1);
  const [parties, setParties] = useState<CounterpartyOut[]>([]);
  const [counterpartyId, setCounterpartyId] = useState(fixedCounterpartyId || "");
  const [reference, setReference] = useState("");
  const [instrumentType, setInstrumentType] = useState(defaultInstrumentType);
  const [otherDescription, setOtherDescription] = useState("");
  const [purpose, setPurpose] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [origination, setOrigination] = useState("");
  const [maturity, setMaturity] = useState("");
  const [status, setStatus] = useState("active");
  const initialYear = defaultReportingYear && /^\d{4}$/.test(defaultReportingYear) ? defaultReportingYear : String(new Date().getUTCFullYear());
  const [includePosition, setIncludePosition] = useState(requireInitialPosition);
  const [reportingYear, setReportingYear] = useState(initialYear);
  const [periodStart, setPeriodStart] = useState(`${initialYear}-01-01`);
  const [periodEnd, setPeriodEnd] = useState(`${initialYear}-12-31`);
  const [asOfDate, setAsOfDate] = useState(`${initialYear}-12-31`);
  const [committed, setCommitted] = useState("");
  const [disbursed, setDisbursed] = useState("");
  const [outstanding, setOutstanding] = useState(defaultOutstanding);
  const [taxonomy, setTaxonomy] = useState("");
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [addingCounterparty, setAddingCounterparty] = useState(false);
  const request = useRef<{ payload: string; key: string } | null>(null);
  const submitting = useRef(false);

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

  function onYear(value: string) {
    setReportingYear(value);
    if (/^\d{4}$/.test(value)) {
      setPeriodStart(`${value}-01-01`);
      setPeriodEnd(`${value}-12-31`);
      setAsOfDate(`${value}-12-31`);
    }
  }

  function validateAmounts(): { ok: true; amounts: Record<string, string | null> } | { ok: false; message: string } {
    try {
      const amounts = {
        committed_amount: moneyOrNull(committed),
        disbursed_amount: moneyOrNull(disbursed),
        outstanding_amount: moneyOrNull(outstanding),
        taxonomy_assessment_amount: moneyOrNull(taxonomy),
      };
      const notes: string[] = [];
      const c = amounts.committed_amount;
      const d = amounts.disbursed_amount;
      const o = amounts.outstanding_amount;
      const t = amounts.taxonomy_assessment_amount;
      if (greaterThan(d, c)) notes.push("Disbursed amount exceeds committed amount.");
      if (greaterThan(o, d)) notes.push("Outstanding amount exceeds disbursed amount.");
      if (greaterThan(o, c)) notes.push("Outstanding amount exceeds committed amount.");
      if (greaterThan(t, c)) notes.push("Taxonomy assessment amount exceeds committed amount.");
      setWarnings(notes);
      return { ok: true, amounts };
    } catch (exc) {
      return { ok: false, message: messageFrom(exc) };
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    if (step < 3) {
      if (step === 1 && (!counterpartyId || !reference.trim())) {
        setError("Counterparty and facility reference are required.");
        return;
      }
      if (step === 1 && instrumentType === "other" && !otherDescription.trim()) {
        setError("Describe the instrument when Other is selected.");
        return;
      }
      if (step === 1 && (!/^[A-Z]{3}$/.test(currency) || (origination && maturity && origination > maturity))) {
        setError("Enter a three-letter currency and ensure maturity is not before origination.");
        return;
      }
      if (step === 2 && (includePosition || requireInitialPosition)) {
        if (!/^\d{4}$/.test(reportingYear) || Number(reportingYear) < 1990 || Number(reportingYear) > 2200 ||
            periodStart > periodEnd || asOfDate < periodStart || asOfDate > periodEnd) {
          setError("Enter a reporting year from 1990 to 2200 and a position date within the reporting period.");
          return;
        }
        const checked = validateAmounts();
        if (checked.ok === false) {
          setError(checked.message);
          return;
        }
      }
      if (step === 2 && !includePosition && !requireInitialPosition) setWarnings([]);
      if (step === 2 && requireInitialPosition && !outstanding.trim()) {
        setError("Record the outstanding financing position before returning to the PCAF calculator.");
        return;
      }
      setError("");
      setStep((step + 1) as Step);
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        counterparty_id: counterpartyId,
        facility_reference: reference.trim(),
        instrument_type: instrumentType,
        instrument_other_description: instrumentType === "other" ? otherDescription.trim() : null,
        purpose: purpose.trim() || null,
        currency: currency.toUpperCase(),
        origination_date: origination || null,
        maturity_date: maturity || null,
        status,
      };
      if (includePosition || requireInitialPosition) {
        const checked = validateAmounts();
        if (checked.ok === false) throw new Error(checked.message);
        body.initial_snapshot = {
          reporting_year: Number(reportingYear),
          period_start: periodStart,
          period_end: periodEnd,
          as_of_date: asOfDate,
          currency: currency.toUpperCase(),
          ...checked.amounts,
        };
      }
      const payload = JSON.stringify(body);
      if (request.current?.payload !== payload) request.current = { payload, key: crypto.randomUUID() };
      const created = await createFacility(body, request.current.key);
      if (onCreated) {
        onCreated(created);
        return;
      }
      navigate(`${FINANCING_REGISTER_PATH}/${created.id}`);
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const partyName = parties.find((row) => row.id === counterpartyId)?.name || "Not selected";

  return (
    <div className={embedded ? "space-y-4" : "mx-auto max-w-3xl space-y-5"}>
      {!embedded ? (
        <div className="flex items-start gap-3">
          <Landmark className="mt-1 h-7 w-7 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#1D9E75]">Sustainable Finance & Risk</p>
            <h1 className="mt-0.5 text-[28px] font-bold tracking-[-0.03em] text-[#10221C]">New financing facility</h1>
            <p className="mt-1 text-[14px] text-[#5C6B66]">A PCAF calculation is not required to register a facility.</p>
          </div>
        </div>
      ) : null}

      <div className="flex gap-2 text-[13px] font-semibold text-[#64748B]">
        {[1, 2, 3].map((item) => (
          <span key={item} className={`rounded-full px-3 py-1 ${step === item ? "bg-[#E8F7F0] text-[#0F6E56]" : "bg-[#F3F5F7]"}`}>
            {item === 1 ? "Counterparty & facility" : item === 2 ? "Initial position" : "Review and Approval"}
          </span>
        ))}
      </div>

      <form className={`${cardClass} space-y-5 p-6`} onSubmit={onSubmit}>
        {step === 1 ? (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="md:col-span-2">
              <span className={labelClass}>Counterparty</span>
              <select className={controlClass} value={counterpartyId} onChange={(event) => setCounterpartyId(event.target.value)} disabled={Boolean(fixedCounterpartyId)} required>
                <option value="">Select a counterparty</option>
                {parties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </select>
            </label>
            {!fixedCounterpartyId ? (
              <div className="md:col-span-2">
                <button className={quietButtonClass} type="button" onClick={() => setAddingCounterparty((value) => !value)}>
                  {addingCounterparty ? "Cancel counterparty creation" : "Add Counterparty"}
                </button>
                {addingCounterparty ? (
                  <div className="mt-3 rounded-lg border border-[#E6EBE8] p-4">
                    <AddCounterpartyForm
                      onSelectExisting={(row) => {
                        setParties((current) => current.some((item) => item.id === row.id) ? current : [...current, row]);
                        setCounterpartyId(row.id);
                        setAddingCounterparty(false);
                      }}
                      onCreated={(row) => {
                        setParties((current) => [...current, row]);
                        setCounterpartyId(row.id);
                        setAddingCounterparty(false);
                      }}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
            <label>
              <span className={labelClass}>Facility reference</span>
              <input className={controlClass} value={reference} onChange={(event) => setReference(event.target.value)} required maxLength={128} placeholder="Loan or investment reference" />
            </label>
            <label>
              <span className={labelClass}>Financing Instrument</span>
              <select className={controlClass} value={instrumentType} onChange={(event) => setInstrumentType(event.target.value)}>
                {INSTRUMENT_TYPES.map((item) => <option key={item} value={item}>{INSTRUMENT_LABELS[item]}</option>)}
              </select>
            </label>
            {instrumentType === "other" ? (
              <label className="md:col-span-2">
                <span className={labelClass}>Other instrument description</span>
                <input className={controlClass} value={otherDescription} onChange={(event) => setOtherDescription(event.target.value)} required maxLength={500} />
              </label>
            ) : null}
            <label className="md:col-span-2">
              <span className={labelClass}>Use of Proceeds</span>
              <input className={controlClass} value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder="Optional" />
            </label>
            <label>
              <span className={labelClass}>Currency</span>
              <input className={controlClass} maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} required />
            </label>
            <label>
              <span className={labelClass}>Status</span>
              <select className={controlClass} value={status} onChange={(event) => setStatus(event.target.value)}>
                {FACILITY_STATUSES.map((item) => <option key={item} value={item}>{FACILITY_STATUS_LABELS[item]}</option>)}
              </select>
            </label>
            <label>
              <span className={labelClass}>Origination date</span>
              <input className={controlClass} type="date" value={origination} onChange={(event) => setOrigination(event.target.value)} />
            </label>
            <label>
              <span className={labelClass}>Maturity date</span>
              <input className={controlClass} type="date" value={maturity} onChange={(event) => setMaturity(event.target.value)} />
            </label>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-[14px] font-medium text-[#31433E]">
              <input type="checkbox" checked={includePosition || requireInitialPosition} disabled={requireInitialPosition} onChange={(event) => setIncludePosition(event.target.checked)} />
              Record an initial financing position now
            </label>
            {includePosition || requireInitialPosition ? (
              <div className="grid gap-4 md:grid-cols-2">
                <label>
                  <span className={labelClass}>Reporting year</span>
                  <input className={controlClass} inputMode="numeric" value={reportingYear} onChange={(event) => onYear(event.target.value)} required />
                </label>
                <label>
                  <span className={labelClass}>As-of date</span>
                  <input className={controlClass} type="date" value={asOfDate} onChange={(event) => setAsOfDate(event.target.value)} required />
                </label>
                <label>
                  <span className={labelClass}>Period start</span>
                  <input className={controlClass} type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} required />
                </label>
                <label>
                  <span className={labelClass}>Period end</span>
                  <input className={controlClass} type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} required />
                </label>
                {([
                  ["committed", committed, setCommitted],
                  ["disbursed", disbursed, setDisbursed],
                  ["outstanding", outstanding, setOutstanding],
                  ["taxonomy_assessment", taxonomy, setTaxonomy],
                ] as const).map(([key, value, setter]) => (
                  <label key={key}>
                    <span className={labelClass}>{key === "taxonomy_assessment" ? "Taxonomy assessment amount" : `${key[0].toUpperCase()}${key.slice(1)} amount`}</span>
                    <input className={amountInputClass} inputMode="decimal" value={value} onChange={(event) => setter(event.target.value)} placeholder="Leave blank if unknown" />
                    <p className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-5 text-[#64748B]">
                      <Info className={`${iconClass} mt-0.5 h-3.5 w-3.5`} strokeWidth={1.75} aria-hidden />
                      {AMOUNT_TOOLTIPS[key]}
                    </p>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-[14px] text-[#5C6B66]">You can add a position later from the facility workspace.</p>
            )}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-3 text-[14px] text-[#31433E]">
            <p><span className="font-semibold text-[#10221C]">Counterparty:</span> {partyName}</p>
            <p><span className="font-semibold text-[#10221C]">Facility reference:</span> {reference}</p>
            <p><span className="font-semibold text-[#10221C]">Financing Instrument:</span> {INSTRUMENT_LABELS[instrumentType]}{instrumentType === "other" ? ` — ${otherDescription}` : ""}</p>
            <p><span className="font-semibold text-[#10221C]">Currency / status:</span> {currency.toUpperCase()} · {FACILITY_STATUS_LABELS[status]}</p>
            <p><span className="font-semibold text-[#10221C]">Use of Proceeds:</span> {purpose.trim() || "Not recorded"}</p>
            <p><span className="font-semibold text-[#10221C]">Origination / maturity:</span> {origination || "Not recorded"} · {maturity || "Not recorded"}</p>
            <p><span className="font-semibold text-[#10221C]">Initial position:</span> {includePosition || requireInitialPosition ? `${reportingYear} as of ${asOfDate}` : "Not recorded yet"}</p>
            {(includePosition || requireInitialPosition) && <>
              <p><span className="font-semibold text-[#10221C]">Reporting period:</span> {periodStart} to {periodEnd}</p>
              <dl className="grid gap-2 sm:grid-cols-2">
                {([["Committed", committed], ["Disbursed", disbursed], ["Outstanding", outstanding], ["Taxonomy assessment", taxonomy]]).map(([label, amount]) => (
                  <div key={label}><dt className="font-semibold">{label}</dt><dd>{amount.trim() || "Unknown"}</dd></div>
                ))}
              </dl>
            </>}
            {warnings.length ? (
              <div className="rounded-lg border border-[#F3E6C4] bg-[#FBF8F1] px-3 py-2 text-[#6B5420]">
                <p className="font-semibold">Review warnings</p>
                <ul className="mt-1 list-disc pl-5">{warnings.map((note) => <li key={note}>{note}</li>)}</ul>
                <p className="mt-1">These amounts will be stored as entered. Nothing is corrected automatically.</p>
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? <p className="text-[14px] text-[#7A3030]" role="alert">{error}</p> : null}

        <div className="flex flex-wrap justify-between gap-2">
          <button
            className={quietButtonClass}
            type="button"
            disabled={saving}
            onClick={() => {
              if (step > 1) {
                setStep((step - 1) as Step);
                return;
              }
              if (onCancel) onCancel();
              else navigate(FINANCING_REGISTER_PATH);
            }}
          >
            {step > 1 ? "Back" : "Cancel"}
          </button>
          <button className={buttonClass} type="submit" disabled={saving}>
            {step < 3 ? "Continue" : saving ? "Creating…" : "Create facility"}
          </button>
        </div>
      </form>

      {!embedded ? (
        <p className="text-[13px] text-[#64748B]">
          <Link className="font-semibold text-[#0F6E56] hover:underline" to={FINANCING_REGISTER_PATH}>Back to register</Link>
        </p>
      ) : null}
    </div>
  );
}
