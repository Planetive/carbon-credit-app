import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Landmark, Plus, Search } from "lucide-react";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { AddCounterpartyForm } from "@/features/counterparties/AddCounterpartyForm";
import { getCapabilities } from "@/features/workspace/api";
import { useOrganization } from "@/contexts/OrganizationContext";
import { readSelectedReportingYear } from "@/features/emission-calculator/results/reportingYear";
import { formatCompactMoney, formatMoney, listAllFacilities, listFacilities } from "./api";
import { canEditFinancing, canWriteFinancingRegister } from "./access";
import { FieldHint, FieldLabel } from "./FieldHint";
import { FIELD_HELP, STATUS_HELP } from "./fieldHelp";
import { FinancingReconciliationPanel } from "./FinancingReconciliationPanel";
import NewFacilityPage from "./NewFacilityPage";
import { RegisterDrawer } from "./RegisterDrawer";
import { summarizeFacilities } from "./registerSummary";
import {
  FACILITY_STATUSES,
  FACILITY_STATUS_LABELS,
  FINANCING_REGISTER_PATH,
  INSTRUMENT_LABELS,
  INSTRUMENT_TYPES,
  type Facility,
} from "./types";
import { buttonClass, cardClass, controlClass, fieldClass, iconClass, labelClass, quietButtonClass } from "./ui";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The register could not be loaded.";
}

function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function displayPosition(facility: Facility, filterYear: string) {
  const snap = facility.latest_effective_snapshot;
  if (!snap) return { outstanding: "Not recorded", asOf: "Not recorded", yearNote: "" };
  if (filterYear && String(snap.reporting_year) !== filterYear) {
    return {
      outstanding: "Not recorded",
      asOf: "Not recorded",
      yearNote: `Latest position is ${snap.reporting_year}, not ${filterYear}`,
    };
  }
  return {
    outstanding: snap.outstanding_amount == null ? "Not recorded" : formatCompactMoney(snap.outstanding_amount, facility.currency),
    asOf: formatDay(snap.as_of_date),
    yearNote: `Reporting year ${snap.reporting_year}`,
  };
}

export default function FacilityRegister() {
  const { currentOrganization } = useOrganization();
  const [parties, setParties] = useState<CounterpartyOut[]>([]);
  const [items, setItems] = useState<Facility[]>([]);
  const [summaryItems, setSummaryItems] = useState<Facility[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [counterpartyId, setCounterpartyId] = useState("");
  const [instrument, setInstrument] = useState("");
  const [status, setStatus] = useState("");
  const [reportingYear, setReportingYear] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [canWrite, setCanWrite] = useState(false);
  const [counterpartyOpen, setCounterpartyOpen] = useState(false);
  const [facilityOpen, setFacilityOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const partyName = useMemo(() => {
    const map = new Map(parties.map((row) => [row.id, row.name]));
    return (id: string) => map.get(id) || "Counterparty";
  }, [parties]);

  const membershipEdit = canEditFinancing({
    role: currentOrganization?.role || "viewer",
    permissions: currentOrganization?.permissions || {},
  });
  const validYear = !reportingYear || (/^\d{4}$/.test(reportingYear) && Number(reportingYear) >= 1990 && Number(reportingYear) <= 2200);
  const summary = useMemo(() => summarizeFacilities(summaryItems, reportingYear), [summaryItems, reportingYear]);
  const reconciliationYear = validYear && reportingYear ? Number(reportingYear) : readSelectedReportingYear();

  function refreshParties() {
    return listCounterparties().then(setParties);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([listCounterparties(), getCapabilities()])
      .then(([rows, capabilities]) => {
        if (cancelled) return;
        setParties(rows);
        setCanWrite(canWriteFinancingRegister(capabilities.modules) && membershipEdit);
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      });
    return () => {
      cancelled = true;
    };
  }, [membershipEdit]);

  useEffect(() => {
    let cancelled = false;
    if (!validYear) {
      setItems([]);
      setSummaryItems([]);
      setTotal(0);
      setLoading(false);
      setError("Enter a reporting year between 1990 and 2200.");
      return;
    }
    setLoading(true);
    setError("");
    const filters = {
      counterparty_id: counterpartyId || undefined,
      instrument_type: instrument || undefined,
      status: status || undefined,
      reporting_year: reportingYear ? Number(reportingYear) : undefined,
      q: appliedQ || undefined,
    };
    Promise.all([
      listFacilities({ ...filters, limit: pageSize, offset }),
      listAllFacilities(filters),
    ])
      .then(([page, allItems]) => {
        if (cancelled) return;
        setItems(page.items);
        setTotal(page.total);
        setSummaryItems(allItems);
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
  }, [appliedQ, counterpartyId, status, reportingYear, pageSize, offset, instrument, validYear, reloadKey]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    setOffset(0);
    setAppliedQ(q.trim());
  }

  function outstandingSummaryLabel(exact = false): string {
    if (summary.totalFacilities === 0) return "Not recorded";
    if (summary.outstanding.length === 0) return "Not recorded";
    return summary.outstanding.map((row) => {
      if (row.recordedCount === 0) return `Not recorded · ${row.currency}`;
      const amount = exact ? formatMoney(row.amount, row.currency) : formatCompactMoney(row.amount, row.currency);
      return row.missingCount > 0 ? `${amount} · ${row.missingCount} not recorded` : amount;
    }).join(exact ? " · " : "\n");
  }

  function outstandingExactLabel(): string {
    return outstandingSummaryLabel(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Landmark className="mt-1 h-7 w-7 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#1D9E75]">Sustainable Finance & Risk</p>
            <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-[-0.03em] text-[#10221C]">Financing Facility Register</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canWrite ? (
            <span className="inline-flex items-center gap-1">
              <Link className={quietButtonClass} to={`${FINANCING_REGISTER_PATH}/historical-pcaf`}>
                Historical PCAF Linking
              </Link>
              <FieldHint label="Historical PCAF Linking" text={FIELD_HELP.historicalPcafLinking} />
            </span>
          ) : null}
          {membershipEdit ? (
            <button className={quietButtonClass} type="button" onClick={() => setCounterpartyOpen(true)}>
              Add Counterparty
            </button>
          ) : null}
          {canWrite ? (
            <button className={buttonClass} type="button" onClick={() => setFacilityOpen(true)}>
              <Plus className={iconClass} strokeWidth={1.75} aria-hidden />
              New Facility
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total facilities", value: loading ? "…" : String(summary.totalFacilities) },
          { label: "Active facilities", value: loading ? "…" : String(summary.activeFacilities) },
          { label: "Outstanding financing", value: loading ? "…" : outstandingSummaryLabel() },
          { label: "Missing financing positions", value: loading ? "…" : String(summary.missingPositions) },
        ].map((card) => (
          <div key={card.label} className={`${cardClass} px-4 py-4`}>
            <p className={labelClass}>{card.label}</p>
            <p className={`mt-2 font-bold tracking-[-0.03em] text-[#10221C] ${card.label === "Outstanding financing" ? "whitespace-pre-line text-[20px] leading-snug" : "text-[22px]"}`} title={card.label === "Outstanding financing" && !loading ? outstandingExactLabel() : undefined}>{card.value}</p>
          </div>
        ))}
      </div>

      <form className={`${cardClass} grid gap-3 p-4 md:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))_auto]`} onSubmit={onSearch}>
        <div className="min-w-0">
          <FieldLabel label="Search" htmlFor="register-search" />
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" strokeWidth={1.75} aria-hidden />
            <input id="register-search" className={`${controlClass} pl-9`} value={q} onChange={(event) => setQ(event.target.value)} placeholder="Counterparty or facility reference" />
          </div>
        </div>
        <div>
          <FieldLabel label="Counterparty" hint={FIELD_HELP.counterparty} htmlFor="register-counterparty" />
          <select id="register-counterparty" className={controlClass} value={counterpartyId} onChange={(event) => { setCounterpartyId(event.target.value); setOffset(0); }}>
            <option value="">All</option>
            {parties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel label="Financing instrument" hint={FIELD_HELP.financingInstrument} htmlFor="register-instrument" />
          <select id="register-instrument" className={controlClass} value={instrument} onChange={(event) => { setInstrument(event.target.value); setOffset(0); }}>
            <option value="">All</option>
            {INSTRUMENT_TYPES.map((item) => <option key={item} value={item}>{INSTRUMENT_LABELS[item]}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel label="Status" hint={FIELD_HELP.status} htmlFor="register-status" />
          <select id="register-status" className={controlClass} value={status} onChange={(event) => { setStatus(event.target.value); setOffset(0); }}>
            <option value="">All</option>
            {FACILITY_STATUSES.map((item) => <option key={item} value={item}>{FACILITY_STATUS_LABELS[item]}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel label="Reporting year" hint={FIELD_HELP.reportingYear} htmlFor="register-year" />
          <input id="register-year" className={controlClass} inputMode="numeric" value={reportingYear} onChange={(event) => { setReportingYear(event.target.value); setOffset(0); }} placeholder="e.g. 2026" />
        </div>
        <div className="flex items-end">
          <button className={quietButtonClass} type="submit">Apply</button>
        </div>
      </form>

      {error ? <p className="text-[14px] text-[#7A3030]" role="alert">{error}</p> : null}
      {notice ? <p className="text-[14px] text-[#0F6E56]" role="status">{notice}</p> : null}

      <FinancingReconciliationPanel reportingYear={reconciliationYear} canConfirm={canWrite && membershipEdit} />

      <div className={`${cardClass} overflow-hidden`}>
        <p className="px-4 py-3 text-[13px] text-[#5C6B66]">
          {validYear && reportingYear ? `Latest effective balances for reporting year ${reportingYear}` : "Latest effective balances"}
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-[14px]">
            <thead className="border-b border-[#E6EBE8] bg-[#F7FCFA] text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3">
                  <span className="inline-flex items-center gap-1">Counterparty <FieldHint label="Counterparty" text={FIELD_HELP.counterparty} /></span>
                </th>
                <th className="px-4 py-3">
                  <span className="inline-flex items-center gap-1">Financing instrument <FieldHint label="Financing instrument" text={FIELD_HELP.financingInstrument} /></span>
                </th>
                <th className="px-4 py-3">
                  <span className="inline-flex items-center gap-1">Currency <FieldHint label="Currency" text={FIELD_HELP.currency} /></span>
                </th>
                <th className="px-4 py-3">
                  <span className="inline-flex items-center gap-1">Outstanding <FieldHint label="Outstanding amount" text={FIELD_HELP.outstandingAmount} /></span>
                </th>
                <th className="px-4 py-3">
                  <span className="inline-flex items-center gap-1">Balance as of <FieldHint label="Balance as of" text={FIELD_HELP.balanceAsOf} /></span>
                </th>
                <th className="px-4 py-3">
                  <span className="inline-flex items-center gap-1">Status <FieldHint label="Status" text={FIELD_HELP.status} /></span>
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-4 py-8 text-[#64748B]" colSpan={8}>Loading facilities…</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-4 py-8 text-[#64748B]" colSpan={8}>No financing facilities match these filters.</td></tr>
              ) : items.map((facility) => {
                const position = displayPosition(facility, reportingYear);
                return (
                  <tr key={facility.id} className="border-b border-[#EEF2F0] last:border-0 hover:bg-[#F7FCFA]">
                    <td className="px-4 py-3.5 font-semibold text-[#10221C]">{facility.facility_reference}</td>
                    <td className="px-4 py-3.5 text-[#31433E]">{partyName(facility.counterparty_id)}</td>
                    <td className="px-4 py-3.5 text-[#31433E]">{facility.instrument_label || INSTRUMENT_LABELS[facility.instrument_type] || facility.instrument_type}</td>
                    <td className="px-4 py-3.5 text-[#31433E]">{facility.currency}</td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-[#10221C]" title={facility.latest_effective_snapshot?.outstanding_amount ? `${formatMoney(facility.latest_effective_snapshot.outstanding_amount, facility.currency)}${position.yearNote ? ` · ${position.yearNote}` : ""}` : position.yearNote}>{position.outstanding}</td>
                    <td className="px-4 py-3.5 text-[#31433E]">{position.asOf}{position.yearNote && <span className="block text-xs text-[#64748B]">{position.yearNote}</span>}</td>
                    <td className="px-4 py-3.5 text-[#31433E]">
                      <span className="inline-flex items-center gap-1">
                        {FACILITY_STATUS_LABELS[facility.status] || facility.status}
                        {STATUS_HELP[facility.status] ? <FieldHint label={FACILITY_STATUS_LABELS[facility.status] || facility.status} text={STATUS_HELP[facility.status]} /> : null}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link className="font-semibold text-[#0F6E56] hover:underline" to={`${FINANCING_REGISTER_PATH}/${facility.id}`}>Open</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EBE8] px-4 py-3 text-[13px] text-[#64748B]">
          <p>{total ? `${offset + 1}–${Math.min(offset + pageSize, total)} of ${total} facilities` : "0 facilities"}</p>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2">
              Rows
              <select className={`${fieldClass} h-9 px-2`} value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setOffset(0); }}>
                {[10, 20, 50].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <button className={quietButtonClass} type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - pageSize))}>Previous</button>
            <button className={quietButtonClass} type="button" disabled={offset + pageSize >= total} onClick={() => setOffset(offset + pageSize)}>Next</button>
          </div>
        </div>
      </div>

      <RegisterDrawer
        open={counterpartyOpen}
        title="Add Counterparty"
        onOpenChange={setCounterpartyOpen}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button className={quietButtonClass} type="button" onClick={() => setCounterpartyOpen(false)}>Cancel</button>
            <button className={buttonClass} type="submit" form="add-counterparty-form">Save Counterparty</button>
          </div>
        }
      >
        <AddCounterpartyForm
          formId="add-counterparty-form"
          hideActions
          submitLabel="Save Counterparty"
          onCancel={() => setCounterpartyOpen(false)}
          onSelectExisting={(row) => {
            setCounterpartyId(row.id);
            setCounterpartyOpen(false);
          }}
          onCreated={(row) => {
            setParties((current) => [...current.filter((item) => item.id !== row.id), row].sort((a, b) => a.name.localeCompare(b.name)));
            setNotice("Counterparty saved.");
            setCounterpartyOpen(false);
            void refreshParties();
          }}
        />
      </RegisterDrawer>

      <RegisterDrawer
        open={facilityOpen}
        title="New Financing Facility"
        onOpenChange={setFacilityOpen}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button className={quietButtonClass} type="button" onClick={() => setFacilityOpen(false)}>Cancel</button>
            <button className={buttonClass} type="submit" form="new-facility-form">Save Facility</button>
          </div>
        }
      >
        <NewFacilityPage
          hideChrome
          hideActions
          formId="new-facility-form"
          onCancel={() => setFacilityOpen(false)}
          onCreated={(facility) => {
            setFacilityOpen(false);
            setNotice(`Facility ${facility.facility_reference} saved.`);
            setReloadKey((value) => value + 1);
          }}
        />
      </RegisterDrawer>
    </div>
  );
}
