import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { financingRegisterFeatureEnabled } from "@/features/financing-register/access";
import NewFacilityPage from "@/features/financing-register/NewFacilityPage";
import {
  defaultInstrumentForPcafAssetClass,
  equityAmountBasisNote,
  instrumentSupportsPcafAssetClass,
} from "@/features/financing-register/instrumentMapping";
import type { Facility } from "@/features/financing-register/types";
import { listPcafFinancingFacilities, listPcafFinancingPositions } from "./api";
import {
  calendarPeriodForYear,
  pcafLoanSupportsFacilityBinding,
  type PcafBindingSelection,
  type PcafFacilityOption,
  type PcafFinancingPosition,
} from "./pcafFinancingBinding";

type FinancingChoice = "existing" | "register" | "manual";

export function PcafFinancingPositionPanel({
  loanType,
  counterpartyId,
  reportingYear,
  selection,
  currentOutstanding,
  preferredFacilityId,
  preferredSnapshotId,
  counterpartyType,
  onSelect,
  onClear,
}: {
  loanType: string;
  counterpartyId?: string | null;
  reportingYear: number;
  selection: PcafBindingSelection | null;
  currentOutstanding?: number | null;
  preferredFacilityId?: string | null;
  preferredSnapshotId?: string | null;
  counterpartyType?: string | null;
  onSelect: (selection: PcafBindingSelection) => void;
  onClear: () => void;
}) {
  const enabled = financingRegisterFeatureEnabled();
  const supported = pcafLoanSupportsFacilityBinding(loanType);
  const [choice, setChoice] = useState<FinancingChoice>(selection || preferredFacilityId ? "existing" : "manual");
  const [facilities, setFacilities] = useState<PcafFacilityOption[]>([]);
  const [positions, setPositions] = useState<PcafFinancingPosition[]>([]);
  const [facilityId, setFacilityId] = useState(selection?.facilityId || preferredFacilityId || "");
  const [periodStart, setPeriodStart] = useState(selection?.periodStart || calendarPeriodForYear(reportingYear).periodStart);
  const [periodEnd, setPeriodEnd] = useState(selection?.periodEnd || calendarPeriodForYear(reportingYear).periodEnd);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [registerOpen, setRegisterOpen] = useState(false);

  useEffect(() => {
    const period = calendarPeriodForYear(reportingYear);
    setPeriodStart(selection?.periodStart || period.periodStart);
    setPeriodEnd(selection?.periodEnd || period.periodEnd);
  }, [reportingYear, selection?.periodStart, selection?.periodEnd]);

  useEffect(() => {
    if (preferredFacilityId) {
      setChoice("existing");
      setFacilityId(preferredFacilityId);
    }
  }, [preferredFacilityId]);

  useEffect(() => {
    if (!enabled || !supported || !counterpartyId) return;
    let cancelled = false;
    setLoading(true);
    listPcafFinancingFacilities(counterpartyId)
      .then((payload) => {
        if (!cancelled) setFacilities(payload.items || []);
      })
      .catch(() => {
        if (!cancelled) {
          setFacilities([]);
          setError("Financing facilities could not be loaded. Outstanding financing can still be entered manually.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, supported, counterpartyId, reloadKey]);

  const matchingFacilities = useMemo(() => {
    const matched = facilities.filter((item) => instrumentSupportsPcafAssetClass(item.instrument_type, loanType, counterpartyType));
    if (preferredFacilityId && !matched.some((item) => item.id === preferredFacilityId)) {
      const preferred = facilities.find((item) => item.id === preferredFacilityId);
      if (preferred) return [preferred, ...matched];
    }
    return matched;
  }, [facilities, loanType, counterpartyType, preferredFacilityId]);
  const hiddenCount = facilities.length - matchingFacilities.length;
  const facility = matchingFacilities.find((item) => item.id === facilityId) || facilities.find((item) => item.id === facilityId) || null;

  useEffect(() => {
    if (!enabled || !supported || !counterpartyId || !facility || !Number.isInteger(reportingYear) || choice !== "existing") {
      setPositions([]);
      return;
    }
    let cancelled = false;
    listPcafFinancingPositions({
      counterparty_id: counterpartyId,
      financing_instance_id: facility.instance_key,
      reporting_year: reportingYear,
      period_start: periodStart,
      period_end: periodEnd,
      currency: facility.currency,
    })
      .then((payload) => {
        if (cancelled) return;
        const items = payload.items || [];
        setPositions(items);
        if (preferredSnapshotId && !selection) {
          const preferred = items.find((item) => item.id === preferredSnapshotId && item.outstanding_amount);
          if (preferred?.outstanding_amount) {
            onSelect({
              facilityId: facility.id,
              snapshotId: preferred.id,
              instanceKey: facility.instance_key,
              currency: facility.currency,
              reportingYear,
              periodStart,
              periodEnd,
              outstandingAmount: preferred.outstanding_amount,
              asOfDate: preferred.as_of_date,
            });
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPositions([]);
          setError("Matching financing positions could not be loaded.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, supported, counterpartyId, facility, reportingYear, periodStart, periodEnd, choice, preferredSnapshotId]);

  function chooseManual() {
    setChoice("manual");
    setFacilityId("");
    setRegisterOpen(false);
    onClear();
  }

  function onFacilityCreated(created: Facility) {
    setRegisterOpen(false);
    setChoice("existing");
    setFacilityId(created.id);
    setReloadKey((value) => value + 1);
    const snapshot = created.latest_effective_snapshot;
    if (
      snapshot?.outstanding_amount &&
      snapshot.reporting_year === reportingYear &&
      snapshot.period_start === periodStart &&
      snapshot.period_end === periodEnd &&
      snapshot.currency === created.currency
    ) {
      onSelect({
        facilityId: created.id,
        snapshotId: snapshot.id,
        instanceKey: created.instance_key,
        currency: created.currency,
        reportingYear,
        periodStart: snapshot.period_start,
        periodEnd: snapshot.period_end,
        outstandingAmount: String(snapshot.outstanding_amount),
        asOfDate: snapshot.as_of_date,
      });
    }
  }

  if (!supported) {
    return (
      <p className="text-sm text-slate-600">
        This financing structure stays on the existing PCAF workflow and is not linked to a financing facility in this phase.
      </p>
    );
  }
  if (!enabled || !counterpartyId) return null;

  const equityNote = equityAmountBasisNote(facility?.instrument_type);

  return (
    <div className="space-y-3 rounded-lg border border-[#E6EBE8] bg-white p-4">
      <div>
        <p className="text-sm font-semibold text-[#0F172A]">Financing facility</p>
        <p className="text-[13px] leading-5 text-[#64748B]">
          Select an existing financing facility, register a new facility, or continue with manual entry.
          Prefilling is never automatic unless you select a matching financing position.
          The saved calculation keeps the amount used, even if the register position is later corrected.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {([
          ["existing", "Select Existing Financing Facility"],
          ["register", "Register New Financing Facility"],
          ["manual", "Continue with Manual Entry"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`rounded-lg border px-3 py-2 text-[13px] font-semibold ${choice === value ? "border-[#0F6E56] bg-[#E8F7F0] text-[#0F6E56]" : "border-[#E6EBE8] text-[#334155]"}`}
            onClick={() => {
              if (value === "manual") {
                chooseManual();
                return;
              }
              if (value === "register") {
                setChoice("register");
                setRegisterOpen(true);
                return;
              }
              setChoice("existing");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-[#7A3030]" role="alert">{error}</p> : null}
      {choice === "manual" ? (
        <p className="text-sm text-slate-600">Outstanding financing is entered on the calculation form. No facility is created from a draft or historical calculation.</p>
      ) : null}
      {choice === "existing" ? (
        <div className="space-y-3">
          {loading ? <p className="text-sm text-slate-600">Loading financing facilities…</p> : null}
          {!loading && matchingFacilities.length === 0 ? (
            <p className="text-sm text-slate-600">No financing facility for this counterparty matches the selected PCAF asset class.</p>
          ) : null}
          {hiddenCount > 0 ? (
            <p className="text-[13px] text-[#64748B]">{hiddenCount} facility record{hiddenCount === 1 ? "" : "s"} for this counterparty {hiddenCount === 1 ? "is" : "are"} hidden because the financing instrument does not match this asset class.</p>
          ) : null}
          <label className="block text-sm text-[#334155]">
            Financing Facility
            <select
              className="mt-1 w-full rounded-md border border-[#E6EBE8] px-3 py-2"
              value={facilityId}
              onChange={(event) => {
                setFacilityId(event.target.value);
                onClear();
              }}
            >
              <option value="">Select a financing facility</option>
              {matchingFacilities.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.facility_reference} · {item.instrument_type} · {item.currency}
                </option>
              ))}
            </select>
          </label>
          {facility ? (
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block text-sm text-[#334155]">
                Period start
                <input className="mt-1 w-full rounded-md border border-[#E6EBE8] px-3 py-2" type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} />
              </label>
              <label className="block text-sm text-[#334155]">
                Period end
                <input className="mt-1 w-full rounded-md border border-[#E6EBE8] px-3 py-2" type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} />
              </label>
            </div>
          ) : null}
          {equityNote ? <p className="text-[13px] leading-5 text-[#6B5420]">{equityNote}</p> : null}
          {facility && positions.length === 0 ? (
            <p className="text-sm text-slate-600">No effective position matches this year, period and currency.</p>
          ) : null}
          {positions.map((position) => (
            <label key={position.id} className="flex items-start gap-2 rounded-lg border border-[#E6EBE8] p-3 text-sm">
              <input
                className="mt-1"
                type="radio"
                name={`pcaf-position-${loanType}`}
                checked={selection?.snapshotId === position.id}
                disabled={!position.outstanding_amount}
                onChange={() => {
                  if (!facility || !position.outstanding_amount) return;
                  onSelect({
                    facilityId: facility.id,
                    snapshotId: position.id,
                    instanceKey: facility.instance_key,
                    currency: facility.currency,
                    reportingYear,
                    periodStart,
                    periodEnd,
                    outstandingAmount: position.outstanding_amount,
                    asOfDate: position.as_of_date,
                  });
                }}
              />
              <span>
                <span className="block font-semibold">Financing position as of {position.as_of_date} · {position.currency}</span>
                <span className="block">Outstanding exposure: {position.outstanding_amount ?? "Not recorded"}</span>
                <span className="block text-[12px] text-[#64748B]">Source: Financing Register position {position.id}</span>
              </span>
            </label>
          ))}
          {selection ? (
            <p className="text-[13px] text-[#0F6E56]">
              Outstanding financing is prefilled from financing facility {facility?.facility_reference || selection.instanceKey}, position as of {selection.asOfDate}.
            </p>
          ) : null}
        </div>
      ) : null}
      <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto" aria-describedby={undefined}>
          <DialogTitle>Register New Financing Facility</DialogTitle>
          <NewFacilityPage
            embedded
            fixedCounterpartyId={counterpartyId}
            defaultInstrumentType={defaultInstrumentForPcafAssetClass(loanType)}
            defaultReportingYear={String(reportingYear)}
            defaultOutstanding={currentOutstanding != null ? String(currentOutstanding) : ""}
            requireInitialPosition
            onCancel={() => {
              setRegisterOpen(false);
              setChoice(selection ? "existing" : "manual");
            }}
            onCreated={onFacilityCreated}
          />
          <p className="mt-3 text-[12px] text-[#64748B]">Calculator inputs already entered are kept. The new facility is also available in the Financing Register and Pakistan Green Taxonomy.</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
