import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Building2,
  Bus,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Factory,
  Fish,
  Info,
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
import { getCatalogue } from "./api";
import { PgtLayout } from "./PgtLayout";
import { objectiveLabel } from "./rules";
import type { CatalogueActivity, CataloguePractice, CatalogueSummary } from "./types";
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

export default function ActivityCatalogue() {
  const [catalogue, setCatalogue] = useState<CatalogueSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("");
  const [pathway, setPathway] = useState("");
  const [selected, setSelected] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getCatalogue()
      .then((payload) => {
        if (!cancelled) setCatalogue(payload);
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

  useEffect(() => {
    if (catalogue && window.location.hash === "#methodology") {
      document.getElementById("methodology")?.scrollIntoView({ block: "start" });
    }
  }, [catalogue]);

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
    <PgtLayout catalogue>
      {loading ? <p className="text-[14px] font-medium text-[#64748B]">Loading the activity catalogue…</p> : null}
      {error ? (
        <div className={`${cardClass} p-4`} role="alert">
          <h2 className="text-[16px] font-bold text-[#10221C]">The catalogue could not be loaded</h2>
          <p className="mt-1 text-[14px] text-[#64748B]">{error}</p>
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
          <section id="methodology" className="rounded-xl border border-[#E3EFE8] bg-[#F7FCFA] px-4 py-3">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#10221C]">
              <Info className="h-5 w-5 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
              Methodology
            </h2>
            <p className="mt-1 text-[14px] leading-6 text-[#334155]">
              {catalogue.methodology_version}. Classification is disabled. A description or SDG mapping is shown only when the package records it. Alignment is not calculated.
            </p>
          </section>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(220px,0.9fr)_minmax(0,2fr)_minmax(280px,1.55fr)]">
            <nav aria-label="Sectors" className="space-y-3">
              <div className={`${cardClass} p-2`}>
                <SectorButton
                  icon={Layers}
                  label="All activities"
                  count={catalogue.activities.length}
                  active={sector === ""}
                  onClick={() => chooseSector("")}
                />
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
              <section className={`${cardClass} p-4`}>
                <h2 className="text-[14px] font-bold leading-5 text-[#10221C]">Can&apos;t find your activity? Explore the transversal adaptation pathway.</h2>
                <p className="mt-2 text-[13px] leading-5 text-[#64748B]">
                  An activity outside these {catalogue.activities.length} listed cards can use that route on an assessment. Passing it does not create a listed card. A listed code stays on the listed-card route. The questions load after the route is selected.
                </p>
              </section>
            </nav>
            <section className={`${cardClass} overflow-hidden`}>
              <div className="flex flex-col gap-3 border-b border-[#EEF2F1] p-3 sm:flex-row sm:items-center">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Search activities</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#94A3B8]" strokeWidth={1.75} aria-hidden />
                  <input
                    className={`${fieldClass} h-11 w-full pl-10 pr-3`}
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(0);
                    }}
                    placeholder="Search activities"
                  />
                </label>
                <label className="sm:w-52">
                  <span className="sr-only">Pathway</span>
                  <select className={`${fieldClass} h-11 w-full px-3`} value={pathway} onChange={(event) => choosePathway(event.target.value)}>
                    <option value="">All pathways</option>
                    {pathways.map((item) => <option key={item} value={item}>{objectiveLabel(item)}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px] font-medium text-[#64748B]">
                <p>{matches.length === 0 ? "No activities" : `${matches.length} ${matches.length === 1 ? "activity" : "activities"}`}</p>
                <p>{matches.length === 0 ? "" : `${pageStart + 1}–${Math.min(pageStart + rows.length, matches.length)}`}</p>
              </div>
              {rows.length === 0 ? (
                <p className="px-4 py-8 text-[14px] leading-6 text-[#64748B]">No activities match this sector, pathway, or search.</p>
              ) : (
                <ul>
                  {rows.map((item) => {
                    const active = activity?.id === item.id;
                    return (
                      <li key={item.id} className="border-t border-[#F4F7F6]">
                        <button
                          type="button"
                          className={`flex w-full items-start gap-3 px-4 py-3 text-left ${active ? "bg-[#F7FCFA]" : "hover:bg-[#FAFBFA]"}`}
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
              <div className="flex h-12 items-center justify-between gap-3 border-t border-[#EEF2F1] px-4 text-[13px] font-medium text-[#64748B]">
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
              practices={activity ? catalogue.practices.filter((item) => item.parent_activity_id === activity.id) : []}
              tourism={catalogue.activities.filter((item) => item.sector === "Tourism")}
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
  let landAndTourism = 0;
  for (const activity of catalogue.activities) {
    if (activity.pathway === "climate_change_mitigation") mitigation += 1;
    else if (activity.pathway === "climate_change_adaptation") adaptation += 1;
    else if (activity.pathway === "land_use_multiple_objectives" || activity.pathway === "tourism") landAndTourism += 1;
  }
  return { listed: catalogue.activities.length, mitigation, adaptation, landAndTourism };
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-[#EEF2F1] px-4 py-3 [&:nth-child(odd)]:border-r lg:border-r lg:last:border-r-0">
      <p className="text-[13px] font-semibold text-[#64748B]">{label}</p>
      <p className="mt-1 text-[24px] font-bold leading-none tabular-nums tracking-[-0.03em] text-[#10221C]">{value}</p>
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
      className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left ${active ? "bg-[#F3FBF7]" : "hover:bg-[#F7F8F8]"}`}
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
  practices,
  tourism,
}: {
  activity: CatalogueActivity | null;
  practices: CataloguePractice[];
  tourism: CatalogueActivity[];
}) {
  const [tab, setTab] = useState<DetailTab>("overview");
  if (!activity) {
    return <aside className={`${cardClass} p-5 xl:sticky xl:top-4`}><p className="text-[14px] text-[#64748B]">Select an activity.</p></aside>;
  }
  const tabs: { id: DetailTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "criteria", label: "Technical criteria" },
    { id: "safeguards", label: "Environmental safeguards" },
    { id: "references", label: "References" },
  ];
  return (
    <aside className={`${cardClass} xl:sticky xl:top-4`}>
      <div className="border-b border-[#EEF2F1] px-5 pb-4 pt-5">
        <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#0F6E56]">{activity.code}</p>
        <h2 className="mt-1 text-[18px] font-bold leading-snug tracking-[-0.02em] text-[#10221C]">{activity.title}</h2>
        <p className="mt-2 text-[13px] font-medium text-[#64748B]">{activity.sector} · {objectiveLabel(activity.pathway)}</p>
      </div>
      <div className="flex flex-wrap gap-x-1 border-b border-[#EEF2F1] px-3" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`border-b-2 px-2 py-2.5 text-[13px] ${tab === item.id ? "border-[#1D9E75] font-bold text-[#10221C]" : "border-transparent font-semibold text-[#64748B]"}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="space-y-4 px-5 py-4" role="tabpanel">
        {tab === "overview" ? <Overview activity={activity} practices={practices} tourism={tourism} /> : null}
        {tab === "criteria" ? (
          <MissingContract
            title="Substantial contribution is not in this response"
            body="The catalogue lists the activity card. It does not include the substantial-contribution questions, their logic, or their discrepancy flags. Those questions open on an assessment after this activity is selected. A saved answer is evidence. It is not a colour class."
          />
        ) : null}
        {tab === "safeguards" ? (
          <MissingContract
            title="Safeguard questions are not in this response"
            body="Generic and activity-specific do-no-significant-harm questions are not part of the catalogue response. The 20 entity safeguards are a separate assessment file. This panel does not assign Green, Amber, or Red."
          />
        ) : null}
        {tab === "references" ? <References activity={activity} practices={practices} /> : null}
      </div>
    </aside>
  );
}

function Overview({
  activity,
  practices,
  tourism,
}: {
  activity: CatalogueActivity;
  practices: CataloguePractice[];
  tourism: CatalogueActivity[];
}) {
  return (
    <>
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Description</h3>
        <p className="mt-1.5 text-[14px] font-medium leading-6 text-[#334155]">
          {activity.description || "No official description is recorded for this activity."}
        </p>
        {activity.description_status === "not_specified" ? <Unresolved note="The package marks this description as not specified." /> : null}
      </section>
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Assessment pathway</h3>
        <p className="mt-1.5 text-[14px] font-semibold text-[#10221C]">{objectiveLabel(activity.pathway)}</p>
        <p className="mt-1 text-[13px] leading-5 text-[#64748B]">The catalogue records this one pathway. It does not list other environmental objectives on the card.</p>
      </section>
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">ISIC and PSIC</h3>
        <p className="mt-1.5 text-[14px] leading-6 text-[#334155]">ISIC and PSIC classifications, including exclusions, are not included in the catalogue response.</p>
      </section>
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">SDG mappings</h3>
        {activity.sdg_goals && activity.sdg_goals.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {activity.sdg_goals.map((goal) => (
              <span key={goal} className="rounded-md bg-[#E7F6EF] px-2 py-0.5 text-[13px] font-bold text-[#0F6E56]">SDG {goal}</span>
            ))}
          </div>
        ) : (
          <p className="mt-1.5 text-[14px] leading-6 text-[#334155]">
            {activity.sdg_status === "pathway_marked_sdg_numbers_not_printed"
              ? "This pathway is marked for an SDG mapping, and the compass does not print the goal numbers."
              : "No SDG mapping is recorded for this activity."}
          </p>
        )}
      </section>
      {activity.sector === "Tourism" ? (
        <section>
          <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Tourism activities</h3>
          <ul className="mt-2 space-y-1.5">
            {tourism.map((item) => (
              <li key={item.id} className="text-[14px] leading-5 text-[#334155]">
                <span className="font-bold text-[#0F6E56]">{item.code}</span> {item.title}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Land-use practices</h3>
        {practices.length === 0 ? <p className="mt-1.5 text-[14px] leading-6 text-[#64748B]">This card has no land-use practice in the package.</p> : (
          <>
            <p className="mt-1.5 text-[13px] leading-5 text-[#64748B]">These are printed practice classes. They are not a Green, Amber, or Red assessment.</p>
            <ul className="mt-2 space-y-2">
              {practices.map((item) => (
                <li key={item.id} className="text-[14px] leading-5 text-[#334155]">
                  <span className="font-bold text-[#10221C]">{PRACTICE_CLASS[item.classification] || item.classification}</span>
                  <span className="text-[#64748B]"> · {PRACTICE_LOGIC[item.condition_logic] || item.condition_logic}</span>
                  <span className="mt-0.5 block">{item.text}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}

function References({ activity, practices }: { activity: CatalogueActivity; practices: CataloguePractice[] }) {
  const practicePages = practices.flatMap((item) => item.pages);
  return (
    <>
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Activity pages</h3>
        <p className="mt-1.5 text-[14px] font-medium text-[#334155]">{activity.pages.length ? activity.pages.join(", ") : "No page reference is stored on this card."}</p>
      </section>
      {activity.sdg_status === "specified_in_compass" ? (
        <section>
          <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
            <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            SDG source
          </h3>
          <p className="mt-1.5 text-[14px] leading-6 text-[#334155]">Recorded in the Taxonomy Compass.</p>
        </section>
      ) : null}
      {practicePages.length ? (
        <section>
          <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Land-use practice pages</h3>
          <p className="mt-1.5 text-[14px] font-medium text-[#334155]">{uniquePages(practicePages).join(", ")}</p>
        </section>
      ) : null}
      {activity.description_status === "not_specified" ? <Unresolved note="Description is marked not specified." /> : null}
      {activity.sdg_status === "pathway_marked_sdg_numbers_not_printed" ? <Unresolved note="SDG goal numbers are not printed for this pathway." /> : null}
    </>
  );
}

function uniquePages(pages: number[]): number[] {
  const values: number[] = [];
  for (const page of pages) {
    if (!values.includes(page)) values.push(page);
  }
  return values;
}

function Unresolved({ note }: { note: string }) {
  return <p className="rounded-lg border border-[#F3E6C4] bg-[#FFF8F0] px-3 py-2 text-[13px] font-medium leading-5 text-[#8A6A2F]">{note}</p>;
}

function MissingContract({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h3 className="text-[15px] font-bold text-[#10221C]">{title}</h3>
      <p className="mt-2 text-[14px] leading-6 text-[#334155]">{body}</p>
    </div>
  );
}
