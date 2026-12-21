import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Landmark } from "lucide-react";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { AddCounterpartyForm } from "@/features/counterparties/AddCounterpartyForm";
import { createFacility, moneyOrNull } from "./api";
import { greaterThan } from "./decimal";
import { FieldHint, FieldLabel } from "./FieldHint";
import { FIELD_HELP, STATUS_HELP } from "./fieldHelp";
import { SearchableCounterpartySelect } from "./SearchableCounterpartySelect";
import {
  FACILITY_STATUSES,
  FACILITY_STATUS_LABELS,
  FINANCING_REGISTER_PATH,
  INSTRUMENT_LABELS,
  INSTRUMENT_TYPES,
  type Facility,
} from "./types";
import { amountInputClass, buttonClass, cardClass, controlClass, quietButtonClass } from "./ui";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The facility could not be created.";
}

export default function NewFacilityPage({
  embedded = false,
  hideChrome = false,
  hideActions = false,
  formId = "new-facility-form",
  fixedCounterpartyId,
  defaultCurrency = "PKR",
  defaultInstrumentType = "term_loan",
  defaultReportingYear,
  defaultPeriodStart,
  defaultPeriodEnd,
  defaultOutstanding = "",
  requireInitialPosition = false,
  defaultIncludePosition = false,
  onCreated,
  onCancel,
}: {
  embedded?: boolean;
  hideChrome?: boolean;
  hideActions?: boolean;
  formId?: string;
  fixedCounterpartyId?: string;
  defaultCurrency?: string;
  defaultInstrumentType?: string;
  defaultReportingYear?: string;
  defaultPeriodStart?: string;
  defaultPeriodEnd?: string;
  defaultOutstanding?: string;
  requireInitialPosition?: boolean;
  defaultIncludePosition?: boolean;
  onCreated?: (facility: Facility) => void;
  onCancel?: () => void;
}) {
  const navigate = useNavigate();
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
  const [includePosition, setIncludePosition] = useState(requireInitialPosition || defaultIncludePosition);
  const [reportingYear, setReportingYear] = useState(initialYear);
  const [periodStart, setPeriodStart] = useState(defaultPeriodStart || `${initialYear}-01-01`);
  const [periodEnd, setPeriodEnd] = useState(defaultPeriodEnd || `${initialYear}-12-31`);
  const [asOfDate, setAsOfDate] = useState(`${initialYear}-12-31`);
  const [committed, setCommitted] = useState("");
  const [disbursed, setDisbursed] = useState("");
  const [outstanding, setOutstanding] = useState(defaultOutstanding);
  const [taxonomy, setTaxonomy] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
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

  function validateForm(): string | null {
    if (!counterpartyId || !reference.trim()) return "Counterparty and facility reference are required.";
    if (instrumentType === "other" && !otherDescription.trim()) return "Describe the instrument when Other is selected.";
    if (!/^[A-Z]{3}$/.test(currency) || (origination && maturity && origination > maturity)) {
      return "Enter a three-letter currency and ensure maturity is not before origination.";
    }
    if (includePosition || requireInitialPosition) {
      if (!/^\d{4}$/.test(reportingYear) || Number(reportingYear) < 1990 || Number(reportingYear) > 2200 ||
          periodStart > periodEnd || asOfDate < periodStart || asOfDate > periodEnd) {
        return "Enter a reporting year from 1990 to 2200 and a balance-as-of date within the reporting period.";
      }
      const checked = validateAmounts();
      if (checked.ok === false) return checked.message;
      if (requireInitialPosition && !outstanding.trim()) {
        return "Enter the outstanding financing amount to continue.";
      }
    } else {
      setWarnings([]);
    }
    return null;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    const problem = validateForm();
    if (problem) {
      setError(problem);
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

  function cancel() {
    if (onCancel) onCancel();
    else navigate(FINANCING_REGISTER_PATH);
  }

  return (
    <div className={embedded || hideChrome ? "space-y-4" : "mx-auto max-w-3xl space-y-5"}>
      {!embedded && !hideChrome ? (
        <div className="flex items-start gap-3">
          <Landmark className="mt-1 h-7 w-7 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#1D9E75]">Sustainable Finance & Risk</p>
            <h1 className="mt-0.5 text-[28px] font-bold tracking-[-0.03em] text-[#10221C]">New financing facility</h1>
          </div>
        </div>
      ) : null}

      <form id={formId} className={`${embedded || hideChrome ? "space-y-6" : `${cardClass} space-y-6 p-6`}`} onSubmit={onSubmit}>
        <section className="space-y-4">
          <h2 className="text-[16px] font-bold text-[#10221C]">Facility details</h2>
          {!fixedCounterpartyId ? (
            <SearchableCounterpartySelect parties={parties} value={counterpartyId} onChange={setCounterpartyId} />
          ) : (
            <div>
              <FieldLabel label="Counterparty" hint={FIELD_HELP.counterparty} />
              <p className="text-[14px] text-[#31433E]">{parties.find((row) => row.id === counterpartyId)?.name || "Selected counterparty"}</p>
            </div>
          )}
          {!fixedCounterpartyId ? (
            <div>
              <button className={quietButtonClass} type="button" onClick={() => setAddingCounterparty((value) => !value)}>
                {addingCounterparty ? "Cancel counterparty creation" : "Add new counterparty"}
              </button>
              {addingCounterparty ? (
                <div className="mt-3 rounded-lg border border-[#E6EBE8] p-4">
                  <AddCounterpartyForm
                    nested
                    submitLabel="Save Counterparty"
                    onCancel={() => setAddingCounterparty(false)}
                    onSelectExisting={(row) => {
                      setParties((current) => current.some((item) => item.id === row.id) ? current : [...current, row]);
                      setCounterpartyId(row.id);
                      setAddingCounterparty(false);
                    }}
                    onCreated={(row) => {
                      setParties((current) => [...current.filter((item) => item.id !== row.id), row]);
                      setCounterpartyId(row.id);
                      setAddingCounterparty(false);
                    }}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <FieldLabel label="Facility reference" hint={FIELD_HELP.facilityReference} htmlFor="facility-reference" />
              <input id="facility-reference" className={controlClass} value={reference} onChange={(event) => setReference(event.target.value)} required maxLength={128} placeholder="Loan or investment reference" />
            </div>
            <div>
              <FieldLabel label="Financing instrument" hint={FIELD_HELP.financingInstrument} htmlFor="facility-instrument" />
              <select id="facility-instrument" className={controlClass} value={instrumentType} onChange={(event) => setInstrumentType(event.target.value)}>
                {INSTRUMENT_TYPES.map((item) => <option key={item} value={item}>{INSTRUMENT_LABELS[item]}</option>)}
              </select>
            </div>
            {instrumentType === "other" ? (
              <div className="md:col-span-2">
                <FieldLabel label="Other instrument description" htmlFor="facility-other-instrument" />
                <input id="facility-other-instrument" className={controlClass} value={otherDescription} onChange={(event) => setOtherDescription(event.target.value)} required maxLength={500} />
              </div>
            ) : null}
            <div className="md:col-span-2">
              <FieldLabel label="Use of proceeds" hint={FIELD_HELP.useOfProceeds} htmlFor="facility-purpose" />
              <input id="facility-purpose" className={controlClass} value={purpose} onChange={(event) => setPurpose(event.target.value)} />
            </div>
            <div>
              <FieldLabel label="Currency" hint={FIELD_HELP.currency} htmlFor="facility-currency" />
              <input id="facility-currency" className={controlClass} maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} required />
            </div>
            <div>
              <FieldLabel label="Status" hint={FIELD_HELP.status} htmlFor="facility-status" />
              <select id="facility-status" className={controlClass} value={status} onChange={(event) => setStatus(event.target.value)}>
                {FACILITY_STATUSES.map((item) => <option key={item} value={item}>{FACILITY_STATUS_LABELS[item]}</option>)}
              </select>
              {STATUS_HELP[status] ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#64748B]">
                  <FieldHint label={FACILITY_STATUS_LABELS[status] || status} text={STATUS_HELP[status]} />
                  {FACILITY_STATUS_LABELS[status] || status}
                </p>
              ) : null}
            </div>
            <div>
              <FieldLabel label="Origination date" hint={FIELD_HELP.originationDate} htmlFor="facility-origination" />
              <input id="facility-origination" className={controlClass} type="date" value={origination} onChange={(event) => setOrigination(event.target.value)} />
            </div>
            <div>
              <FieldLabel label="Maturity date" hint={FIELD_HELP.maturityDate} htmlFor="facility-maturity" />
              <input id="facility-maturity" className={controlClass} type="date" value={maturity} onChange={(event) => setMaturity(event.target.value)} />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-1.5">
            <h2 className="text-[16px] font-bold text-[#10221C]">Financing balances</h2>
            <FieldHint label="Financing balances" text={FIELD_HELP.financingBalances} />
          </div>
          <label className="flex items-center gap-2 text-[14px] font-medium text-[#31433E]">
            <input
              type="checkbox"
              checked={includePosition || requireInitialPosition}
              disabled={requireInitialPosition}
              onChange={(event) => setIncludePosition(event.target.checked)}
            />
            Enter financing amounts now
          </label>
          {includePosition || requireInitialPosition ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <FieldLabel label="Reporting year" hint={FIELD_HELP.reportingYear} htmlFor="facility-year" />
                <input id="facility-year" className={controlClass} inputMode="numeric" value={reportingYear} onChange={(event) => onYear(event.target.value)} required />
              </div>
              <div>
                <FieldLabel label="Balance as of" hint={FIELD_HELP.balanceAsOf} htmlFor="facility-as-of" />
                <input id="facility-as-of" className={controlClass} type="date" value={asOfDate} onChange={(event) => setAsOfDate(event.target.value)} required />
              </div>
              <div>
                <FieldLabel label="Reporting period start" hint={FIELD_HELP.reportingPeriod} htmlFor="facility-period-start" />
                <input id="facility-period-start" className={controlClass} type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} required />
              </div>
              <div>
                <FieldLabel label="Reporting period end" hint={FIELD_HELP.reportingPeriod} htmlFor="facility-period-end" />
                <input id="facility-period-end" className={controlClass} type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} required />
              </div>
              <div>
                <FieldLabel label="Committed amount" hint={FIELD_HELP.committedAmount} htmlFor="facility-committed" />
                <input id="facility-committed" className={amountInputClass} inputMode="decimal" value={committed} onChange={(event) => setCommitted(event.target.value)} placeholder="Leave blank if unknown" />
              </div>
              <div>
                <FieldLabel label="Disbursed amount" hint={FIELD_HELP.disbursedAmount} htmlFor="facility-disbursed" />
                <input id="facility-disbursed" className={amountInputClass} inputMode="decimal" value={disbursed} onChange={(event) => setDisbursed(event.target.value)} placeholder="Leave blank if unknown" />
              </div>
              <div>
                <FieldLabel label="Outstanding amount" hint={FIELD_HELP.outstandingAmount} htmlFor="facility-outstanding" />
                <input id="facility-outstanding" className={amountInputClass} inputMode="decimal" value={outstanding} onChange={(event) => setOutstanding(event.target.value)} placeholder="Leave blank if unknown" />
              </div>
              <div className="md:col-span-2">
                <button className="text-[13px] font-semibold text-[#0F6E56] hover:underline" type="button" onClick={() => setAdvancedOpen((value) => !value)}>
                  {advancedOpen ? "Hide advanced financing details" : "Advanced financing details"}
                </button>
                {advancedOpen ? (
                  <div className="mt-3">
                    <FieldLabel label="Taxonomy assessment amount" hint={FIELD_HELP.taxonomyAssessmentAmount} htmlFor="facility-taxonomy" />
                    <input id="facility-taxonomy" className={amountInputClass} inputMode="decimal" value={taxonomy} onChange={(event) => setTaxonomy(event.target.value)} placeholder="Leave blank if unknown" />
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>

        {warnings.length ? (
          <div className="rounded-lg border border-[#F3E6C4] bg-[#FBF8F1] px-3 py-2 text-[14px] text-[#6B5420]">
            <p className="font-semibold">Review warnings</p>
            <ul className="mt-1 list-disc pl-5">{warnings.map((note) => <li key={note}>{note}</li>)}</ul>
            <p className="mt-1">These amounts will be stored as entered. Nothing is corrected automatically.</p>
          </div>
        ) : null}
        {error ? <p className="text-[14px] text-[#7A3030]" role="alert">{error}</p> : null}

        {hideActions ? (
          <button className="sr-only" type="submit" disabled={saving}>{saving ? "Saving…" : "Save Facility"}</button>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <button className={quietButtonClass} type="button" disabled={saving} onClick={cancel}>Cancel</button>
            <button className={buttonClass} type="submit" disabled={saving}>{saving ? "Saving…" : "Save Facility"}</button>
          </div>
        )}
      </form>

      {!embedded && !hideChrome ? (
        <p className="text-[13px] text-[#64748B]">
          <Link className="font-semibold text-[#0F6E56] hover:underline" to={FINANCING_REGISTER_PATH}>Back to register</Link>
        </p>
      ) : null}
    </div>
  );
}
