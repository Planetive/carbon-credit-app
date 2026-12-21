import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useOrganization } from "@/contexts/OrganizationContext";
import { FieldHint, FieldLabel } from "@/features/financing-register/FieldHint";
import NewFacilityPage from "@/features/financing-register/NewFacilityPage";
import { formatMoney, listFinancingOptions } from "@/features/financing-register/api";
import { financingOptionLabel } from "@/features/financing-register/labels";
import { financingRegisterFeatureEnabled } from "@/features/financing-register/access";
import type { FinancingOption } from "@/features/financing-register/types";
import { createAssessment, getCatalogue } from "./api";
import { assessmentWorkspacePath } from "./catalogueLibrary";
import { FinancingPositionPicker } from "./FinancingPositionPicker";
import { LoanBalanceEntryModal } from "./LoanBalanceEntryModal";
import { PGT_FIELD_HELP } from "./fieldHelp";
import { explicitlySelectedPosition, financingPositionQuery, isPositionAmountBasis, positionAmount, positionAmountLabel } from "./financingPositions";
import { useCanWriteRegister, useFinancingPositions, useWorkspaceReportingYear } from "./useFinancingPositions";
import { AMOUNT_BASIS_LABELS } from "./rules";
import { canEditPgt } from "./access";
import { AMOUNT_BASES, PGT_PATH } from "./types";
import { cardClass, controlClass, iconClass, quietButtonClass } from "./ui";
import { WizardActions, WizardFrame, type WizardSummary } from "./WizardFrame";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The draft could not be created.";
}

export default function DraftPage() {
  const { currentOrganization } = useOrganization();
  return <DraftForm key={currentOrganization?.id} />;
}

function DraftForm() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { currentOrganization } = useOrganization();
  const workspaceYear = useWorkspaceReportingYear();
  const [parties, setParties] = useState<CounterpartyOut[]>([]);
  const [version, setVersion] = useState("");
  const [counterpartyId, setCounterpartyId] = useState(params.get("counterparty_id") || "");
  const [options, setOptions] = useState<FinancingOption[]>([]);
  const [facilityQuery, setFacilityQuery] = useState("");
  const [instanceId, setInstanceId] = useState(params.get("financing_instance_id") || "");
  const [instanceNote, setInstanceNote] = useState("");
  const launchedActivity = (params.get("activity_code") || "").trim();
  const launchedYear = params.get("reporting_year");
  const initialYear = launchedYear && /^\d{4}$/.test(launchedYear) ? launchedYear : String(workspaceYear);
  const [reportingYear, setReportingYear] = useState(initialYear);
  const [periodStart, setPeriodStart] = useState(`${initialYear}-01-01`);
  const [periodEnd, setPeriodEnd] = useState(`${initialYear}-12-31`);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [currency, setCurrency] = useState((params.get("currency") || "PKR").toUpperCase());
  const [basis, setBasis] = useState("outstanding_financing");
  const [positionId, setPositionId] = useState(params.get("financing_snapshot_id") || "");
  const [loadingParties, setLoadingParties] = useState(true);
  const [loadingInstances, setLoadingInstances] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showCreateFacility, setShowCreateFacility] = useState(false);
  const [showAmountEntry, setShowAmountEntry] = useState(false);
  const continueAfter = useRef(false);
  const submitting = useRef(false);
  const presetInstance = useRef(params.get("financing_instance_id"));
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);
  const canEditAssessment = canEditPgt({
    role: currentOrganization?.role || "viewer",
    permissions: { ...currentOrganization?.permissions },
    userId: null,
  });
  const canWriteRegister = useCanWriteRegister();
  const selected = options.find((row) => row.financing_instance_id === instanceId);
  const facilityId = selected?.facility_id;
  const facilityCurrency = selected?.currency;
  const assessmentCurrency = currency.toUpperCase();
  const differentCurrency = !!facilityCurrency && assessmentCurrency !== facilityCurrency;
  const currencyMismatch = /^[A-Z]{3}$/.test(assessmentCurrency) && differentCurrency;
  const registerEnabled = financingRegisterFeatureEnabled();
  const query = registerEnabled && canEditAssessment && facilityId && !differentCurrency ? financingPositionQuery({
    counterparty_id: counterpartyId,
    financing_instance_id: instanceId,
    reporting_year: Number(reportingYear),
    period_start: periodStart,
    period_end: periodEnd,
    currency: assessmentCurrency,
    amount_basis: basis,
  }) : null;
  const positions = useFinancingPositions(query);
  const selectedPosition = explicitlySelectedPosition(positions.items, positionId);
  const launchedSnapshot = useRef(params.get("financing_snapshot_id"));
  const partyName = parties.find((row) => row.id === counterpartyId)?.name || "Not selected";
  const filteredOptions = useMemo(() => {
    const needle = facilityQuery.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((row) => {
      if (row.financing_instance_id === instanceId) return true;
      const label = financingOptionLabel(row).toLowerCase();
      const borrower = (parties.find((party) => party.id === row.counterparty_id)?.name || "").toLowerCase();
      return label.includes(needle) || borrower.includes(needle) || (row.instrument_label || "").toLowerCase().includes(needle);
    });
  }, [facilityQuery, instanceId, options, parties]);

  useEffect(() => {
    if (positionId) return;
    const snapshotId = launchedSnapshot.current;
    if (snapshotId && positions.items.some((row) => row.id === snapshotId)) setPositionId(snapshotId);
    else if (positions.items.length === 1) setPositionId(positions.items[0].id);
  }, [positions.items, positionId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listCounterparties(), getCatalogue(), listFinancingOptions()])
      .then(([rows, catalogue, financing]) => {
        if (cancelled) return;
        setParties(rows);
        setVersion(catalogue.methodology_version);
        setOptions(financing.items);
        const preset = presetInstance.current;
        if (preset && financing.items.some((row) => row.financing_instance_id === preset)) {
          const option = financing.items.find((row) => row.financing_instance_id === preset);
          setInstanceId(preset);
          if (option) {
            setCounterpartyId(option.counterparty_id);
            if (option.currency) setCurrency(option.currency);
          }
        }
        if (financing.items.length === 0) {
          setInstanceNote("No registered facility or supported historical PCAF financing is available.");
        }
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingParties(false);
          setLoadingInstances(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function onYear(value: string) {
    setPositionId("");

    setReportingYear(value);
    if (/^\d{4}$/.test(value)) {
      setPeriodStart(`${value}-01-01`);
      setPeriodEnd(`${value}-12-31`);
    }
  }

  function selectFacility(id: string) {
    setInstanceId(id);
    setPositionId("");

    const option = options.find((row) => row.financing_instance_id === id);
    if (!option) return;
    setCounterpartyId(option.counterparty_id);
    if (option.currency) setCurrency(option.currency);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !canEditAssessment || loadingInstances || !selected || !version) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      const created = await createAssessment(
        {
          counterparty_id: counterpartyId,
          financing_instance_id: instanceId,
          reporting_year: Number(reportingYear),
          period_start: periodStart,
          period_end: periodEnd,
          methodology_version: version,
          currency: assessmentCurrency,
          amount_basis: basis,
          ...(selectedPosition && selectedAmount !== null ? { financing_snapshot_id: selectedPosition.id } : {}),
        },
        idempotencyKey,
      );
      navigate(assessmentWorkspacePath(created.id, {
        stage: continueAfter.current || launchedActivity ? (continueAfter.current ? 2 : 1) : undefined,
        activityCode: launchedActivity || null,
      }));
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const selectedAmount = selectedPosition ? positionAmount(selectedPosition, isPositionAmountBasis(basis) ? basis : "outstanding_financing") : null;
  const summary: WizardSummary = {
    counterparty: partyName,
    financing: selected ? financingOptionLabel(selected, options.indexOf(selected)) : "Not selected",
    activities: 0,
    period: `${periodStart} – ${periodEnd}`,
    methodology: version || "Loading",
    workflow: "Draft",
    amount: selectedAmount == null ? "Financing amount missing" : formatMoney(selectedAmount, assessmentCurrency),
    reportingYear,
  };

  return (
    <WizardFrame step={1} maxStep={1} onStep={() => undefined} summary={summary}>
      <form className={`${cardClass} space-y-5 p-6`} onSubmit={onSubmit}>
        <div>
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">Which financing are you assessing?</h2>
          {launchedActivity ? (
            <p className="mt-2 text-[14px] leading-6 text-[#31433E]">
              Activity {launchedActivity} will be preselected after this financing is selected and the draft is created. Facility selection and validation stay required.
            </p>
          ) : null}
        </div>
        {loadingParties ? <p className="text-[14px] text-[#64748B]">Loading financing…</p> : null}
        <div>
          <FieldLabel label="Borrower" htmlFor="pgt-borrower" />
          <select
            id="pgt-borrower"
            className={controlClass}
            value={counterpartyId}
            onChange={(event) => {
              setCounterpartyId(event.target.value);
              setInstanceId("");
              setPositionId("");

            }}
          >
            <option value="">Select a borrower</option>
            {parties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel label="Financing facility" hint={PGT_FIELD_HELP.financingFacility} htmlFor="pgt-facility-search" />
          <input
            id="pgt-facility-search"
            className={`${controlClass} mb-2`}
            value={facilityQuery}
            onChange={(event) => setFacilityQuery(event.target.value)}
            placeholder="Search by facility, borrower or instrument"
          />
          <select
            className={controlClass}
            value={instanceId}
            onChange={(event) => selectFacility(event.target.value)}
            disabled={loadingInstances || !filteredOptions.length}
            required
          >
            <option value="">{loadingInstances ? "Loading financing…" : "Select a financing facility"}</option>
            {filteredOptions.filter((row) => !counterpartyId || row.counterparty_id === counterpartyId).map((row, index) => (
              <option key={row.financing_instance_id} value={row.financing_instance_id}>
                {financingOptionLabel(row, index)} · {parties.find((party) => party.id === row.counterparty_id)?.name || "Borrower"}
              </option>
            ))}
          </select>
        </div>
        {selected ? (
          <dl className="grid gap-3 rounded-lg bg-[#F7FCFA] p-4 text-[14px] md:grid-cols-2">
            <div><dt className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Borrower</dt><dd className="mt-1 font-semibold text-[#10221C]">{partyName}</dd></div>
            <div><dt className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Facility reference</dt><dd className="mt-1 font-semibold text-[#10221C]">{selected.facility_reference || financingOptionLabel(selected)}</dd></div>
            <div><dt className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Instrument</dt><dd className="mt-1 font-semibold text-[#10221C]">{selected.instrument_other_description || selected.instrument_label || selected.instrument_type || "PCAF financing"}</dd></div>
            <div><dt className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Currency</dt><dd className="mt-1 font-semibold text-[#10221C]">{assessmentCurrency}</dd></div>
          </dl>
        ) : null}
        {instanceNote ? <p className="rounded-lg border border-[#F3E6C4] bg-[#FBF8F1] px-3 py-2 text-[14px] leading-6 text-[#6B5420]">{instanceNote}</p> : null}
        {canEditAssessment && canWriteRegister && counterpartyId ? (
          <button className={quietButtonClass} type="button" onClick={() => setShowCreateFacility(true)}>
            <Plus className={iconClass} strokeWidth={1.75} aria-hidden />
            Create facility
          </button>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <FieldLabel label="Reporting year" htmlFor="pgt-year" />
            <input id="pgt-year" className={controlClass} inputMode="numeric" value={reportingYear} onChange={(event) => onYear(event.target.value)} required />
            <p className="mt-1 text-[13px] text-[#64748B]">Workspace year: {workspaceYear}{Number(reportingYear) !== workspaceYear ? " (assessment year differs from workspace year)" : ""}.</p>
          </div>
          <div>
            <FieldLabel label="Amount basis" hint={PGT_FIELD_HELP.amountBasis} htmlFor="pgt-basis" />
            <select id="pgt-basis" className={controlClass} value={basis} onChange={(event) => { setPositionId("");  setBasis(event.target.value); }}>
              {AMOUNT_BASES.map((item) => <option key={item} value={item}>{AMOUNT_BASIS_LABELS[item]}</option>)}
            </select>
          </div>
        </div>
        {selected ? (
          <section className="space-y-3">
            <div className="flex items-center gap-1.5">
              <h3 className="text-[16px] font-bold text-[#10221C]">Loan balance</h3>
              <FieldHint label="Financing balance" text={PGT_FIELD_HELP.financingBalance} />
            </div>
            {query ? (
              <>
<FinancingPositionPicker
                query={query}
                lookup={positions}
                selectedId={selectedPosition?.id || ""}
                onSelect={(id) => { setPositionId(id);  }}
                onRefresh={() => { setPositionId("");  positions.refresh(); }}
                addFacilityId={canWriteRegister ? facilityId || undefined : undefined}
                busy={saving}
              />
              {canWriteRegister && facilityId ? <button className={quietButtonClass} type="button" onClick={() => setShowAmountEntry(true)}>Enter financing amounts</button> : null}
              </>
            ) : (
              <p className="text-sm text-[#5C6B66]">
                {!isPositionAmountBasis(basis) ? "This amount basis is not supported by register positions. You can continue without a loan balance."
                  : !facilityId && selected.source === "pcaf" ? "This historical PCAF financing has no registered balance. Enter financing amounts or continue without an amount."
                  : !canEditAssessment || !registerEnabled ? "Position selection is unavailable."
                  : currencyMismatch ? `The facility currency is ${facilityCurrency}; a loan balance cannot be confirmed in ${assessmentCurrency}.`
                  : "Enter a valid reporting year, period and currency to find matching balances."}
              </p>
            )}
            {query && positions.status === "ready" && positions.items.length === 0 ? (
              <p className="rounded-lg border border-[#F3E6C4] bg-[#FBF8F1] px-3 py-2 text-[14px] text-[#6B5420]">
                No compatible financing balance matches this year, period and currency. Financing amount missing. Enter financing amounts or continue without an amount.
              </p>
            ) : null}
            {selectedPosition ? (
              <label className="flex items-start gap-2 text-[14px] text-[#31433E]">

                <span>
                  Selected assessment amount: {selectedAmount == null ? "Financing amount missing" : formatMoney(selectedAmount, assessmentCurrency)}.
                </span>
              </label>
            ) : (
              <p className="text-sm text-[#64748B]">Financing amount missing. Continue without an amount or enter financing amounts.</p>
            )}
          </section>
        ) : null}
        <div>
          <button className="text-[13px] font-semibold text-[#0F6E56] hover:underline" type="button" onClick={() => setAdvancedOpen((value) => !value)}>
            {advancedOpen ? "Hide reporting period and advanced settings" : "Reporting period and advanced settings"}
          </button>
          {advancedOpen ? (
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <div>
                <FieldLabel label="Period start" htmlFor="pgt-period-start" />
                <input id="pgt-period-start" className={controlClass} type="date" value={periodStart} onChange={(event) => { setPositionId("");  setPeriodStart(event.target.value); }} required />
              </div>
              <div>
                <FieldLabel label="Period end" htmlFor="pgt-period-end" />
                <input id="pgt-period-end" className={controlClass} type="date" value={periodEnd} onChange={(event) => { setPositionId("");  setPeriodEnd(event.target.value); }} required />
              </div>
              <div>
                <FieldLabel label="Currency" htmlFor="pgt-currency" />
                <input id="pgt-currency" className={controlClass} maxLength={3} value={currency} onChange={(event) => { setPositionId("");  setCurrency(event.target.value); }} required />
              </div>
            </div>
          ) : null}
        </div>
        {error ? <p className="text-[14px] text-[#7A3030]" role="alert">{error}</p> : null}
        <WizardActions
          backLabel="Cancel"
          onBack={() => navigate(PGT_PATH)}
          saveType="submit"
          saveDisabled={saving || !canEditAssessment || loadingInstances || !selected || !version}
          onSave={() => { continueAfter.current = false; }}
          saveLabel={saving ? "Creating…" : "Save draft"}
          continueType="submit"
          continueLabel={selectedPosition && selectedAmount !== null ? "Confirm financing amount and continue" : "Continue without amount"}
          continueDisabled={saving || !canEditAssessment || loadingInstances || !selected || !version}
          onContinue={() => {
            continueAfter.current = true;
          }}
        />
      </form>

      {query && facilityId && canWriteRegister ? <LoanBalanceEntryModal open={showAmountEntry} onOpenChange={setShowAmountEntry} facilityId={facilityId} query={query} onSaved={() => positions.refresh()} /> : null}
      <Dialog open={showCreateFacility} onOpenChange={setShowCreateFacility}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto" aria-describedby={undefined}>
          <DialogTitle>Create financing facility</DialogTitle>
          <NewFacilityPage
            embedded
            fixedCounterpartyId={counterpartyId}
            defaultCurrency={currency.toUpperCase()}
            defaultReportingYear={reportingYear}
            defaultPeriodStart={periodStart}
            defaultPeriodEnd={periodEnd}
            defaultIncludePosition
            onCancel={() => setShowCreateFacility(false)}
            onCreated={(facility) => {
              setShowCreateFacility(false);
              setPositionId("");

              setInstanceId(facility.instance_key);
              setOptions((rows) => {
                if (rows.some((row) => row.financing_instance_id === facility.instance_key)) return rows;
                return [
                  {
                    financing_instance_id: facility.instance_key,
                    source: "facility",
                    facility_id: facility.id,
                    facility_reference: facility.facility_reference,
                    counterparty_id: counterpartyId,
                    instrument_type: facility.instrument_type,
                    instrument_label: facility.instrument_label,
                    instrument_other_description: facility.instrument_other_description,
                    currency: facility.currency,
                  },
                  ...rows,
                ];
              });
              setInstanceNote("");
            }}
          />
        </DialogContent>
      </Dialog>
    </WizardFrame>
  );
}
