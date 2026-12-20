import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Calendar, ChevronRight, ClipboardList, Clock, FileText, History, Layers, Search, SlidersHorizontal, UsersRound } from "lucide-react";
import { listCounterparties, type CounterpartyOut } from "@/api/portfolio";
import { listFinancingOptions } from "@/features/financing-register/api";
import { financingOptionLabel } from "@/features/financing-register/labels";
import { readSelectedReportingYear, REPORTING_YEAR_EVENT } from "@/features/emission-calculator/results/reportingYear";
import { getCatalogue, getProgress, listAssessments, listRevisions } from "./api";
import { StatusDonut } from "./healthChart";
import { PgtLayout } from "./PgtLayout";
import { sumCounts, workflowLabel } from "./rules";
import { PGT_PATH, type AssessmentProgress, type RegisterItem, type RevisionRecord } from "./types";
import { buttonClass, cardClass, controlClass, fieldClass, labelClass, quietButtonClass } from "./ui";

type Filters = {
  counterparty_id: string;
  sector: string;
  reporting_year: string;
  period_start: string;
  period_end: string;
  status: string;
};

type UpdateEvent = {
  id: string;
  at: string;
  name: string;
  revisionNo: number;
  assessmentId: string;
};

const EMPTY_FILTERS: Filters = {
  counterparty_id: "",
  sector: "",
  reporting_year: "",
  period_start: "",
  period_end: "",
  status: "",
};

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The register could not be loaded.";
}

function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function relativeTime(value: string): string {
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return value;
  const minutes = Math.round((Date.now() - then) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days}d ago`;
  return formatDay(value);
}

function pageFacts(items: RegisterItem[], progress: Record<string, AssessmentProgress | null>) {
  const parties = new Set<string>();
  let known = 0;
  let pending = 0;
  let expert = 0;
  let blockedRows = 0;
  let pendingRows = 0;
  let reviewRows = 0;
  let inProgress = 0;
  let storedRows = 0;
  let unansweredOnly = 0;
  let blockedId = "";
  for (const item of items) {
    parties.add(item.counterparty_id);
    const counts = progress[item.id];
    if (!counts) continue;
    known += 1;
    const activity = sumCounts(counts.activities);
    const pendingCount = activity.pending_evidence + counts.mss.pending_evidence;
    const blockedCount = activity.blocked_requirements + counts.mss.blocked_requirements;
    const reviewCount = activity.in_review + counts.mss.in_review;
    pending += pendingCount;
    expert += activity.expert_review_requirements + counts.mss.expert_review_requirements;
    if (blockedCount > 0) {
      blockedRows += 1;
      if (!blockedId) blockedId = item.id;
    } else if (pendingCount > 0) pendingRows += 1;
    else if (reviewCount > 0) reviewRows += 1;
    else if (activity.answered > 0 && activity.unanswered > 0) inProgress += 1;
    else if (activity.answered > 0) storedRows += 1;
    else unansweredOnly += 1;
  }
  return { parties: parties.size, known, pending, expert, blockedRows, pendingRows, reviewRows, inProgress, storedRows, unansweredOnly, blockedId };
}

export default function AssessmentRegister() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [advanced, setAdvanced] = useState(false);
  const [query, setQuery] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<RegisterItem[]>([]);
  const [progress, setProgress] = useState<Record<string, AssessmentProgress | null>>({});
  const [updates, setUpdates] = useState<UpdateEvent[]>([]);
  const [counterparties, setCounterparties] = useState<CounterpartyOut[]>([]);
  const [financingNames, setFinancingNames] = useState<Record<string, string>>({});
  const [sectors, setSectors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workspaceYear, setWorkspaceYear] = useState(readSelectedReportingYear);

  useEffect(() => {
    const onYear = () => setWorkspaceYear(readSelectedReportingYear());
    window.addEventListener(REPORTING_YEAR_EVENT, onYear);
    return () => window.removeEventListener(REPORTING_YEAR_EVENT, onYear);
  }, []);

  useEffect(() => {
    let active = true;
    listFinancingOptions().then(({ items }) => {
      if (active) setFinancingNames(Object.fromEntries(items.map((item) => [
        `${item.counterparty_id}:${item.financing_instance_id}`, financingOptionLabel(item),
      ])));
    }).catch(() => { /* Keep assessment rows available even if financing labels cannot be loaded. */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const year = Number(applied.reporting_year);
    Promise.all([
      listAssessments({
        counterparty_id: applied.counterparty_id || undefined,
        sector: applied.sector || undefined,
        reporting_year: Number.isInteger(year) && year > 0 ? year : undefined,
        period_start: applied.period_start || undefined,
        period_end: applied.period_end || undefined,
        status: applied.status || undefined,
        limit: pageSize,
        offset,
      }),
      listCounterparties().catch(() => [] as CounterpartyOut[]),
      getCatalogue().catch(() => null),
    ])
      .then(async ([page, parties, catalogue]) => {
        if (cancelled) return;
        setItems(page.items);
        setTotal(page.total);
        setCounterparties(parties);
        const sectorList: string[] = [];
        if (catalogue) {
          for (const activity of catalogue.activities) {
            if (!sectorList.includes(activity.sector)) sectorList.push(activity.sector);
          }
          sectorList.sort();
        }
        setSectors(sectorList);
        const counts = await Promise.all(
          page.items.map(async (item) => {
            try {
              return [item.id, await getProgress(item.id)] as const;
            } catch {
              return [item.id, null] as const;
            }
          }),
        );
        const histories = await Promise.all(
          page.items.map(async (item) => {
            try {
              return { item, revisions: await listRevisions(item.id) };
            } catch {
              return { item, revisions: [] as RevisionRecord[] };
            }
          }),
        );
        if (cancelled) return;
        setProgress(Object.fromEntries(counts));
        const names = new Map(parties.map((row) => [row.id, row.name]));
        const events = histories
          .flatMap(({ item, revisions }) => revisions.map((revision) => ({
            id: revision.id,
            at: revision.created_at || "",
            name: names.get(item.counterparty_id) || item.counterparty_id,
            revisionNo: revision.revision_no,
            assessmentId: item.id,
          })))
          .filter((event) => event.at)
          .sort((left, right) => (left.at < right.at ? 1 : -1))
          .slice(0, 4);
        setUpdates(events);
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
  }, [applied, offset, pageSize]);

  function apply(event?: FormEvent) {
    event?.preventDefault();
    setOffset(0);
    setApplied(filters);
  }

  function setQuick(partial: Partial<Filters>) {
    const next = { ...applied, ...partial };
    setFilters({ ...filters, ...partial });
    setApplied(next);
    setOffset(0);
  }

  const names = new Map(counterparties.map((row) => [row.id, row.name]));
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) => {
      const name = (names.get(item.counterparty_id) || item.counterparty_id).toLowerCase();
      return name.includes(needle)
        || (financingNames[`${item.counterparty_id}:${item.financing_instance_id}`] || "").toLowerCase().includes(needle)
        || item.financing_instance_id.toLowerCase().includes(needle)
        || item.activity_codes.some((code) => code.toLowerCase().includes(needle));
    });
  }, [items, query, counterparties, financingNames]);
  const facts = useMemo(() => pageFacts(visible, progress), [visible, progress]);
  const visibleUpdates = updates.filter((event) => visible.some((item) => item.id === event.assessmentId));
  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + items.length, total);
  const periods = useMemo(() => {
    const values: { start: string; end: string }[] = [];
    for (const item of items) {
      if (!values.some((period) => period.start === item.period_start && period.end === item.period_end)) {
        values.push({ start: item.period_start, end: item.period_end });
      }
    }
    return values;
  }, [items]);
  const periodValue = applied.period_start && applied.period_end ? `${applied.period_start}|${applied.period_end}` : "";

  const pageNumber = Math.floor(offset / pageSize) + 1;
  const health = healthModel(facts);
  const selectClass = `${fieldClass} h-11 shrink-0 px-3`;

  return (
    <PgtLayout>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<ClipboardList strokeWidth={1.75} />} label="Draft Assessments" value={loading ? "—" : String(total)} tone="mint" note="Filtered register" />
        <Kpi icon={<Layers strokeWidth={1.75} />} label="Counterparties Under Assessment" value={loading ? "—" : String(facts.parties)} note="This page" />
        <Kpi icon={<Clock strokeWidth={1.75} />} label="Outstanding Documentation" value={loading ? "—" : facts.known ? String(facts.pending) : "—"} tone="warm" note="This page" />
        <Kpi icon={<UsersRound strokeWidth={1.75} />} label="Pending Technical Review" value={loading ? "—" : facts.known ? String(facts.expert) : "—"} note="This page" />
      </section>

      <form onSubmit={apply} className={`${cardClass} p-4`}>
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search this page</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#94A3B8]" strokeWidth={1.75} aria-hidden />
            <input className={`${controlClass} pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this page" />
          </label>
          <label className="xl:w-[150px]">
            <span className="sr-only">Sector</span>
            <select className={`${selectClass} w-full`} value={applied.sector} onChange={(event) => setQuick({ sector: event.target.value })}>
              <option value="">All sectors</option>
              {sectors.map((sector) => <option key={sector} value={sector}>{sector}</option>)}
            </select>
          </label>
          <label className="xl:w-[140px]">
            <span className="sr-only">Workflow</span>
            <select className={`${selectClass} w-full`} value={applied.status} onChange={(event) => setQuick({ status: event.target.value })}>
              <option value="">All workflow statuses</option>
              <option value="draft">Draft</option>
            </select>
          </label>
          <label className="xl:w-[210px]">
            <span className="sr-only">Reporting period</span>
            <span className="relative block">
              <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" strokeWidth={1.75} aria-hidden />
              <select
                className={`${selectClass} w-full pl-8`}
                value={periodValue}
                onChange={(event) => {
                  const [start, end] = event.target.value.split("|");
                  setQuick({ period_start: start || "", period_end: end || "" });
                }}
              >
                <option value="">All periods</option>
                {periods.map((period) => (
                  <option key={`${period.start}|${period.end}`} value={`${period.start}|${period.end}`}>
                    {formatDay(period.start)} – {formatDay(period.end)}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <button className={quietButtonClass} type="button" aria-expanded={advanced} onClick={() => setAdvanced((open) => !open)}>
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            More filters
          </button>
        </div>
        <p className="mt-2 text-[12px] font-medium text-[#64748B]">Reporting year {workspaceYear} is the workspace selection and does not filter this register.</p>
        {advanced ? (
          <div className="grid gap-3 border-t border-[#E7F0EC] pt-3 md:grid-cols-3">
            <label>
              <span className={labelClass}>Assessment year</span>
              <input className={controlClass} inputMode="numeric" value={filters.reporting_year} onChange={(event) => setFilters({ ...filters, reporting_year: event.target.value })} />
            </label>
            <label>
              <span className={labelClass}>Period from</span>
              <input className={controlClass} type="date" value={filters.period_start} onChange={(event) => setFilters({ ...filters, period_start: event.target.value })} />
            </label>
            <label>
              <span className={labelClass}>Period to</span>
              <input className={controlClass} type="date" value={filters.period_end} onChange={(event) => setFilters({ ...filters, period_end: event.target.value })} />
            </label>
            <div>
              <button className={buttonClass} type="submit">Apply</button>
            </div>
          </div>
        ) : null}
      </form>

      {loading ? <p className="text-[13px] text-[#64748B]">Loading assessments…</p> : null}
      {error ? <div className={`${cardClass} p-4`} role="alert"><h2 className="text-[15px] font-semibold">The register could not be loaded</h2><p className="mt-1 text-[13px] text-[#64748B]">{error}</p></div> : null}
      {!loading && !error && visible.length === 0 ? (
        <div className={`${cardClass} p-4`}>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">No draft assessments</h2>
          <p className="mt-1 text-[13px] text-[#64748B]">{query ? "No assessment on this page matches the search." : "No draft assessment matches these filters. Start a new assessment to record a financing facility."}</p>
        </div>
      ) : null}
      {!loading && !error && visible.length > 0 ? (
        <div className={`${cardClass} overflow-hidden p-0`}>
          <table className="w-full table-fixed text-left">
            <thead className="border-b border-[#EEF2F1] text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748B]">
              <tr>
                <th className="w-[20%] whitespace-nowrap px-4 py-3.5">Counterparty</th>
                <th className="w-[14%] whitespace-nowrap px-3 py-3.5">Financing facility</th>
                <th className="w-[10%] whitespace-nowrap px-3 py-3.5">Activity codes</th>
                <th className="w-[10%] whitespace-nowrap px-3 py-3.5">Sector</th>
                <th className="w-[11%] whitespace-nowrap px-3 py-3.5">Period</th>
                <th className="w-[8%] whitespace-nowrap px-3 py-3.5">Workflow status</th>
                <th className="w-[12%] whitespace-nowrap px-3 py-3.5">Review status</th>
                <th className="whitespace-nowrap px-3 py-3.5">Response progress</th>
                <th className="w-10 px-2 py-3.5"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const name = names.get(item.counterparty_id) || item.counterparty_id;
                return (
                  <tr key={item.id} className="border-b border-[#F4F7F6] last:border-b-0">
                    <td className="px-4 py-3.5">
                      <Link className="flex min-w-0 items-center gap-2.5" to={`${PGT_PATH}/assessments/${item.id}`}>
                        <FileText className="h-5 w-5 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-bold text-[#10221C]">{name}</span>
                          <span className="mt-0.5 block truncate text-[13px] text-[#64748B]">{item.sectors[0] || "Sector not recorded"}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-[13px] font-medium text-[#334155]">{financingNames[`${item.counterparty_id}:${item.financing_instance_id}`] || "Financing reference on file"}</td>
                    <td className="px-3 py-3.5">
                      <span className="flex flex-wrap gap-1">
                        {item.activity_codes.length ? item.activity_codes.map((code) => (
                          <span key={code} className="rounded-md bg-[#F3FAF7] px-2 py-0.5 text-[12px] font-bold text-[#0F6E56]">{code}</span>
                        )) : <span className="text-[13px] text-[#94A3B8]">None</span>}
                      </span>
                    </td>
                    <td className="truncate px-3 py-3.5 text-[14px] font-medium text-[#334155]" title={item.sectors.join(", ")}>{item.sectors[0] || "None recorded"}</td>
                    <td className="px-3 py-3.5 text-[13px] font-medium leading-5 text-[#334155]">{formatDay(item.period_start)}<br />{formatDay(item.period_end)}</td>
                    <td className="px-3 py-3.5"><span className="rounded-full bg-[#FBF6EA] px-2.5 py-0.5 text-[12px] font-semibold text-[#8A6A2F]">{workflowLabel(item.status)}</span></td>
                    <td className="px-3 py-3.5"><ReviewStatus counts={progress[item.id]} /></td>
                    <td className="px-3 py-3.5"><ProgressReview counts={progress[item.id]} /></td>
                    <td className="px-2 py-3.5 text-right">
                      <Link className="inline-flex text-[#64748B] hover:text-[#22634E]" to={`${PGT_PATH}/assessments/${item.id}`} aria-label={`Open ${name}`}>
                        <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="flex h-14 items-center justify-between gap-3 border-t border-[#EEF2F1] px-4 text-[13px] font-medium text-[#64748B]">
            <p>Showing {pageStart}–{pageEnd} of {total}</p>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 whitespace-nowrap">
                Rows per page
                <select className={`${fieldClass} h-8 w-14 px-2`} value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setOffset(0); }}>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                </select>
              </label>
              <button className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E8EA] disabled:text-[#CBD5E1]" type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - pageSize))} aria-label="Previous page">‹</button>
              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-[#22634E] px-2 font-medium text-white">{pageNumber}</span>
              <button className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E8EA] disabled:text-[#CBD5E1]" type="button" disabled={offset + pageSize >= total} onClick={() => setOffset(offset + pageSize)} aria-label="Next page">›</button>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && !error ? (
        <section className="grid items-stretch gap-4 xl:grid-cols-2">
          <article className={`${cardClass} flex h-full flex-col p-5`}>
            <h2 className="flex items-center gap-2 text-[18px] font-bold tracking-[-0.02em] text-[#10221C]">
              <Activity className="h-5 w-5 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
              Assessment Status Breakdown
            </h2>
            <p className="mt-1 text-[13px] text-[#64748B]">Workflow progress for assessments on this page. This is not a classification outcome.</p>
            <div className="mt-5 flex flex-col gap-5 xl:flex-row xl:items-center">
              <div className="flex items-center gap-5">
                <StatusDonut slices={health.slices} total={health.total} caption="Assessments" />
                <ul className="space-y-2.5 text-[14px] font-medium text-[#334155]">
                  {health.slices.map((slice) => (
                    <li key={slice.name} className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: slice.color }} />
                      <span>{slice.name}</span>
                      <span className="font-semibold tabular-nums text-[#64748B]">{slice.value} ({shareOf(slice.value, health.total)}%)</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
          <article className={`${cardClass} flex h-full flex-col p-5`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-[18px] font-bold tracking-[-0.02em] text-[#10221C]">
                <History className="h-5 w-5 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
                Recent Assessment Activity
              </h2>
              {visibleUpdates[0] ? <Link className="text-[14px] font-semibold text-[#22634E]" to={`${PGT_PATH}/assessments/${visibleUpdates[0].assessmentId}?step=6`}>Open history</Link> : null}
            </div>
            <p className="mt-1 text-[13px] text-[#64748B]">Recorded revisions for assessments on this page.</p>
            {visibleUpdates.length === 0 ? <p className="mt-3 text-[13px] text-[#64748B]">No assessment activity is recorded for these rows.</p> : (
              <ul className="mt-3">
                {visibleUpdates.map((event) => (
                  <li key={event.id} className="flex items-start gap-2.5 border-b border-[#F4F7F6] py-3 last:border-b-0">
                    <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-[#10221C]">Revision {event.revisionNo} stored · {event.name}</p>
                    </div>
                    <time className="shrink-0 text-[13px] font-medium text-[#64748B]" dateTime={event.at}>{relativeTime(event.at)}</time>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>
      ) : null}
    </PgtLayout>
  );
}

function shareOf(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((value / total) * 100);
}

function healthModel(facts: ReturnType<typeof pageFacts>) {
  const total = facts.known;
  const slices = [
    { name: "On track", value: facts.storedRows, color: "#1D9E75" },
    { name: "In progress", value: facts.inProgress + facts.reviewRows, color: "#B7E6D4" },
    { name: "Needs attention", value: facts.pendingRows + facts.unansweredOnly, color: "#E8C56A" },
    { name: "Blocked", value: facts.blockedRows, color: "#F0A8A8" },
  ];
  const moving = slices[0].value + slices[1].value;
  const attention = slices[2].value;
  const blocked = slices[3].value;
  const details = [
    attention ? `${attention} ${attention === 1 ? "requires" : "require"} attention` : "",
    blocked ? `${blocked} ${blocked === 1 ? "is" : "are"} currently blocked` : "",
  ].filter(Boolean);
  const takeaway = total === 0
    ? "No assessment progress is loaded on this page."
    : `${moving} of ${total} assessments (${shareOf(moving, total)}%) are on track or in progress.${details.length ? ` ${details.join(" and ")}.` : ""}`;
  return { slices, takeaway, total };
}

function Kpi({ icon, label, value, tone = "white", note }: { icon: ReactNode; label: string; value: string; tone?: "white" | "mint" | "warm"; note?: string }) {
  const surface = tone === "mint" ? "border-[#E3F2EA] bg-[#F4FBF8]" : tone === "warm" ? "border-[#F3E6C4] bg-[#FFF8F0]" : "border-[#E6EBE8] bg-white";
  const iconColor = tone === "warm" ? "text-[#C4923A]" : "text-[#1D9E75]";
  const noteColor = tone === "warm" ? "text-[#C4923A]" : "text-[#1D9E75]";
  return (
    <article className={`rounded-xl border px-4 py-3 shadow-[0_1px_2px_rgba(16,44,40,0.04)] ${surface}`}>
      <div className="flex items-center gap-2.5">
        <span className={`${iconColor} [&_svg]:h-5 [&_svg]:w-5`}>{icon}</span>
        <p className="text-[13px] font-semibold text-[#334155]">{label}</p>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="text-[28px] font-bold leading-none tracking-[-0.04em] text-[#10221C] tabular-nums">{value}</p>
        {note ? <p className={`pb-1 text-right text-[13px] font-semibold leading-4 ${noteColor}`}>{note}</p> : null}
      </div>
    </article>
  );
}

function ReviewStatus({ counts }: { counts: AssessmentProgress | null | undefined }) {
  if (!counts) return <span className="text-[12px] text-[#94A3B8]">Unavailable</span>;
  const activity = sumCounts(counts.activities);
  const pending = activity.pending_evidence + counts.mss.pending_evidence;
  const review = activity.expert_review_requirements + counts.mss.expert_review_requirements;
  const blocked = activity.blocked_requirements + counts.mss.blocked_requirements;
  if (blocked > 0) return <span className="text-[12px] font-semibold text-[#9F3A3A]">Blocked requirements</span>;
  if (review > 0) return <span className="text-[12px] font-semibold text-[#8A6A2F]">Pending technical review</span>;
  if (pending > 0) return <span className="text-[12px] font-semibold text-[#8A6A2F]">Outstanding documentation</span>;
  return <span className="text-[12px] font-semibold text-[#475569]">No review hold</span>;
}

function ProgressReview({ counts }: { counts: AssessmentProgress | null | undefined }) {
  if (!counts) return <span className="text-[12px] text-[#94A3B8]">Unavailable</span>;
  const activity = sumCounts(counts.activities);
  const total = activity.answered + activity.unanswered;
  const ratio = total === 0 ? 0 : Math.round((activity.answered / total) * 100);
  return (
    <div className="min-w-[8rem]">
      <div className="flex items-center gap-2">
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#E7F0EC]">
          <span className="block h-full rounded-full bg-[#1D9E75]" style={{ width: `${ratio}%` }} />
        </span>
        <span className="whitespace-nowrap text-[13px] font-bold tabular-nums text-[#10221C]" title="Response progress, not taxonomy alignment">{total === 0 ? "—" : `${ratio}%`}</span>
      </div>
    </div>
  );
}

