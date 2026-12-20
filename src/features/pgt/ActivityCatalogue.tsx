import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Bus,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Factory,
  Fish,
  Layers,
  Map as MapIcon,
  Monitor,
  Search,
  ShieldAlert,
  Sprout,
  Trash2,
  Trees,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { getCatalogue, getCatalogueActivity, getMssRequirements } from "./api";
import { PgtLayout } from "./PgtLayout";
import { objectiveLabel } from "./rules";
import type {
  CatalogueActivity,
  CatalogueActivityReference,
  CataloguePractice,
  CatalogueReference,
  CatalogueSummary,
  RequirementNode,
} from "./types";
import { cardClass, fieldClass } from "./ui";

const PAGE_SIZE = 12;

const SECTOR_NAV: { name: string; icon: LucideIcon }[] = [
  { name: "Energy", icon: Zap },
  { name: "Manufacturing", icon: Factory },
  { name: "Construction", icon: Building2 },
  { name: "Transport", icon: Bus },
  { name: "Water", icon: Droplets },
  { name: "Waste", icon: Trash2 },
  { name: "Water and waste", icon: Waves },
  { name: "Information and communications technology", icon: Monitor },
  { name: "Agriculture", icon: Sprout },
  { name: "Forestry", icon: Trees },
  { name: "Fishing and aquaculture", icon: Fish },
  { name: "Tourism", icon: MapIcon },
  { name: "Disaster risk management", icon: ShieldAlert },
];

const PATHWAY_ORDER = [
  "climate_change_mitigation",
  "climate_change_adaptation",
  "land_use_multiple_objectives",
  "tourism",
];

const PRACTICE_CLASS: Record<string, string> = {
  basic: "Basic",
  intermediate: "Intermediate",
  advanced: "Advanced",
  transitional: "Transitional",
  additional_eligible_green: "Additional eligible practice",
  ineligible: "Ineligible practice",
};

const PRACTICE_LOGIC: Record<string, string> = {
  single_practice: "Single practice",
  alternative_eligible: "Alternative eligible practice",
  any_one_triggers_ineligibility: "Any one of these makes the practice ineligible",
  single_printed_item: "Single printed item",
};

const RESTRICTED_LABELS: Record<string, string> = {
  green: "Green pathway restricted",
  amber_flaring: "Amber flaring pathway restricted",
  m9_heat_pump_modular_ac: "Heat-pump and modular air-conditioning pathway restricted",
  option_1b_grid_average: "Option 1(b) grid-average pathway restricted",
};

type DetailTab = "overview" | "criteria" | "safeguards" | "references";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The catalogue could not be loaded.";
}

function matchesQuery(item: CatalogueActivity, needle: string): boolean {
  if (!needle) return true;
  return item.code.toLowerCase().includes(needle)
    || item.title.toLowerCase().includes(needle)
    || (item.description || "").toLowerCase().includes(needle);
}

function coverageNotes(code: string, reference: CatalogueReference | undefined): string[] {
  if (!reference) return ["Listed in the official catalogue"];
  const notes = ["Listed in the official catalogue"];
  if (reference.assessment_coverage_codes.includes(code)) notes.push("Supported by the assessment engine");
  const restricted = reference.restricted_pathways[code];
  if (restricted?.length) notes.push("Restricted pathway");
  if (reference.retained_incomplete.includes(code)) notes.push("Incomplete methodology");
  if (!reference.classifiable_local_pilot.includes(code)) notes.push("Not yet supported for classification");
  return notes;
}

export default function ActivityCatalogue() {
  const [catalogue, setCatalogue] = useState<CatalogueSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("");
  const [pathway, setPathway] = useState("");
  const [selected, setSelected] = useState("");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<CatalogueActivityReference | null>(null);
  const [detailError, setDetailError] = useState("");
  const [mss, setMss] = useState<RequirementNode[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCatalogue(), getMssRequirements().catch(() => null)])
      .then(([payload, safeguards]) => {
        if (cancelled) return;
        setCatalogue(payload);
        setMss(safeguards?.requirements || []);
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
  }, []);

  const sectorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const activity of catalogue?.activities || []) {
      counts.set(activity.sector, (counts.get(activity.sector) || 0) + 1);
    }
    return counts;
  }, [catalogue]);

  const pathways = useMemo(() => {
    const present = new Set((catalogue?.activities || []).map((item) => item.pathway));
    const ordered = PATHWAY_ORDER.filter((item) => present.has(item));
    for (const item of present) {
      if (!ordered.includes(item)) ordered.push(item);
    }
    return ordered;
  }, [catalogue]);

  const matches = useMemo(() => {
    if (!catalogue) return [];
    const needle = query.trim().toLowerCase();
    return catalogue.activities.filter((item) => {
      if (sector && item.sector !== sector) return false;
      if (pathway && item.pathway !== pathway) return false;
      return matchesQuery(item, needle);
    });
  }, [catalogue, query, sector, pathway]);

  const activity = matches.find((item) => item.id === selected) || matches[0] || null;
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const safePage = matches.length === 0 ? 0 : Math.min(page, pageCount - 1);
  const pageStart = matches.length === 0 ? 0 : safePage * PAGE_SIZE;
  const rows = matches.slice(pageStart, pageStart + PAGE_SIZE);
  const overview = useMemo(() => countOverview(catalogue), [catalogue]);

  useEffect(() => {
    if (!activity) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailError("");
    getCatalogueActivity(activity.code)
      .then((payload) => {
        if (!cancelled) setDetail(payload);
      })
      .catch((exc: unknown) => {
        if (!cancelled) {
          setDetail(null);
          setDetailError(messageFrom(exc));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activity?.code]);

  function chooseSector(name: string) {
    const next = (catalogue?.activities || []).filter((item) => {
      if (name && item.sector !== name) return false;
      if (pathway && item.pathway !== pathway) return false;
      return matchesQuery(item, query.trim().toLowerCase());
    });
    setSector(name);
    setPage(pageContaining(next, selected));
  }

  function choosePathway(value: string) {
    const next = (catalogue?.activities || []).filter((item) => {
      if (sector && item.sector !== sector) return false;
      if (value && item.pathway !== value) return false;
      return matchesQuery(item, query.trim().toLowerCase());
    });
    setPathway(value);
    setPage(pageContaining(next, selected));
  }

  return (
    <PgtLayout>
      {loading ? <p className="text-[13px] font-medium text-[#64748B]">Loading the activity catalogue…</p> : null}
      {error ? (
        <div className={`${cardClass} p-4`} role="alert">
          <h2 className="text-[15px] font-bold text-[#10221C]">The catalogue could not be loaded</h2>
          <p className="mt-1 text-[13px] text-[#64748B]">{error}</p>
        </div>
      ) : null}
      {catalogue && overview ? (
        <>
          <section className={`${cardClass} grid grid-cols-2 overflow-hidden lg:grid-cols-4`} aria-label="Catalogue overview">
            <Stat label="Listed activities" value={overview.listed} />
            <Stat label="Mitigation" value={overview.mitigation} />
            <Stat label="Adaptation" value={overview.adaptation} />
            <Stat label="Land-use and tourism" value={overview.landAndTourism} />
          </section>
          <details className="rounded-xl border border-[#E3EFE8] bg-[#F7FCFA] px-4 py-3">
            <summary className="cursor-pointer text-[14px] font-bold text-[#10221C]">Methodology information</summary>
            <div className="mt-2 space-y-1.5 text-[13px] leading-5 text-[#334155]">
              <p>Methodology version: {catalogue.reference?.methodology_version || catalogue.methodology_version}</p>
              {catalogue.reference ? <p>Evaluation package: {catalogue.reference.evaluation_package_version}</p> : null}
              <p>Official source: {catalogue.reference?.official_source_document || "Pakistan Green Taxonomy, 2025 Edition"}</p>
              <p>
                Listed count reconciliation: {overview.listed} listed activities, comprising {overview.mitigation} mitigation, {overview.adaptation} adaptation, {overview.landUse} land-use and {overview.tourism} tourism. Land-use and tourism together are {overview.landAndTourism}.
              </p>
              <p>A description or SDG mapping is shown only when the package records it. Listing an activity does not assign Green or Amber alignment.</p>
              <p>Official classification remains disabled. Assessment coverage stays limited to the deployed evaluation package. Local-pilot classification coverage and incomplete packages are listed from that package.</p>
            </div>
          </details>
          <div className="grid items-start gap-3 xl:grid-cols-[minmax(210px,0.85fr)_minmax(0,1.7fr)_minmax(280px,1.45fr)]">
            <nav aria-label="Catalogue filters" className="space-y-3">
              <div className={`${cardClass} p-2`}>
                <p className="px-2.5 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Sector</p>
                <SectorButton icon={Layers} label="All activities" count={catalogue.activities.length} active={sector === ""} onClick={() => chooseSector("")} />
                {orderedSectors(sectorCounts).map((name) => {
                  const known = SECTOR_NAV.find((item) => item.name === name);
                  const Icon = known?.icon || Layers;
                  return (
                    <SectorButton
                      key={name}
                      icon={Icon}
                      label={name}
                      count={sectorCounts.get(name) || 0}
                      active={sector === name}
                      onClick={() => chooseSector(name)}
                    />
                  );
                })}
              </div>
              <div className={`${cardClass} p-2`}>
                <p className="px-2.5 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Environmental objective</p>
                <SectorButton icon={Layers} label="All objectives" count={catalogue.activities.length} active={pathway === ""} onClick={() => choosePathway("")} />
                {pathways.map((item) => (
                  <SectorButton
                    key={item}
                    icon={Layers}
                    label={objectiveLabel(item)}
                    count={catalogue.activities.filter((activity) => activity.pathway === item).length}
                    active={pathway === item}
                    onClick={() => choosePathway(item)}
                  />
                ))}
              </div>
            </nav>
            <section className={`${cardClass} overflow-hidden`}>
              <div className="border-b border-[#EEF2F1] p-3">
                <label className="relative block">
                  <span className="sr-only">Search activities</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#94A3B8]" strokeWidth={1.75} aria-hidden />
                  <input
                    className={`${fieldClass} h-10 w-full pl-10 pr-3`}
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(0);
                    }}
                    placeholder="Search by activity code or name"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2 text-[13px] font-medium text-[#64748B]">
                <p>{matches.length === 0 ? "No activities" : `${matches.length} ${matches.length === 1 ? "activity" : "activities"}`}</p>
                <p>{matches.length === 0 ? "" : `${pageStart + 1}–${Math.min(pageStart + rows.length, matches.length)}`}</p>
              </div>
              {rows.length === 0 ? (
                <p className="px-4 py-6 text-[13px] leading-5 text-[#64748B]">No activities match this sector, environmental objective, or search.</p>
              ) : (
                <ul>
                  {rows.map((item) => {
                    const active = activity?.id === item.id;
                    return (
                      <li key={item.id} className="border-t border-[#F4F7F6]">
                        <button
                          type="button"
                          className={`flex w-full items-start gap-3 px-4 py-2.5 text-left ${active ? "bg-[#F7FCFA]" : "hover:bg-[#FAFBFA]"}`}
                          onClick={() => setSelected(item.id)}
                          aria-pressed={active}
                        >
                          <span className="w-12 shrink-0 pt-0.5 text-[13px] font-bold text-[#0F6E56]">{item.code}</span>
                          <span className="min-w-0">
                            <span className="block text-[14px] font-semibold leading-5 text-[#10221C]" title={item.title}>{item.title}</span>
                            <span className="mt-0.5 block text-[12px] text-[#64748B]">{item.sector} · {objectiveLabel(item.pathway)}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="flex h-11 items-center justify-between gap-3 border-t border-[#EEF2F1] px-4 text-[13px] font-medium text-[#64748B]">
                <p>{matches.length === 0 ? "Showing 0" : `Showing ${pageStart + 1}–${Math.min(pageStart + rows.length, matches.length)} of ${matches.length}`}</p>
                <div className="flex items-center gap-2">
                  <button className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E8EA] disabled:text-[#CBD5E1]" type="button" disabled={safePage === 0} onClick={() => setPage(safePage - 1)} aria-label="Previous page">
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-[#22634E] px-2 font-semibold text-white">{safePage + 1}</span>
                  <button className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E8EA] disabled:text-[#CBD5E1]" type="button" disabled={safePage + 1 >= pageCount} onClick={() => setPage(safePage + 1)} aria-label="Next page">
                    <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </section>
            <ActivityDetail
              key={activity?.id || "none"}
              activity={activity}
              detail={detail?.activity.code === activity?.code ? detail : null}
              detailError={detailError}
              practices={activity ? catalogue.practices.filter((item) => item.parent_activity_id === activity.id) : []}
              notes={activity ? coverageNotes(activity.code, catalogue.reference) : []}
              mss={mss}
            />
          </div>
        </>
      ) : null}
    </PgtLayout>
  );
}

function pageContaining(items: CatalogueActivity[], id: string): number {
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) return 0;
  return Math.floor(index / PAGE_SIZE);
}

function orderedSectors(counts: Map<string, number>): string[] {
  const names = [...counts.keys()];
  const known = SECTOR_NAV.map((item) => item.name).filter((name) => counts.has(name));
  const extra = names.filter((name) => !known.includes(name)).sort((a, b) => a.localeCompare(b));
  return [...known, ...extra];
}

function countOverview(catalogue: CatalogueSummary | null) {
  if (!catalogue) return null;
  let mitigation = 0;
  let adaptation = 0;
  let landUse = 0;
  let tourism = 0;
  for (const activity of catalogue.activities) {
    if (activity.pathway === "climate_change_mitigation") mitigation += 1;
    else if (activity.pathway === "climate_change_adaptation") adaptation += 1;
    else if (activity.pathway === "land_use_multiple_objectives") landUse += 1;
    else if (activity.pathway === "tourism") tourism += 1;
  }
  return { listed: catalogue.activities.length, mitigation, adaptation, landUse, tourism, landAndTourism: landUse + tourism };
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-[#EEF2F1] px-4 py-2.5 [&:nth-child(odd)]:border-r lg:border-r lg:last:border-r-0">
      <p className="text-[12px] font-semibold text-[#64748B]">{label}</p>
      <p className="mt-1 text-[22px] font-bold leading-none tabular-nums tracking-[-0.03em] text-[#10221C]">{value}</p>
    </div>
  );
}

function SectorButton({
  icon: Icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "true" : undefined}
      className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-1.5 text-left ${active ? "bg-[#F3FBF7]" : "hover:bg-[#F7F8F8]"}`}
      onClick={onClick}
    >
      <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
      <span className={`min-w-0 flex-1 text-[13px] leading-5 ${active ? "font-bold text-[#10221C]" : "font-semibold text-[#334155]"}`}>{label}</span>
      <span className="text-[13px] font-semibold tabular-nums text-[#64748B]">{count}</span>
    </button>
  );
}

function ActivityDetail({
  activity,
  detail,
  detailError,
  practices,
  notes,
  mss,
}: {
  activity: CatalogueActivity | null;
  detail: CatalogueActivityReference | null;
  detailError: string;
  practices: CataloguePractice[];
  notes: string[];
  mss: RequirementNode[];
}) {
  const [tab, setTab] = useState<DetailTab>("overview");
  if (!activity) {
    return <aside className={`${cardClass} p-4 xl:sticky xl:top-4`}><p className="text-[13px] text-[#64748B]">Select an activity.</p></aside>;
  }
  const tabs: { id: DetailTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "criteria", label: "Technical Screening Criteria" },
    { id: "safeguards", label: "Environmental Safeguards" },
    { id: "references", label: "Source References" },
  ];
  return (
    <aside className={`${cardClass} xl:sticky xl:top-4`}>
      <div className="border-b border-[#EEF2F1] px-4 pb-3 pt-4">
        <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F6E56]">{activity.code}</p>
        <h2 className="mt-1 text-[16px] font-bold leading-snug tracking-[-0.02em] text-[#10221C]">{activity.title}</h2>
        <p className="mt-1.5 text-[13px] font-medium text-[#64748B]">{activity.sector} · {objectiveLabel(activity.pathway)}</p>
        <ul className="mt-2 space-y-0.5">
          {notes.map((note) => <li key={note} className="text-[12px] font-medium text-[#475569]">{note}</li>)}
        </ul>
        {detail?.coverage.restricted_pathways.length ? (
          <p className="mt-2 text-[12px] leading-5 text-[#8A6A2F]">
            {detail.coverage.restricted_pathways.map((item) => RESTRICTED_LABELS[item] || item.replace(/_/g, " ")).join(". ")}.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-x-1 border-b border-[#EEF2F1] px-2" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`border-b-2 px-2 py-2 text-[12px] ${tab === item.id ? "border-[#1D9E75] font-bold text-[#10221C]" : "border-transparent font-semibold text-[#64748B]"}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="space-y-3 px-4 py-3" role="tabpanel">
        {tab === "overview" ? <Overview activity={activity} practices={practices} /> : null}
        {tab === "criteria" ? <Criteria detail={detail} error={detailError} /> : null}
        {tab === "safeguards" ? <Safeguards detail={detail} error={detailError} mss={mss} /> : null}
        {tab === "references" ? <References activity={activity} practices={practices} detail={detail} /> : null}
      </div>
    </aside>
  );
}

function Overview({ activity, practices }: { activity: CatalogueActivity; practices: CataloguePractice[] }) {
  return (
    <>
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Activity description</h3>
        <p className="mt-1 text-[13px] font-medium leading-5 text-[#334155]">
          {activity.description || "No official description is recorded for this activity."}
        </p>
        {activity.description_status === "not_specified" ? <Unresolved note="The package marks this description as not specified." /> : null}
      </section>
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Environmental objective</h3>
        <p className="mt-1 text-[13px] font-semibold text-[#10221C]">{objectiveLabel(activity.pathway)}</p>
      </section>
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">SDG mapping</h3>
        {activity.sdg_goals && activity.sdg_goals.length ? (
          <p className="mt-1 text-[13px] font-medium text-[#334155]">{activity.sdg_goals.map((goal) => `SDG ${goal}`).join(", ")}</p>
        ) : (
          <p className="mt-1 text-[13px] leading-5 text-[#334155]">
            {activity.sdg_status === "pathway_marked_sdg_numbers_not_printed"
              ? "This pathway is marked for an SDG mapping, and the compass does not print the goal numbers."
              : "No SDG mapping is recorded for this activity."}
          </p>
        )}
      </section>
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Land-use practices</h3>
        {practices.length === 0 ? <p className="mt-1 text-[13px] leading-5 text-[#64748B]">This card has no land-use practice in the package.</p> : (
          <ul className="mt-2 space-y-2">
            {practices.map((item) => (
              <li key={item.id} className="text-[13px] leading-5 text-[#334155]">
                <span className="font-bold text-[#10221C]">{PRACTICE_CLASS[item.classification] || item.classification}</span>
                <span className="text-[#64748B]"> · {PRACTICE_LOGIC[item.condition_logic] || item.condition_logic}</span>
                <span className="mt-0.5 block">{item.text}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Criteria({ detail, error }: { detail: CatalogueActivityReference | null; error: string }) {
  if (error) return <p className="text-[13px] leading-5 text-[#64748B]">{error}</p>;
  if (!detail) return <p className="text-[13px] text-[#64748B]">Loading recorded criteria…</p>;
  const groups = [
    { title: "Green criteria", rows: detail.technical_screening.green },
    { title: "Amber criteria", rows: detail.technical_screening.amber },
    { title: "Exclusions", rows: detail.technical_screening.exclusion },
    { title: "Other recorded criteria", rows: detail.technical_screening.other },
  ];
  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-5 text-[#64748B]">These are printed screening criteria. They are not an assessment outcome.</p>
      {groups.map((group) => (
        <section key={group.title}>
          <h3 className="text-[12px] font-bold text-[#10221C]">{group.title}</h3>
          {group.rows.length === 0 ? <p className="mt-1 text-[13px] text-[#64748B]">None recorded for this activity.</p> : <RequirementList rows={group.rows} />}
        </section>
      ))}
    </div>
  );
}

function Safeguards({ detail, error, mss }: { detail: CatalogueActivityReference | null; error: string; mss: RequirementNode[] }) {
  if (error) return <p className="text-[13px] leading-5 text-[#64748B]">{error}</p>;
  if (!detail) return <p className="text-[13px] text-[#64748B]">Loading recorded safeguards…</p>;
  return (
    <div className="space-y-3">
      <section>
        <h3 className="text-[12px] font-bold text-[#10221C]">Activity-specific DNSH requirements</h3>
        {detail.environmental_safeguards.activity_specific_dnsh.length === 0 ? (
          <p className="mt-1 text-[13px] text-[#64748B]">No activity-specific DNSH requirement is recorded for this activity.</p>
        ) : <RequirementList rows={detail.environmental_safeguards.activity_specific_dnsh} />}
      </section>
      <section>
        <h3 className="text-[12px] font-bold text-[#10221C]">Generic DNSH requirements</h3>
        {detail.environmental_safeguards.generic_dnsh.length === 0 ? (
          <p className="mt-1 text-[13px] text-[#64748B]">No generic DNSH requirement is recorded.</p>
        ) : <RequirementList rows={detail.environmental_safeguards.generic_dnsh} />}
      </section>
      <section>
        <h3 className="text-[12px] font-bold text-[#10221C]">Minimum social safeguards</h3>
        <p className="mt-1 text-[12px] leading-5 text-[#64748B]">These 20 safeguards apply at counterparty level. They are shown here for reference and are not an activity alignment result.</p>
        {mss.length === 0 ? <p className="mt-1 text-[13px] text-[#64748B]">Minimum social safeguard text is not available from the current response.</p> : <RequirementList rows={mss} />}
      </section>
    </div>
  );
}

function RequirementList({ rows }: { rows: RequirementNode[] }) {
  return (
    <ul className="mt-1.5 space-y-2">
      {rows.map((row) => (
        <li key={row.id} className="text-[13px] leading-5 text-[#334155]">
          <p>{row.text || "No official text is recorded for this requirement."}</p>
          {row.pages.length ? <p className="text-[12px] text-[#64748B]">Pages {row.pages.join(", ")}</p> : null}
          {row.blocked ? <p className="text-[12px] text-[#8A6A2F]">Methodology discrepancy remains open for this requirement.</p> : null}
          {row.children.length ? <RequirementList rows={row.children} /> : null}
        </li>
      ))}
    </ul>
  );
}

function References({ activity, practices, detail }: { activity: CatalogueActivity; practices: CataloguePractice[]; detail: CatalogueActivityReference | null }) {
  const practicePages = practices.flatMap((item) => item.pages);
  const requirementPages = detail
    ? uniquePages([
      ...flatten(detail.technical_screening.green),
      ...flatten(detail.technical_screening.amber),
      ...flatten(detail.technical_screening.exclusion),
      ...flatten(detail.technical_screening.other),
      ...flatten(detail.environmental_safeguards.activity_specific_dnsh),
    ].flatMap((row) => row.pages))
    : [];
  return (
    <>
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Official document pages</h3>
        <p className="mt-1 text-[13px] font-medium text-[#334155]">{activity.pages.length ? activity.pages.join(", ") : "No page reference is stored on this card."}</p>
      </section>
      {requirementPages.length ? (
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Criteria and safeguard pages</h3>
          <p className="mt-1 text-[13px] font-medium text-[#334155]">{requirementPages.join(", ")}</p>
        </section>
      ) : null}
      {activity.sdg_status === "specified_in_compass" ? (
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">SDG source</h3>
          <p className="mt-1 text-[13px] leading-5 text-[#334155]">Recorded in the Taxonomy Compass.</p>
        </section>
      ) : null}
      {practicePages.length ? (
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Land-use practice pages</h3>
          <p className="mt-1 text-[13px] font-medium text-[#334155]">{uniquePages(practicePages).join(", ")}</p>
        </section>
      ) : null}
      {activity.description_status === "not_specified" ? <Unresolved note="Description is marked not specified." /> : null}
      {activity.sdg_status === "pathway_marked_sdg_numbers_not_printed" ? <Unresolved note="SDG goal numbers are not printed for this pathway." /> : null}
    </>
  );
}

function flatten(rows: RequirementNode[]): RequirementNode[] {
  return rows.flatMap((row) => [row, ...flatten(row.children)]);
}

function uniquePages(pages: number[]): number[] {
  const values: number[] = [];
  for (const page of pages) {
    if (!values.includes(page)) values.push(page);
  }
  return values;
}

function Unresolved({ note }: { note: string }) {
  return <p className="rounded-lg border border-[#F3E6C4] bg-[#FFF8F0] px-3 py-2 text-[12px] font-medium leading-5 text-[#8A6A2F]">{note}</p>;
}
