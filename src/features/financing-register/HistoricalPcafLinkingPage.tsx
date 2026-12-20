import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Info, Link2 } from "lucide-react";
import { FieldHint } from "./FieldHint";
import { FIELD_HELP } from "./fieldHelp";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { confirmHistoricalPcafLink, discoverHistoricalPcaf } from "./api";
import {
  FINANCING_REGISTER_PATH,
  INSTRUMENT_LABELS,
  INSTRUMENT_TYPES,
  type HistoricalPcafDiscovery,
  type HistoricalPcafCandidate,
} from "./types";
import { buttonClass, cardClass, controlClass, iconClass, labelClass, quietButtonClass } from "./ui";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "Historical PCAF discovery failed.";
}

export default function HistoricalPcafLinkingPage() {
  const [parties, setParties] = useState<CounterpartyOut[]>([]);
  const [counterpartyId, setCounterpartyId] = useState("");
  const [discovery, setDiscovery] = useState<HistoricalPcafDiscovery | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<HistoricalPcafCandidate | null>(null);
  const [reference, setReference] = useState("");
  const [instrumentType, setInstrumentType] = useState("term_loan");
  const [currency, setCurrency] = useState("PKR");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const partyName = useMemo(() => {
    const map = new Map(parties.map((row) => [row.id, row.name]));
    return (id: string) => map.get(id) || id;
  }, [parties]);

  function reload() {
    setLoading(true);
    setError("");
    return discoverHistoricalPcaf(counterpartyId || undefined)
      .then((payload) => {
        setDiscovery(payload);
        setSelected(null);
        setConfirmed(false);
      })
      .catch((exc: unknown) => {
        setDiscovery(null);
        setError(messageFrom(exc));
      })
      .finally(() => setLoading(false));
  }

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

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counterpartyId]);

  function onSelect(row: HistoricalPcafCandidate) {
    setSelected(row);
    setReference(row.suggested_facility_reference || `PCAF-${row.financing_instance_id.slice(0, 8).toUpperCase()}`);
    setConfirmed(false);
    setNotice("");
  }

  async function onConfirm(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    if (!confirmed) {
      setError("Confirm that you are linking this historical PCAF identity without inferring financing amounts.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await confirmHistoricalPcafLink({
        financing_instance_id: selected.financing_instance_id,
        counterparty_id: selected.counterparty_id || counterpartyId,
        facility_reference: reference,
        instrument_type: instrumentType,
        currency,
        confirm_historical_link: true,
      });
      setNotice(
        `Linked facility ${result.facility.facility_reference}. Amounts were not inferred. Record dated positions separately.`,
      );
      setSelected(null);
      setConfirmed(false);
      await reload();
    } catch (exc: unknown) {
      setError(messageFrom(exc));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#1D9E75]">Financing Facility Register</p>
          <h1 className="mt-1 flex items-center gap-1.5 text-[24px] font-bold tracking-[-0.03em] text-[#10221C]">
            Historical PCAF Linking
            <FieldHint label="Historical PCAF Linking" text={FIELD_HELP.historicalPcafLinking} />
          </h1>
          <p className="mt-1 max-w-3xl text-[13px] leading-5 text-[#475569]">
            Review existing PCAF financing identities and explicitly link them to the Financing Facility Register. PCAF
            calculations stay unchanged. Outstanding amounts are never inferred from attribution, exposure, or borrower
            debt.
          </p>
        </div>
        <Link className={quietButtonClass} to={FINANCING_REGISTER_PATH}>
          <ArrowLeft className={iconClass} aria-hidden />
          Back to register
        </Link>
      </div>

      <div className={`${cardClass} mb-4 flex gap-3 p-4`}>
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D9E75]" aria-hidden />
        <ul className="space-y-1 text-[13px] leading-5 text-[#475569]">
          <li>Missing identifiers are never invented.</li>
          <li>Ambiguous keys and counterparty conflicts cannot be linked.</li>
          <li>Confirmed links create a facility that reuses the PCAF financing_instance_id with null positions.</li>
          <li>Dated financing positions must be entered separately after linking.</li>
        </ul>
      </div>

      <div className={`${cardClass} mb-4 grid gap-3 p-4 sm:grid-cols-2`}>
        <label>
          <span className={labelClass}>Filter by borrower</span>
          <select className={controlClass} value={counterpartyId} onChange={(event) => setCounterpartyId(event.target.value)}>
            <option value="">All counterparties</option>
            {parties.map((party) => (
              <option key={party.id} value={party.id}>
                {party.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button type="button" className={quietButtonClass} onClick={() => reload()} disabled={loading}>
            Refresh discovery
          </button>
        </div>
      </div>

      {error ? <p className="mb-3 text-[13px] text-[#B42318]">{error}</p> : null}
      {notice ? <p className="mb-3 text-[13px] text-[#0F6E56]">{notice}</p> : null}
      {loading ? <p className="text-[13px] text-[#64748B]">Loading historical PCAF identities…</p> : null}

      {discovery && !loading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Already linked", discovery.summary.already_linked],
              ["Unlinked / linkable", discovery.summary.unlinked_linkable],
              ["Ambiguous", discovery.summary.duplicate_or_ambiguous],
              ["Conflicts", discovery.summary.counterparty_conflicts],
              ["Missing ids", discovery.summary.missing_identifiers],
            ].map(([label, value]) => (
              <div key={String(label)} className={`${cardClass} px-4 py-3`}>
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">{label}</p>
                <p className="mt-1 text-[22px] font-bold tabular-nums text-[#10221C]">{value}</p>
              </div>
            ))}
          </div>

          <section className={`${cardClass} overflow-hidden`}>
            <div className="border-b border-[#EEF2F1] px-4 py-3">
              <h2 className="text-[15px] font-bold text-[#10221C]">Unlinked PCAF identities</h2>
              <p className="mt-1 text-[12px] text-[#64748B]">Select a row, confirm, then create the register facility.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-[13px]">
                <thead className="bg-[#F8FAF9] text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5">Instance</th>
                    <th className="px-4 py-2.5">Counterparty</th>
                    <th className="px-4 py-2.5">Years</th>
                    <th className="px-4 py-2.5">PCAF rows</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {(discovery.unlinked_linkable || []).length === 0 ? (
                    <tr>
                      <td className="px-4 py-4 text-[#64748B]" colSpan={5}>
                        No unambiguous unlinked PCAF financing identities for this filter.
                      </td>
                    </tr>
                  ) : (
                    discovery.unlinked_linkable.map((row) => (
                      <tr key={row.financing_instance_id} className="border-t border-[#EEF2F1]">
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[#10221C]">{row.financing_instance_id}</td>
                        <td className="px-4 py-2.5">{row.counterparty_id ? partyName(row.counterparty_id) : "—"}</td>
                        <td className="px-4 py-2.5">{(row.reporting_years || []).join(", ") || "—"}</td>
                        <td className="px-4 py-2.5 tabular-nums">{row.pcaf_calculation_count}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button type="button" className={quietButtonClass} onClick={() => onSelect(row)}>
                            <Link2 className="h-4 w-4" aria-hidden />
                            Review
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {selected ? (
            <form className={`${cardClass} space-y-3 p-4`} onSubmit={onConfirm}>
              <h2 className="text-[15px] font-bold text-[#10221C]">Confirm historical link</h2>
              <p className="text-[12px] text-[#64748B]">
                Instance <span className="font-mono">{selected.financing_instance_id}</span> · borrower{" "}
                {selected.counterparty_id ? partyName(selected.counterparty_id) : "—"}. PCAF attribution figures shown in
                discovery are methodology outputs only and will not become facility outstanding.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className={labelClass}>Facility reference</span>
                  <input className={controlClass} value={reference} onChange={(event) => setReference(event.target.value)} required />
                </label>
                <label>
                  <span className={labelClass}>Currency (required — not inferred)</span>
                  <input
                    className={controlClass}
                    value={currency}
                    maxLength={3}
                    onChange={(event) => setCurrency(event.target.value.toUpperCase())}
                    required
                  />
                </label>
                <label>
                  <span className={labelClass}>Financing Instrument</span>
                  <select className={controlClass} value={instrumentType} onChange={(event) => setInstrumentType(event.target.value)}>
                    {INSTRUMENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {INSTRUMENT_LABELS[type] || type}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex items-start gap-2 text-[13px] text-[#334155]">
                <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                <span>
                  I confirm this historical PCAF financing identity should be linked to a new financing facility.
                  Financing amounts will remain null until separately recorded. PCAF calculation rows will not be modified.
                </span>
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className={buttonClass} disabled={saving || !confirmed}>
                  {saving ? "Linking…" : "Create linked facility"}
                </button>
                <button
                  type="button"
                  className={quietButtonClass}
                  onClick={() => {
                    setSelected(null);
                    setConfirmed(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          <section className={`${cardClass} overflow-hidden`}>
            <div className="border-b border-[#EEF2F1] px-4 py-3">
              <h2 className="text-[15px] font-bold text-[#10221C]">Already linked</h2>
            </div>
            <ul className="divide-y divide-[#EEF2F1]">
              {(discovery.already_linked || []).map((row) => (
                <li key={row.financing_instance_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px]">
                  <div>
                    <p className="font-medium text-[#10221C]">{row.facility_reference}</p>
                    <p className="font-mono text-[12px] text-[#64748B]">{row.financing_instance_id}</p>
                    <p className="text-[12px] text-[#64748B]">
                      Years {(row.reporting_years || []).join(", ") || "—"} · positions {row.facility_positions?.length || 0}
                    </p>
                  </div>
                  {row.facility_id ? (
                    <Link className={quietButtonClass} to={`${FINANCING_REGISTER_PATH}/${row.facility_id}`}>
                      Open facility
                    </Link>
                  ) : null}
                </li>
              ))}
              {(discovery.already_linked || []).length === 0 ? (
                <li className="px-4 py-4 text-[13px] text-[#64748B]">No linked historical PCAF identities yet.</li>
              ) : null}
            </ul>
          </section>

          <section className={`${cardClass} p-4`}>
            <h2 className="text-[15px] font-bold text-[#10221C]">Blocked identities</h2>
            <div className="mt-3 space-y-2 text-[13px] text-[#475569]">
              {(discovery.duplicate_or_ambiguous || []).map((row) => (
                <p key={`amb-${row.financing_instance_id}`}>
                  Ambiguous <span className="font-mono">{row.financing_instance_id}</span>: {row.reason}
                </p>
              ))}
              {(discovery.counterparty_conflicts || []).map((row) => (
                <p key={`cf-${row.financing_instance_id}`}>
                  Conflict <span className="font-mono">{row.financing_instance_id}</span>: {row.reason}
                </p>
              ))}
              {(discovery.missing_identifiers || []).slice(0, 20).map((row, index) => (
                <p key={`miss-${row.pcaf_calculation_id || index}`}>
                  Missing identifier on PCAF calculation {row.pcaf_calculation_id || "—"}. {row.note}
                </p>
              ))}
              {(discovery.duplicate_or_ambiguous || []).length +
                (discovery.counterparty_conflicts || []).length +
                (discovery.missing_identifiers || []).length ===
              0 ? (
                <p>No blocked identities for this filter.</p>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
