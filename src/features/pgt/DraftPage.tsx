import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Info, Layers, Plus } from "lucide-react";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useOrganization } from "@/contexts/OrganizationContext";
import NewFacilityPage from "@/features/financing-register/NewFacilityPage";
import { listFinancingOptions } from "@/features/financing-register/api";
import { financingOptionLabel } from "@/features/financing-register/labels";
import { financingRegisterFeatureEnabled } from "@/features/financing-register/access";
import type { FinancingOption } from "@/features/financing-register/types";
import { createAssessment, getCatalogue } from "./api";
import { FinancingPositionPicker } from "./FinancingPositionPicker";
import { explicitlySelectedPosition, financingPositionQuery, isPositionAmountBasis } from "./financingPositions";
import { useCanWriteRegister, useFinancingPositions, useWorkspaceReportingYear } from "./useFinancingPositions";
import { AMOUNT_BASIS_LABELS } from "./rules";
import { canEditPgt } from "./access";
import { AMOUNT_BASES, PGT_PATH } from "./types";
import { cardClass, controlClass, iconClass, labelClass, quietButtonClass } from "./ui";
import { WizardActions, WizardFrame, type WizardSummary } from "./WizardFrame";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The draft could not be created.";
}

function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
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
  const [instanceId, setInstanceId] = useState(params.get("financing_instance_id") || "");
  const [instanceNote, setInstanceNote] = useState("");
  const launchedYear = params.get("reporting_year");
  const initialYear = launchedYear && /^\d{4}$/.test(launchedYear) ? launchedYear : String(workspaceYear);
  const [reportingYear, setReportingYear] = useState(initialYear);
  const [periodStart, setPeriodStart] = useState(`${initialYear}-01-01`);
  const [periodEnd, setPeriodEnd] = useState(`${initialYear}-12-31`);
  const [currency, setCurrency] = useState((params.get("currency") || "PKR").toUpperCase());
  const [basis, setBasis] = useState("outstanding_financing");
  const [positionId, setPositionId] = useState(params.get("financing_snapshot_id") || "");
  const [loadingParties, setLoadingParties] = useState(true);
  const [loadingInstances, setLoadingInstances] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showCreateFacility, setShowCreateFacility] = useState(false);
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

  useEffect(() => {
    const snapshotId = launchedSnapshot.current;
    if (!snapshotId || positionId) return;
    if (positions.items.some((row) => row.id === snapshotId)) setPositionId(snapshotId);
  }, [positions.items, positionId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listCounterparties(), getCatalogue()])
      .then(([rows, catalogue]) => {
        if (cancelled) return;
        setParties(rows);
        setVersion(catalogue.methodology_version);
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      })
      .finally(() => {
        if (!cancelled) setLoadingParties(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!counterpartyId) {
      setOptions([]);
      setInstanceId("");
      setInstanceNote("");
      return;
    }
    let cancelled = false;
    setLoadingInstances(true);
    setInstanceNote("");
    listFinancingOptions(counterpartyId)
      .then((page) => {
        if (cancelled) return;
        setOptions(page.items);
        const preset = presetInstance.current;
        const available = (id: string) => page.items.some((row) => row.financing_instance_id === id);
        setInstanceId((previous) => available(previous) ? previous : preset && available(preset) ? preset : "");
        if (page.items.length === 0) {
          setInstanceNote(
            "No registered facility or trusted PCAF financing is available for this borrower.",
          );
        }
      })
      .catch((exc: unknown) => {
        if (cancelled) return;
        setOptions([]);
        setInstanceId("");
        setInstanceNote(messageFrom(exc));
      })
      .finally(() => {
        if (!cancelled) setLoadingInstances(false);
      });
    return () => {
      cancelled = true;
    };
  }, [counterpartyId]);

  function onYear(value: string) {
    setPositionId("");
    setReportingYear(value);
    if (/^\d{4}$/.test(value)) {
      setPeriodStart(`${value}-01-01`);
      setPeriodEnd(`${value}-12-31`);
    }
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
          ...(selectedPosition ? { financing_snapshot_id: selectedPosition.id } : {}),
        },
        idempotencyKey,
      );
      navigate(`${PGT_PATH}/assessments/${created.id}${continueAfter.current ? "?step=2" : ""}`);
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const partyName = parties.find((row) => row.id === counterpartyId)?.name || "Not selected";
  const summary: WizardSummary = {
    counterparty: partyName,
    financing: selected ? financingOptionLabel(selected, options.indexOf(selected)) : "Not selected",
    activities: 0,
    period: periodStart && periodEnd ? `${formatDay(periodStart)} – ${formatDay(periodEnd)}` : reportingYear || "Not selected",
    methodology: version || "Loading",
    workflow: "Draft",
  };

  return (
    <WizardFrame step={1} maxStep={1} onStep={() => undefined} summary={summary}>
      <form className={`${cardClass} p-6`} onSubmit={onSubmit}>
        <h2 className="flex items-center gap-2 text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">
          <Layers className="h-5 w-5 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
          Borrower & financing
        </h2>
        <p className="mt-2 text-[14px] leading-6 text-[#5C6B66]">
          Select a registered financing facility or a trusted PCAF financing identity for this borrower. A financing position is not bound automatically. Methodology version: {version || "loading"}.
        </p>
        {loadingParties ? <p className="mt-5 text-[14px] text-[#64748B]">Loading counterparties…</p> : null}
        {!loadingParties && parties.length === 0 ? <p className="mt-5 text-[14px] text-[#64748B]">No counterparties are available for this organisation.</p> : null}
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <label>
            <span className={labelClass}>Counterparty</span>
            <select className={controlClass} value={counterpartyId} onChange={(event) => {
              presetInstance.current = null;
              setPositionId("");
              setOptions([]);
              setInstanceId("");
              setCounterpartyId(event.target.value);
            }} required>
              <option value="">Select a counterparty</option>
              {parties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>
          <label>
            <span className={labelClass}>Financing</span>
            <select className={controlClass} value={instanceId} onChange={(event) => { setPositionId(""); setInstanceId(event.target.value); }} disabled={loadingInstances || !options.length} required>
              <option value="">{loadingInstances ? "Loading trusted financing…" : "Select financing"}</option>
              {options.map((row, index) => (
                <option key={row.financing_instance_id} value={row.financing_instance_id}>
                  {financingOptionLabel(row, index)}
                </option>
              ))}
            </select>
            <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-[#64748B]">
              <Info className={`${iconClass} mt-0.5`} strokeWidth={1.75} aria-hidden />
              Facilities and trusted PCAF identities are listed together. Duplicate matches appear once.
            </p>
          </label>
          {instanceNote ? <p className="rounded-lg border border-[#F3E6C4] bg-[#FBF8F1] px-3 py-2 text-[14px] leading-6 text-[#6B5420] md:col-span-2">{instanceNote}</p> : null}
          {canEditAssessment && canWriteRegister && counterpartyId && !loadingInstances ? (
            <div className="md:col-span-2">
              <button className={quietButtonClass} type="button" onClick={() => setShowCreateFacility(true)}>
                <Plus className={iconClass} strokeWidth={1.75} aria-hidden />
                Create facility
              </button>
            </div>
          ) : null}
          <label>
            <span className={labelClass}>Assessment reporting year</span>
            <input className={controlClass} inputMode="numeric" value={reportingYear} onChange={(event) => onYear(event.target.value)} required />
            <span className="mt-1 block text-[13px] text-[#64748B]">Workspace reporting year: {workspaceYear}. Changing the assessment year does not change the workspace.</span>
          </label>
          <label>
            <span className={labelClass}>Currency</span>
            <input className={controlClass} maxLength={3} value={currency} onChange={(event) => { setPositionId(""); setCurrency(event.target.value); }} required />
          </label>
          <label>
            <span className={labelClass}>Period start</span>
            <input className={controlClass} type="date" value={periodStart} onChange={(event) => { setPositionId(""); setPeriodStart(event.target.value); }} required />
          </label>
          <label>
            <span className={labelClass}>Period end</span>
            <input className={controlClass} type="date" value={periodEnd} onChange={(event) => { setPositionId(""); setPeriodEnd(event.target.value); }} required />
          </label>
          <label className="md:col-span-2">
            <span className={labelClass}>Amount basis</span>
            <select className={controlClass} value={basis} onChange={(event) => { setPositionId(""); setBasis(event.target.value); }}>
              {AMOUNT_BASES.map((item) => <option key={item} value={item}>{AMOUNT_BASIS_LABELS[item]}</option>)}
            </select>
          </label>
        </div>
        {selected ? (
          <section className="mt-5 space-y-3 border-t border-[#EEF2F1] pt-4">
            <h3 className="text-[16px] font-bold text-[#10221C]">Financing position</h3>
            {query ? (
              <FinancingPositionPicker
                query={query}
                lookup={positions}
                selectedId={selectedPosition?.id || ""}
                onSelect={setPositionId}
                onRefresh={() => { setPositionId(""); positions.refresh(); }}
                addFacilityId={canWriteRegister ? facilityId || undefined : undefined}
                busy={saving}
              />
            ) : (
              <p className="text-sm text-slate-600">
                {!isPositionAmountBasis(basis) ? "This amount basis is not supported by register positions."
                  : !facilityId && selected.source === "pcaf" ? "This trusted legacy PCAF financing has no registered position to link."
                  : !canEditAssessment || !registerEnabled ? "Position selection is unavailable."
                  : currencyMismatch ? `The facility currency is ${facilityCurrency}; a position cannot be linked in ${assessmentCurrency}.`
                  : "Enter a valid assessment reporting year, period and currency to find matching positions."}
              </p>
            )}
            {!selectedPosition ? <p className="text-sm text-[#64748B]">This draft can be saved without a linked position.</p> : null}
          </section>
        ) : null}
        {error ? <p className="mt-3 text-[14px] text-[#7A3030]" role="alert">{error}</p> : null}
        <WizardActions
          backLabel="Cancel"
          onBack={() => navigate(PGT_PATH)}
          saveType="submit"
          saveDisabled={saving || !canEditAssessment || loadingInstances || !selected || !version}
          onSave={() => { continueAfter.current = false; }}
          saveLabel={saving ? "Creating…" : "Save draft"}
          continueType="submit"
          continueDisabled={saving || !canEditAssessment || loadingInstances || !selected || !version}
          onContinue={() => {
            continueAfter.current = true;
          }}
        />
      </form>

      <Dialog open={showCreateFacility} onOpenChange={setShowCreateFacility}>
          <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto" aria-describedby={undefined}>
            <DialogTitle>Create financing facility</DialogTitle>
            <NewFacilityPage
              embedded
              fixedCounterpartyId={counterpartyId}
              defaultCurrency={currency.toUpperCase()}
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
            <p className="mt-3 text-[12px] text-[#64748B]">After creation you return here with the new facility selected. Assessment fields you already entered are kept.</p>
          </DialogContent>
      </Dialog>
    </WizardFrame>
  );
}
