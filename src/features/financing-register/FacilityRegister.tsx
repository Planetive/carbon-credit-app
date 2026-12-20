import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Landmark, Plus, Search } from "lucide-react";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { AddCounterpartyForm } from "@/features/counterparties/AddCounterpartyForm";
import { getCapabilities } from "@/features/workspace/api";
import { useOrganization } from "@/contexts/OrganizationContext";
import { formatMoney, listFacilities } from "./api";
import { canEditFinancing, canWriteFinancingRegister } from "./access";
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
  if (!snap) return { outstanding: "—", asOf: "No position", yearNote: "" };
  if (filterYear && String(snap.reporting_year) !== filterYear) {
    return {
      outstanding: "—",
      asOf: "—",
      yearNote: `Latest position is ${snap.reporting_year}, not ${filterYear}`,
    };
  }
  return {
    outstanding: formatMoney(snap.outstanding_amount, facility.currency),
    asOf: formatDay(snap.as_of_date),
    yearNote: `Reporting year ${snap.reporting_year}`,
  };
}

export default function FacilityRegister() {
  const { currentOrganization } = useOrganization();
  const [parties, setParties] = useState<CounterpartyOut[]>([]);
  const [items, setItems] = useState<Facility[]>([]);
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
  const [canWrite, setCanWrite] = useState(false);
  const [addingCounterparty, setAddingCounterparty] = useState(false);

  const partyName = useMemo(() => {
    const map = new Map(parties.map((row) => [row.id, row.name]));
    return (id: string) => map.get(id) || "Counterparty";
  }, [parties]);

  const membershipEdit = canEditFinancing({
    role: currentOrganization?.role || "viewer",
    permissions: currentOrganization?.permissions || {},
  });
  const validYear = !reportingYear || (/^\d{4}$/.test(reportingYear) && Number(reportingYear) >= 1990 && Number(reportingYear) <= 2200);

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
      setTotal(0);
      setLoading(false);
      setError("Enter a reporting year between 1990 and 2200.");
      return;
    }
    setLoading(true);
    setError("");
    listFacilities({
      counterparty_id: counterpartyId || undefined,
      instrument_type: instrument || undefined,
      status: status || undefined,
      reporting_year: reportingYear ? Number(reportingYear) : undefined,
      q: appliedQ || undefined,
      limit: pageSize,
      offset,
    })
      .then((page) => {
        if (cancelled) return;
        setItems(page.items);
        setTotal(page.total);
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
  }, [appliedQ, counterpartyId, status, reportingYear, pageSize, offset, instrument, validYear]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    setOffset(0);
    setAppliedQ(q.trim());
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Landmark className="mt-1 h-7 w-7 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#1D9E75]">Sustainable Finance & Risk</p>
            <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-[-0.03em] text-[#10221C]">Financing Facility Register</h1>
            <p className="mt-1 text-[14px] leading-6 text-[#5C6B66]">
              Manage financing facilities, record positions, and review linked taxonomy assessments.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite ? (
            <Link className={quietButtonClass} to={`${FINANCING_REGISTER_PATH}/historical-pcaf`}>
              Historical PCAF link
            </Link>
          ) : null}
          {membershipEdit ? (
            <button className={quietButtonClass} type="button" onClick={() => setAddingCounterparty((value) => !value)}>
              Add Counterparty
            </button>
          ) : null}
          {canWrite ? (
            <Link className={buttonClass} to={`${FINANCING_REGISTER_PATH}/new`}>
              <Plus className={iconClass} strokeWidth={1.75} aria-hidden />
              New facility
            </Link>
          ) : null}
        </div>
      </div>

      <form className={`${cardClass} grid gap-3 p-4 md:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))_auto]`} onSubmit={onSearch}>
        <label className="min-w-0">
          <span className={labelClass}>Search</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" strokeWidth={1.75} aria-hidden />
            <input className={`${controlClass} pl-9`} value={q} onChange={(event) => setQ(event.target.value)} placeholder="Counterparty or facility reference" />
          </div>
        </label>
        <label>
          <span className={labelClass}>Counterparty</span>
          <select className={controlClass} value={counterpartyId} onChange={(event) => { setCounterpartyId(event.target.value); setOffset(0); }}>
            <option value="">All</option>
            {parties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
        <label>
          <span className={labelClass}>Financing Instrument</span>
          <select className={controlClass} value={instrument} onChange={(event) => { setInstrument(event.target.value); setOffset(0); }}>
            <option value="">All</option>
            {INSTRUMENT_TYPES.map((item) => <option key={item} value={item}>{INSTRUMENT_LABELS[item]}</option>)}
          </select>
        </label>
        <label>
          <span className={labelClass}>Status</span>
          <select className={controlClass} value={status} onChange={(event) => { setStatus(event.target.value); setOffset(0); }}>
            <option value="">All</option>
            {FACILITY_STATUSES.map((item) => <option key={item} value={item}>{FACILITY_STATUS_LABELS[item]}</option>)}
          </select>
        </label>
        <label>
          <span className={labelClass}>Reporting year</span>
          <input className={controlClass} inputMode="numeric" value={reportingYear} onChange={(event) => { setReportingYear(event.target.value); setOffset(0); }} placeholder="e.g. 2026" />
        </label>
        <div className="flex items-end">
          <button className={quietButtonClass} type="submit">Apply</button>
        </div>
      </form>

      {addingCounterparty ? (
        <div className={`${cardClass} p-5`}>
          <h2 className="mb-3 text-[18px] font-bold text-[#10221C]">Add Counterparty</h2>
          <AddCounterpartyForm
            onCreated={(row) => {
              setParties((current) => [...current.filter((item) => item.id !== row.id), row].sort((a, b) => a.name.localeCompare(b.name)));
              setCounterpartyId(row.id);
              setAddingCounterparty(false);
            }}
            onSelectExisting={(row) => {
              setCounterpartyId(row.id);
              setAddingCounterparty(false);
            }}
          />
        </div>
      ) : null}

      {error ? <p className="text-[14px] text-[#7A3030]" role="alert">{error}</p> : null}

      <div className={`${cardClass} overflow-hidden`}>
        <p className="px-4 py-3 text-[13px] text-[#5C6B66]">
          {validYear && reportingYear ? `Latest effective position for reporting year ${reportingYear}` : "Latest effective position by position date"}
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-[14px]">
            <thead className="border-b border-[#E6EBE8] bg-[#F7FCFA] text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3">Counterparty</th>
                <th className="px-4 py-3">Financing Instrument</th>
                <th className="px-4 py-3">Currency</th>
                <th className="px-4 py-3">Outstanding</th>
                <th className="px-4 py-3">Position date</th>
                <th className="px-4 py-3">Status</th>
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
                  <tr key={facility.id} className="border-b border-[#EEF2F0] last:border-0">
                    <td className="px-4 py-3 font-semibold text-[#10221C]">{facility.facility_reference}</td>
                    <td className="px-4 py-3 text-[#31433E]">{partyName(facility.counterparty_id)}</td>
                    <td className="px-4 py-3 text-[#31433E]">{facility.instrument_label || INSTRUMENT_LABELS[facility.instrument_type] || facility.instrument_type}</td>
                    <td className="px-4 py-3 text-[#31433E]">{facility.currency}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#10221C]" title={position.yearNote}>{position.outstanding}</td>
                    <td className="px-4 py-3 text-[#31433E]">{position.asOf}{position.yearNote && <span className="block text-xs text-[#64748B]">{position.yearNote}</span>}</td>
                    <td className="px-4 py-3 text-[#31433E]">{FACILITY_STATUS_LABELS[facility.status] || facility.status}</td>
                    <td className="px-4 py-3 text-right">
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
    </div>
  );
}
