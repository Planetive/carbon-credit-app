import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Landmark } from "lucide-react";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { ApiError } from "@/api/client";
import { getCapabilities } from "@/features/workspace/api";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useAuth } from "@/contexts/AuthContext";
import { pgtFeatureEnabled } from "@/features/pgt/access";
import {
  correctSnapshot,
  createSnapshot,
  formatMoney,
  getFacility,
  listAllocations,
  listHistory,
  listLinks,
  listSnapshots,
  moneyOrNull,
  replaceAllocations,
  updateFacility,
} from "./api";
import { canEditFinancing, canWriteFinancingRegister } from "./access";
import {
  equityAmountBasisNote,
  pcafAssetClassesForInstrument,
  PCAF_ASSET_CLASS_LABELS,
} from "./instrumentMapping";
import { allocationTotals, shareOrNull } from "./decimal";
import {
  AMOUNT_KIND_LABELS,
  AMOUNT_KINDS,
  AMOUNT_TOOLTIPS,
  FACILITY_STATUSES,
  FACILITY_STATUS_LABELS,
  FINANCING_REGISTER_PATH,
  INSTRUMENT_LABELS,
  INSTRUMENT_TYPES,
  type Allocation,
  type AuditEvent,
  type Facility,
  type FacilityLinks,
  type FacilitySnapshot,
  type Money,
} from "./types";
import { amountInputClass, buttonClass, cardClass, controlClass, labelClass, quietButtonClass } from "./ui";

type Tab = "overview" | "positions" | "allocations" | "links" | "audit";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The facility could not be loaded.";
}

function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function formatStamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

const ACTION_LABELS: Record<string, string> = {
  "facility.created": "Facility created",
  "facility.historical_pcaf_linked": "Historical PCAF identity linked",
  "facility.updated": "Facility updated",
  "snapshot.created": "Position recorded",
  "snapshot.corrected": "Position corrected",
  "allocations.replaced": "Economic allocations updated",
};

function validatePeriod(year: string, start: string, end: string, asOf: string) {
  if (!/^\d{4}$/.test(year) || Number(year) < 1990 || Number(year) > 2200 ||
      !start || !end || !asOf || start > end || asOf < start || asOf > end) {
    throw new Error("Enter a reporting year from 1990 to 2200 and a position date within the reporting period.");
  }
}

export default function FacilityDetailPage() {
  const { facilityId = "" } = useParams();
  return <FacilityWorkspace key={facilityId} facilityId={facilityId} />;
}

function FacilityWorkspace({ facilityId }: { facilityId: string }) {
  const navigate = useNavigate();
  const { currentOrganization } = useOrganization();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const opensPositions = params.get("tab") === "positions";
  const [tab, setTab] = useState<Tab>(opensPositions ? "positions" : "overview");
  const [facility, setFacility] = useState<Facility | null>(null);
  const [parties, setParties] = useState<CounterpartyOut[]>([]);
  const [snapshots, setSnapshots] = useState<FacilitySnapshot[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [links, setLinks] = useState<FacilityLinks | null>(null);
  const [history, setHistory] = useState<AuditEvent[]>([]);
  const [historyOffset, setHistoryOffset] = useState(0);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loadStatus, setLoadStatus] = useState<number>();
  const [canWrite, setCanWrite] = useState(false);
  const [canStartPgt, setCanStartPgt] = useState(false);
  const [canStartPcaf, setCanStartPcaf] = useState(false);
  const [pcafAssetClass, setPcafAssetClass] = useState("");
  const [launchSnapshotId, setLaunchSnapshotId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);

  const [editPurpose, setEditPurpose] = useState("");
  const [editStatus, setEditStatus] = useState("active");
  const [editReference, setEditReference] = useState("");
  const [editInstrument, setEditInstrument] = useState("term_loan");
  const [editOther, setEditOther] = useState("");
  const [editOrigination, setEditOrigination] = useState("");
  const [editMaturity, setEditMaturity] = useState("");

  const [snapYear, setSnapYear] = useState(() => {
    const year = opensPositions ? params.get("reporting_year") || "" : "";
    return /^\d{4}$/.test(year) && Number(year) >= 1990 && Number(year) <= 2200
      ? year : String(new Date().getUTCFullYear());
  });
  const initialPositionDay = (name: string, fallback: string) => {
    const day = opensPositions ? params.get(name) || "" : "";
    return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : fallback;
  };
  const [snapStart, setSnapStart] = useState(() => initialPositionDay("period_start", `${snapYear}-01-01`));
  const [snapEnd, setSnapEnd] = useState(() => initialPositionDay("period_end", `${snapYear}-12-31`));
  const [snapAsOf, setSnapAsOf] = useState(snapEnd);
  const [snapCommitted, setSnapCommitted] = useState("");
  const [snapDisbursed, setSnapDisbursed] = useState("");
  const [snapOutstanding, setSnapOutstanding] = useState("");
  const [snapTaxonomy, setSnapTaxonomy] = useState("");

  const [correctId, setCorrectId] = useState("");
  const [correctReason, setCorrectReason] = useState("");
  const [correction, setCorrection] = useState<Record<string, string>>({});

  const [allocSnapshotId, setAllocSnapshotId] = useState("");
  const [allocKind, setAllocKind] = useState("outstanding");
  const [loadedAllocationKey, setLoadedAllocationKey] = useState("");
  const allocationKey = `${facilityId}/${allocSnapshotId}/${allocKind}`;
  const [allocLines, setAllocLines] = useState<Array<{ label: string; share: string; amount: string }>>([
    { label: "", share: "", amount: "" },
  ]);

  const membershipEdit = canEditFinancing({
    role: currentOrganization?.role || "viewer",
    permissions: currentOrganization?.permissions || {},
  });

  const partyName = useMemo(() => {
    const map = new Map(parties.map((row) => [row.id, row.name]));
    return (id: string) => map.get(id) || "Counterparty";
  }, [parties]);
  const partyType = parties.find((row) => row.id === facility?.counterparty_id)?.counterparty_type;

  const reload = useCallback(async () => {
    const [facilityRow, partyRows, snapRows, capabilities] = await Promise.all([
      getFacility(facilityId),
      listCounterparties(),
      listSnapshots(facilityId),
      getCapabilities(),
    ]);
    setFacility(facilityRow);
    setParties(partyRows);
    setSnapshots(snapRows.items);
    setCanWrite(canWriteFinancingRegister(capabilities.modules) && membershipEdit);
    setCanStartPgt(pgtFeatureEnabled() && membershipEdit && capabilities.modules.some((module) => module.code === "pgt_taxonomy" && module.entitled));
    setCanStartPcaf(membershipEdit && capabilities.modules.some((module) => module.code === "pcaf_financed" && module.entitled));
    setEditPurpose(facilityRow.purpose || "");
    setEditStatus(facilityRow.status);
    setEditReference(facilityRow.facility_reference);
    setEditInstrument(facilityRow.instrument_type);
    setEditOther(facilityRow.instrument_other_description || "");
    setEditOrigination(facilityRow.origination_date || "");
    setEditMaturity(facilityRow.maturity_date || "");
    setAllocSnapshotId((previous) => snapRows.items.some((row) => row.id === previous && row.is_effective) ? previous : "");
  }, [facilityId, membershipEdit, currentOrganization?.id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadStatus(undefined);
    setFacility(null);
    reload()
      .catch((exc: unknown) => {
        if (!cancelled) {
          setError(messageFrom(exc));
          if (exc instanceof ApiError) setLoadStatus(exc.status);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(() => {
    if (tab !== "allocations" || !allocSnapshotId) return;
    let cancelled = false;
    setLoadedAllocationKey("");
    listAllocations(facilityId, { snapshot_id: allocSnapshotId, amount_kind: allocKind })
      .then((page) => {
        if (cancelled) return;
        setAllocations(page.items);
        setLoadedAllocationKey(allocationKey);
        setAllocLines(
          page.items.length
            ? page.items.map((row) => ({
                label: row.label,
                share: row.share == null ? "" : String(row.share),
                amount: row.amount == null ? "" : String(row.amount),
              }))
            : [{ label: "", share: "", amount: "" }],
        );
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      });
    return () => {
      cancelled = true;
    };
  }, [tab, facilityId, allocSnapshotId, allocKind, allocationKey]);

  useEffect(() => {
    let cancelled = false;
    listLinks(facilityId)
      .then((payload) => {
        if (!cancelled) setLinks(payload);
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      });
    return () => {
      cancelled = true;
    };
  }, [facilityId]);

  useEffect(() => {
    if (tab !== "audit") return;
    let cancelled = false;
    setHistoryLoading(true);
    listHistory(facilityId, { limit: 20, offset: historyOffset })
      .then((page) => {
        if (!cancelled) {
          setHistory(page.items);
          setHistoryTotal(page.total);
        }
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      }).finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, facilityId, historyOffset]);

  function beginSave() {
    if (submitting.current) return false;
    submitting.current = true;
    setSaving(true);
    setError("");
    setNotice("");
    return true;
  }

  function finishSave() {
    submitting.current = false;
    setSaving(false);
  }

  async function saveOverview(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || !beginSave()) return;
    try {
      const updated = await updateFacility(facilityId, {
        facility_reference: editReference.trim(),
        instrument_type: editInstrument,
        instrument_other_description: editInstrument === "other" ? editOther.trim() : null,
        purpose: editPurpose.trim() || null,
        status: editStatus,
        origination_date: editOrigination || null,
        maturity_date: editMaturity || null,
      });
      setFacility(updated);
      setNotice("Facility details saved.");
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      finishSave();
    }
  }

  async function addPosition(event: FormEvent) {
    event.preventDefault();
    if (!facility || !canWrite || !beginSave()) return;
    try {
      validatePeriod(snapYear, snapStart, snapEnd, snapAsOf);
      await createSnapshot(facilityId, {
        reporting_year: Number(snapYear),
        period_start: snapStart,
        period_end: snapEnd,
        as_of_date: snapAsOf,
        currency: facility.currency,
        committed_amount: moneyOrNull(snapCommitted),
        disbursed_amount: moneyOrNull(snapDisbursed),
        outstanding_amount: moneyOrNull(snapOutstanding),
        taxonomy_assessment_amount: moneyOrNull(snapTaxonomy),
      });
      await reload();
      setNotice("Financing position recorded.");
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      finishSave();
    }
  }

  async function submitCorrection(event: FormEvent) {
    event.preventDefault();
    if (!facility || !canWrite || !correctId || !beginSave()) return;
    try {
      validatePeriod(correction.reporting_year, correction.period_start, correction.period_end, correction.as_of_date);
      const body: Record<string, unknown> = {
        correction_reason: correctReason.trim(),
        reporting_year: Number(correction.reporting_year),
        period_start: correction.period_start,
        period_end: correction.period_end,
        as_of_date: correction.as_of_date,
      };
      for (const kind of AMOUNT_KINDS) body[`${kind}_amount`] = moneyOrNull(correction[`${kind}_amount`]);
      await correctSnapshot(facilityId, correctId, body);
      setCorrectId("");
      setCorrectReason("");
      await reload();
      setNotice("Position correction recorded. Previous values remain in history.");
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      finishSave();
    }
  }

  async function saveAllocations(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || !allocSnapshotId || loadedAllocationKey !== allocationKey || !beginSave()) return;
    try {
      const allocationsPayload = allocLines
        .filter((row) => row.label.trim() || row.share.trim() || row.amount.trim())
        .map((row) => {
          const payload: { label: string; share?: string | null; amount?: string | null } = {
            label: row.label.trim(),
          };
          if (!payload.label) throw new Error("Enter a label for each economic activity.");
          if (row.share.trim()) payload.share = shareOrNull(row.share);
          if (row.amount.trim()) payload.amount = moneyOrNull(row.amount);
          if (payload.share == null && payload.amount == null) {
            throw new Error(`Allocation “${payload.label}” needs a share or an amount.`);
          }
          return payload;
        });
      const page = await replaceAllocations(facilityId, {
        snapshot_id: allocSnapshotId,
        amount_kind: allocKind,
        allocations: allocationsPayload,
      });
      setAllocations(page.items);
      setNotice("Economic allocations saved for the selected position.");
    } catch (exc) {
      setError(messageFrom(exc));
    } finally {
      finishSave();
    }
  }

  if (loading) return <p className="p-8 text-sm text-slate-500">Loading facility…</p>;
  if (!facility) {
    return (
      <div className="space-y-3 p-8">
        <h1 className="text-xl font-semibold text-slate-900">{loadStatus === 403 ? "Access denied" : loadStatus === 404 ? "Facility not found" : "Facility could not be loaded"}</h1>
        <p className="text-sm text-slate-600">{error || "This facility is not available in the current organisation."}</p>
        <Link className="text-sm font-medium text-[#0F6E56]" to={FINANCING_REGISTER_PATH}>Back to register</Link>
      </div>
    );
  }

  const effective = snapshots.filter((row) => row.is_effective);
  const selectedSnap = snapshots.find((row) => row.id === allocSnapshotId);
  const knownAmount = selectedSnap
    ? ({
        committed: selectedSnap.committed_amount,
        disbursed: selectedSnap.disbursed_amount,
        outstanding: selectedSnap.outstanding_amount,
        taxonomy_assessment: selectedSnap.taxonomy_assessment_amount,
      } as Record<string, Money>)[allocKind]
    : null;
  const loadedAllocations = selectedSnap && loadedAllocationKey === allocationKey;
  const shares = allocationTotals(allocations.map((row) => row.share), "1", "share");
  const amounts = allocationTotals(allocations.map((row) => row.amount), knownAmount, "amount");

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "positions", label: "Financing positions" },
    { id: "allocations", label: "Economic allocations" },
    { id: "links", label: "View Related Assessments" },
    { id: "audit", label: "Audit history" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <Landmark className="mt-1 h-7 w-7 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#1D9E75]">Financing register</p>
            <h1 className="mt-0.5 text-[28px] font-bold tracking-[-0.03em] text-[#10221C]">{facility.facility_reference}</h1>
            <p className="mt-1 text-[14px] text-[#5C6B66]">
              {partyName(facility.counterparty_id)} · {facility.instrument_label || INSTRUMENT_LABELS[facility.instrument_type]} · {facility.currency}
            </p>
          </div>
        </div>
        <Link className={quietButtonClass} to={FINANCING_REGISTER_PATH}>Back to register</Link>
      </div>

      <div className={`${cardClass} space-y-3 p-4`}>
        <h2 className="text-[16px] font-bold text-[#10221C]">Facility actions</h2>
        {(() => {
          const classes = pcafAssetClassesForInstrument(facility.instrument_type, partyType);
          const selectedClass = pcafAssetClass || classes[0] || "";
          const equityNote = equityAmountBasisNote(facility.instrument_type);
          return (
            <div className="space-y-3">
              {classes.length > 1 ? (
                <label className="block max-w-sm">
                  <span className={labelClass}>PCAF asset class</span>
                  <select className={controlClass} value={selectedClass} onChange={(event) => setPcafAssetClass(event.target.value)}>
                    {classes.map((item) => <option key={item} value={item}>{PCAF_ASSET_CLASS_LABELS[item] || item}</option>)}
                  </select>
                </label>
              ) : null}
              <label className="block max-w-sm">
                <span className={labelClass}>Financing position</span>
                <select className={controlClass} value={launchSnapshotId} onChange={(event) => setLaunchSnapshotId(event.target.value)}>
                  <option value="">Select later in the assessment</option>
                  {snapshots.filter((row) => row.is_effective).map((row) => (
                    <option key={row.id} value={row.id}>As of {formatDay(row.as_of_date)} · outstanding {formatMoney(row.outstanding_amount, facility.currency)}</option>
                  ))}
                </select>
              </label>
              {equityNote ? <p className="text-[13px] leading-5 text-[#6B5420]">{equityNote}</p> : null}
              {!classes.length ? <p className="text-[13px] text-[#64748B]">This financing instrument is not mapped to a supported PCAF asset class. Continue with manual entry in Portfolio Carbon Accounting.</p> : null}
              <div className="flex flex-wrap gap-2">
                {canStartPcaf && selectedClass ? (
                  <button
                    className={buttonClass}
                    type="button"
                    onClick={() => {
                      const search = new URLSearchParams({
                        counterpartyId: facility.counterparty_id,
                        facilityId: facility.id,
                        loanType: selectedClass,
                      });
                      if (launchSnapshotId) search.set("snapshotId", launchSnapshotId);
                      navigate(`/finance-emission?${search.toString()}`, {
                        state: {
                          counterpartyId: facility.counterparty_id,
                          facilityId: facility.id,
                          snapshotId: launchSnapshotId || undefined,
                          loanType: selectedClass,
                          mode: "finance",
                          startFresh: false,
                          returnUrl: `${FINANCING_REGISTER_PATH}/${facility.id}`,
                        },
                      });
                    }}
                  >
                    Calculate Financed Emissions
                  </button>
                ) : null}
                {canStartPgt ? (
                  <Link
                    className={quietButtonClass}
                    to={`/pgt-taxonomy/new?counterparty_id=${facility.counterparty_id}&financing_instance_id=${encodeURIComponent(facility.instance_key)}&currency=${facility.currency}${launchSnapshotId ? `&financing_snapshot_id=${launchSnapshotId}` : ""}`}
                  >
                    Assess Taxonomy Alignment
                  </Link>
                ) : null}
                <button className={quietButtonClass} type="button" onClick={() => setTab("links")}>View Related Assessments</button>
                <button className={quietButtonClass} type="button" onClick={() => setTab("positions")}>Manage Financing Positions</button>
              </div>
            </div>
          );
        })()}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#E6EBE8] pb-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`rounded-lg px-3 py-2 text-[14px] font-semibold ${tab === item.id ? "bg-[#E8F7F0] text-[#0F6E56]" : "text-[#5C6B66] hover:bg-[#F7FCFA]"}`}
            aria-pressed={tab === item.id}
            onClick={() => { setTab(item.id); setError(""); setNotice(""); }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <p className="text-[14px] text-[#7A3030]" role="alert">{error}</p> : null}
      {notice ? <p className="text-[14px] text-[#0F6E56]">{notice}</p> : null}

      {tab === "overview" ? (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <form className={`${cardClass} space-y-4 p-5`} onSubmit={saveOverview}>
            <h2 className="text-[18px] font-bold text-[#10221C]">Facility Details</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <label>
                <span className={labelClass}>Facility reference</span>
                <input className={controlClass} value={editReference} onChange={(event) => setEditReference(event.target.value)} disabled={!canWrite} required />
              </label>
              <label>
                <span className={labelClass}>Status</span>
                <select className={controlClass} value={editStatus} onChange={(event) => setEditStatus(event.target.value)} disabled={!canWrite}>
                  {FACILITY_STATUSES.map((item) => <option key={item} value={item}>{FACILITY_STATUS_LABELS[item]}</option>)}
                </select>
              </label>
              <label>
                <span className={labelClass}>Financing Instrument</span>
                <select className={controlClass} value={editInstrument} onChange={(event) => setEditInstrument(event.target.value)} disabled={!canWrite}>
                  {INSTRUMENT_TYPES.map((item) => <option key={item} value={item}>{INSTRUMENT_LABELS[item]}</option>)}
                </select>
              </label>
              {editInstrument === "other" ? (
                <label>
                  <span className={labelClass}>Other description</span>
                  <input className={controlClass} value={editOther} onChange={(event) => setEditOther(event.target.value)} disabled={!canWrite} required />
                </label>
              ) : null}
              <label className="md:col-span-2">
                <span className={labelClass}>Use of Proceeds</span>
                <input className={controlClass} value={editPurpose} onChange={(event) => setEditPurpose(event.target.value)} disabled={!canWrite} />
              </label>
              <label><span className={labelClass}>Origination date</span><input className={controlClass} type="date" value={editOrigination} onChange={(event) => setEditOrigination(event.target.value)} disabled={!canWrite} /></label>
              <label><span className={labelClass}>Maturity date</span><input className={controlClass} type="date" value={editMaturity} min={editOrigination || undefined} onChange={(event) => setEditMaturity(event.target.value)} disabled={!canWrite} /></label>
            </div>
            <p className="text-[13px] text-[#64748B]">Counterparty, currency and financing identity cannot be changed after creation.</p>
            {canWrite ? <button className={buttonClass} type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button> : null}
          </form>
          <div className={`${cardClass} space-y-3 p-5`}>
            <h2 className="text-[18px] font-bold text-[#10221C]">Latest effective position</h2>
            {facility.latest_effective_snapshot ? (
              <>
                <p className="text-[14px] text-[#31433E]">
                  As of {formatDay(facility.latest_effective_snapshot.as_of_date)} · reporting year {facility.latest_effective_snapshot.reporting_year}
                </p>
                <dl className="grid gap-2 text-[14px]">
                  <div className="flex justify-between gap-3"><dt className="text-[#64748B]">Committed</dt><dd className="font-mono">{formatMoney(facility.latest_effective_snapshot.committed_amount, facility.currency)}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-[#64748B]">Disbursed</dt><dd className="font-mono">{formatMoney(facility.latest_effective_snapshot.disbursed_amount, facility.currency)}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-[#64748B]">Outstanding</dt><dd className="font-mono">{formatMoney(facility.latest_effective_snapshot.outstanding_amount, facility.currency)}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-[#64748B]">Taxonomy assessment</dt><dd className="font-mono">{formatMoney(facility.latest_effective_snapshot.taxonomy_assessment_amount, facility.currency)}</dd></div>
                </dl>
                {facility.latest_effective_snapshot.warnings.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-sm text-amber-800">
                    {facility.latest_effective_snapshot.warnings.map((warning) => <li key={warning}>{warning.replace(/_/g, " ")}</li>)}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-[14px] text-[#64748B]">No effective position has been recorded yet.</p>
            )}
          </div>
        </div>
      ) : null}

      {tab === "positions" ? (
        <div className="space-y-5">
          <div className={`${cardClass} overflow-x-auto`}>
            <table className="min-w-full text-left text-[14px]">
              <thead className="border-b border-[#E6EBE8] bg-[#F7FCFA] text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Year</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">As of</th>
                  {AMOUNT_KINDS.map((kind) => <th className="px-4 py-3" key={kind}>{AMOUNT_KIND_LABELS[kind]}</th>)}
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {snapshots.length === 0 && <tr><td className="p-4 text-[#64748B]" colSpan={9}>No financing positions recorded.</td></tr>}
                {snapshots.map((row) => (
                  <tr key={row.id} className="border-b border-[#EEF2F0] last:border-0">
                    <td className="px-4 py-3">{row.reporting_year}</td>
                    <td className="px-4 py-3">{formatDay(row.period_start)} – {formatDay(row.period_end)}</td>
                    <td className="px-4 py-3">{formatDay(row.as_of_date)}</td>
                    {AMOUNT_KINDS.map((kind) => <td className="px-4 py-3 tabular-nums" key={kind}>{formatMoney(row[`${kind}_amount`])}</td>)}
                    <td className="px-4 py-3">{row.is_effective ? "Effective" : "Superseded"}{row.correction_reason && <span className="block text-xs text-[#64748B]">{row.correction_reason}</span>}</td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && row.is_effective ? (
                        <button className="font-semibold text-[#0F6E56]" type="button" onClick={() => {
                          setCorrectId(row.id);
                          setCorrectReason("");
                          setCorrection({
                            reporting_year: String(row.reporting_year), period_start: row.period_start,
                            period_end: row.period_end, as_of_date: row.as_of_date,
                            ...Object.fromEntries(AMOUNT_KINDS.map((kind) => [`${kind}_amount`, row[`${kind}_amount`] ?? ""])),
                          });
                        }}>Correct</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {canWrite ? (
            <form className={`${cardClass} grid gap-4 p-5 md:grid-cols-2`} onSubmit={addPosition}>
              <h2 className="md:col-span-2 text-[18px] font-bold text-[#10221C]">Add financing position</h2>
              <label><span className={labelClass}>Reporting year</span><input className={controlClass} value={snapYear} onChange={(event) => setSnapYear(event.target.value)} required /></label>
              <label><span className={labelClass}>As-of date</span><input className={controlClass} type="date" value={snapAsOf} onChange={(event) => setSnapAsOf(event.target.value)} required /></label>
              <label><span className={labelClass}>Period start</span><input className={controlClass} type="date" value={snapStart} onChange={(event) => setSnapStart(event.target.value)} required /></label>
              <label><span className={labelClass}>Period end</span><input className={controlClass} type="date" value={snapEnd} onChange={(event) => setSnapEnd(event.target.value)} required /></label>
              <label><span className={labelClass}>Committed</span><input className={amountInputClass} value={snapCommitted} onChange={(event) => setSnapCommitted(event.target.value)} placeholder="Blank = unknown" title={AMOUNT_TOOLTIPS.committed} /></label>
              <label><span className={labelClass}>Disbursed</span><input className={amountInputClass} value={snapDisbursed} onChange={(event) => setSnapDisbursed(event.target.value)} placeholder="Blank = unknown" title={AMOUNT_TOOLTIPS.disbursed} /></label>
              <label><span className={labelClass}>Outstanding</span><input className={amountInputClass} value={snapOutstanding} onChange={(event) => setSnapOutstanding(event.target.value)} placeholder="Blank = unknown" title={AMOUNT_TOOLTIPS.outstanding} /></label>
              <label><span className={labelClass}>Taxonomy assessment</span><input className={amountInputClass} value={snapTaxonomy} onChange={(event) => setSnapTaxonomy(event.target.value)} placeholder="Blank = unknown" title={AMOUNT_TOOLTIPS.taxonomy_assessment} /></label>
              <div className="md:col-span-2"><button className={buttonClass} type="submit" disabled={saving}>Record position</button></div>
            </form>
          ) : null}

          {canWrite && correctId ? (
            <form className={`${cardClass} grid gap-4 p-5 md:grid-cols-2`} onSubmit={submitCorrection}>
              <h2 className="md:col-span-2 text-[18px] font-bold text-[#10221C]">Correct effective position</h2>
              <label className="md:col-span-2"><span className={labelClass}>Correction reason</span><input className={controlClass} value={correctReason} onChange={(event) => setCorrectReason(event.target.value)} required maxLength={1000} /></label>
              {([["reporting_year", "Reporting year"], ["period_start", "Period start"], ["period_end", "Period end"], ["as_of_date", "As-of date"]] as const).map(([field, label]) => (
                <label key={field}><span className={labelClass}>{label}</span><input className={controlClass} type={field === "reporting_year" ? "text" : "date"} required value={correction[field]} onChange={(event) => setCorrection((previous) => ({ ...previous, [field]: event.target.value }))} /></label>
              ))}
              {AMOUNT_KINDS.map((kind) => {
                const field = `${kind}_amount`;
                return <label key={field}><span className={labelClass}>{AMOUNT_KIND_LABELS[kind]}</span><input className={amountInputClass} inputMode="decimal" placeholder="Blank = unknown" value={correction[field]} onChange={(event) => setCorrection((previous) => ({ ...previous, [field]: event.target.value }))} /></label>;
              })}
              <div className="md:col-span-2 flex gap-2">
                <button className={buttonClass} type="submit" disabled={saving}>Save correction</button>
                <button className={quietButtonClass} type="button" onClick={() => setCorrectId("")}>Cancel</button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}

      {tab === "allocations" ? (
        <div className="space-y-5">
          <div className={`${cardClass} grid gap-4 p-5 md:grid-cols-2`}>
            <label>
              <span className={labelClass}>Effective position</span>
              <select className={controlClass} disabled={saving} value={allocSnapshotId} onChange={(event) => setAllocSnapshotId(event.target.value)}>
                <option value="">Select a position</option>
                {effective.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.reporting_year} · as of {formatDay(row.as_of_date)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={labelClass}>Amount basis</span>
              <select className={controlClass} disabled={saving} value={allocKind} onChange={(event) => setAllocKind(event.target.value)}>
                {AMOUNT_KINDS.map((item) => <option key={item} value={item}>{AMOUNT_KIND_LABELS[item]}</option>)}
              </select>
            </label>
            <p className="md:col-span-2 text-[13px] text-[#64748B]">
              Economic allocations split facility amounts by activity. They are separate from Pakistan Green Taxonomy activity allocations.
            </p>
            {!allocSnapshotId && <p className="text-sm text-[#64748B]">Select an effective position and amount basis to view allocations.</p>}
            {allocSnapshotId && !loadedAllocations && !error && <p className="text-sm text-[#64748B]">Loading allocations…</p>}
            {loadedAllocations && (
              <dl className="grid gap-3 text-sm sm:grid-cols-2 md:col-span-2 lg:grid-cols-4">
                <div><dt>Allocated share{shares.partial ? " (known)" : ""}</dt><dd className="font-semibold">{shares.allocated ?? "Unknown"}</dd></div>
                <div><dt>Remaining share</dt><dd className="font-semibold">{shares.remaining ?? "Unknown"}</dd></div>
                <div><dt>Allocated amount{amounts.partial ? " (known)" : ""}</dt><dd className="font-semibold">{amounts.allocated == null ? "Unknown" : formatMoney(amounts.allocated, facility.currency)}</dd></div>
                <div><dt>Remaining amount</dt><dd className="font-semibold">{amounts.remaining == null ? "Unknown" : formatMoney(amounts.remaining, facility.currency)}</dd></div>
              </dl>
            )}
          </div>
          {loadedAllocations && (canWrite ? (
            <form className={`${cardClass} space-y-3 p-5`} onSubmit={saveAllocations}>
              {allocLines.map((row, index) => (
                <div key={index} className="grid gap-3 md:grid-cols-[1.4fr_0.8fr_0.8fr_auto]">
                  <input aria-label={`Economic activity ${index + 1}`} className={controlClass} disabled={saving} value={row.label} onChange={(event) => setAllocLines((lines) => lines.map((item, i) => i === index ? { ...item, label: event.target.value } : item))} placeholder="Economic activity label" />
                  <input aria-label={`Share ${index + 1}`} className={amountInputClass} disabled={saving} value={row.share} onChange={(event) => setAllocLines((lines) => lines.map((item, i) => i === index ? { ...item, share: event.target.value } : item))} placeholder="Share 0–1" />
                  <input aria-label={`Allocation amount ${index + 1}`} className={amountInputClass} disabled={saving} value={row.amount} onChange={(event) => setAllocLines((lines) => lines.map((item, i) => i === index ? { ...item, amount: event.target.value } : item))} placeholder="Amount" />
                  <button className={quietButtonClass} type="button" disabled={saving} onClick={() => setAllocLines((lines) => lines.filter((_, i) => i !== index))}>Remove line</button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <button className={quietButtonClass} type="button" disabled={saving} onClick={() => setAllocLines((lines) => [...lines, { label: "", share: "", amount: "" }])}>Add line</button>
                <button className={buttonClass} type="submit" disabled={saving}>Save allocations</button>
              </div>
            </form>
          ) : (
            <div className={`${cardClass} p-5 text-[14px] text-[#31433E]`}>
              {allocations.length === 0 ? "No economic allocations for this position and amount basis." : (
                <ul className="space-y-2">
                  {allocations.map((row) => (
                    <li key={row.id}>{row.label}: share {row.share ?? "—"}, amount {formatMoney(row.amount, facility.currency)}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {tab === "links" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className={`${cardClass} p-5`}>
            <h2 className="text-[18px] font-bold text-[#10221C]">Portfolio Carbon Accounting</h2>
            {!links?.pcaf.length ? (
              <p className="mt-3 text-[14px] text-[#64748B]">No confirmed PCAF calculations are bound to this financing facility.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-[14px]">
                {links.pcaf.map((row) => (
                  <li key={row.id} className="rounded-lg border border-[#E6EBE8] px-3 py-2">
                    <p className="font-semibold">{row.formula_id || "PCAF calculation"} · {row.status || "saved"}</p>
                    <p>Reporting period: {row.reporting_year || "—"}{row.period_start && row.period_end ? ` · ${row.period_start} to ${row.period_end}` : ""}</p>
                    <p>Financing position: {row.financing_position_date || "Not recorded"} · {row.financing_position_status || "unbound"}</p>
                    <p>Financed emissions: {row.financed_emissions ?? "Not calculated"}</p>
                    <Link className="font-semibold text-[#0F6E56] hover:underline" to={`/bank-portfolio/${facility.counterparty_id}`}>Open counterparty calculations</Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[18px] font-bold text-[#10221C]">Pakistan Green Taxonomy</h2>
              {canStartPgt && <Link className={buttonClass} to={`/pgt-taxonomy/new?counterparty_id=${facility.counterparty_id}&financing_instance_id=${encodeURIComponent(facility.instance_key)}`}>
                Start PGT assessment
              </Link>}
            </div>
            {!links?.pgt.length ? (
              <p className="mt-3 text-[14px] text-[#64748B]">No taxonomy alignment assessments are linked to this financing facility.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-[14px]">
                {links.pgt.map((row) => (
                  <li key={row.id} className="rounded-lg border border-[#E6EBE8] px-3 py-2">
                    <Link className="font-semibold text-[#0F6E56] hover:underline" to={`/pgt-taxonomy/assessments/${row.id}`}>
                      Taxonomy alignment assessment · {row.status} · {row.reporting_year}
                    </Link>
                    <p>Reporting period: {row.period_start || "—"} to {row.period_end || "—"}</p>
                    <p>Financing position: {row.financing_position_date || "Not bound"} · {row.financing_position_status || "unbound"}</p>
                    <p>Assessment outcome: {row.taxonomy_outcome || row.status}. Eligibility and alignment are not assumed.</p>
                    {row.confirmed_facility_binding === false ? <p>Financing identity is recorded; the facility position is not bound.</p> : null}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[12px] text-[#64748B]">Starting an assessment does not bind a financing position automatically, and does not assume taxonomy eligibility or alignment.</p>
          </div>
        </div>
      ) : null}

      {tab === "audit" ? (
        <div className={`${cardClass} overflow-x-auto`}>
          <table className="min-w-full text-left text-[14px]">
            <thead className="border-b border-[#E6EBE8] bg-[#F7FCFA] text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Detail</th>
              </tr>
            </thead>
            <tbody>
              {historyLoading ? (
                <tr><td className="px-4 py-8 text-[#64748B]" colSpan={4}>Loading audit history…</td></tr>
              ) : history.length === 0 ? (
                <tr><td className="px-4 py-8 text-[#64748B]" colSpan={4}>No audit events yet.</td></tr>
              ) : history.map((row) => (
                <tr key={row.id} className="border-b border-[#EEF2F0] last:border-0">
                  <td className="px-4 py-3">{formatStamp(row.created_at)}</td>
                  <td className="px-4 py-3">{ACTION_LABELS[row.action] || row.action}</td>
                  <td className="px-4 py-3 text-[#64748B]">{row.actor_id ? row.actor_id === user?.id ? "You" : "Organisation member" : "Not recorded"}</td>
                  <td className="px-4 py-3 text-[#31433E]">{typeof row.detail?.reason === "string" ? row.detail.reason : typeof row.detail?.facility_reference === "string" ? String(row.detail.facility_reference) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {historyTotal > 20 && <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm text-[#64748B]">
            <p>{historyOffset + 1}–{Math.min(historyOffset + 20, historyTotal)} of {historyTotal} events</p>
            <div className="flex gap-2">
              <button className={quietButtonClass} disabled={historyLoading || historyOffset === 0} onClick={() => setHistoryOffset((offset) => offset - 20)}>Previous</button>
              <button className={quietButtonClass} disabled={historyLoading || historyOffset + 20 >= historyTotal} onClick={() => setHistoryOffset((offset) => offset + 20)}>Next</button>
            </div>
          </div>}
        </div>
      ) : null}
    </div>
  );
}
