import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, Search, Table2 } from "lucide-react";
import { FieldHint } from "@/features/financing-register/FieldHint";
import { RegisterDrawer } from "@/features/financing-register/RegisterDrawer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { getCatalogue, getCatalogueActivity, getMssRequirements } from "./api";
import {
  CATALOGUE_FIELD_HELP,
  METHODOLOGY_GROUPS,
  applicableObjectives,
  assessmentAvailability,
  assessmentStartPath,
  catalogueOverview,
  classificationSupport,
  filterCatalogueActivities,
  methodologyGroupLabel,
} from "./catalogueLibrary";
import { PgtLayout } from "./PgtLayout";
import { objectiveLabel } from "./rules";
import type {
  CatalogueActivity,
  CatalogueActivityReference,
  CataloguePractice,
  CatalogueSummary,
  RequirementNode,
} from "./types";
import { buttonClass, cardClass, controlClass, fieldClass, quietButtonClass } from "./ui";

const PAGE_SIZE = 12;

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

type ViewMode = "cards" | "table";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The catalogue could not be loaded.";
}

export default function ActivityCatalogue() {
  const [catalogue, setCatalogue] = useState<CatalogueSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("");
  const [methodologyGroup, setMethodologyGroup] = useState("");
  const [objective, setObjective] = useState("");
  const [view, setView] = useState<ViewMode>("cards");
  const [selected, setSelected] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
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

  const sectors = useMemo(() => {
    const names = [...new Set((catalogue?.activities || []).map((item) => item.sector))];
    return names.sort((a, b) => a.localeCompare(b));
  }, [catalogue]);

  const objectives = useMemo(() => {
    const values = new Set<string>();
    for (const activity of catalogue?.activities || []) {
      for (const item of applicableObjectives(activity)) values.add(item);
    }
    return [...values];
  }, [catalogue]);

  const matches = useMemo(() => {
    if (!catalogue) return [];
    return filterCatalogueActivities(catalogue.activities, { query, sector, methodologyGroup, objective });
  }, [catalogue, query, sector, methodologyGroup, objective]);

  const activity = matches.find((item) => item.id === selected) || null;
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const safePage = matches.length === 0 ? 0 : Math.min(page, pageCount - 1);
  const pageStart = matches.length === 0 ? 0 : safePage * PAGE_SIZE;
  const rows = matches.slice(pageStart, pageStart + PAGE_SIZE);
  const overview = useMemo(() => catalogueOverview(catalogue), [catalogue]);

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

  function openActivity(item: CatalogueActivity) {
    setSelected(item.id);
    setDrawerOpen(true);
  }

  const support = activity ? classificationSupport(activity.code, catalogue?.reference) : "catalogue_only";
  const assessmentReady = activity ? assessmentAvailability(activity.code, catalogue?.reference) === "available" : false;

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
            <Stat label="Climate Change Mitigation" value={overview.mitigation} />
            <Stat label="Climate Change Adaptation" value={overview.adaptation} />
            <Stat label="Land Use and Tourism" value={overview.landAndTourism} />
            <Stat label="Classification supported" value={overview.classificationSupported} />
            <Stat label="Catalogue only" value={overview.catalogueOnly} />
            <Stat label="Assessment available" value={overview.assessmentAvailable} />
            <Stat label="Land Use" value={overview.landUse} />
          </section>
          <details className="rounded-xl border border-[#E3EFE8] bg-[#F7FCFA] px-4 py-3">
            <summary className="cursor-pointer text-[14px] font-bold text-[#10221C]">Methodology information</summary>
            <div className="mt-2 space-y-1.5 text-[13px] leading-5 text-[#334155]">
              <p>Methodology version: {catalogue.reference?.methodology_version || catalogue.methodology_version}</p>
              {catalogue.reference ? <p>Evaluation package: {catalogue.reference.evaluation_package_version}</p> : null}
              <p>Official source: {catalogue.reference?.official_source_document || "Pakistan Green Taxonomy, 2025 Edition"}</p>
              <p>
                Listed count reconciliation: {overview.listed} listed activities, comprising {overview.mitigation} mitigation, {overview.adaptation} adaptation, {overview.landUse} land-use and {overview.tourism} tourism.
              </p>
              <p>Listing an activity does not assign Green or Amber alignment. Automated classification is available only for activities marked Classification supported.</p>
            </div>
          </details>
          <section className={`${cardClass} space-y-4 p-4`}>
            <label className="relative block">
              <span className="sr-only">Search activities by name, code or sector</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#94A3B8]" strokeWidth={1.75} aria-hidden />
              <input
                className={`${fieldClass} h-12 w-full pl-10 pr-3 text-[15px]`}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(0);
                }}
                placeholder="Search by activity name, activity code or sector"
              />
            </label>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Methodology group">
              <FilterChip label="All groups" active={methodologyGroup === ""} onClick={() => { setMethodologyGroup(""); setPage(0); }} />
              {METHODOLOGY_GROUPS.map((item) => (
                <FilterChip
                  key={item.id}
                  label={item.label}
                  active={methodologyGroup === item.id}
                  onClick={() => { setMethodologyGroup(item.id); setPage(0); }}
                />
              ))}
              <span className="inline-flex items-center">
                <FieldHint label="Methodology group" text={CATALOGUE_FIELD_HELP.methodologyGroup} />
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Sector</span>
                <select className={controlClass} value={sector} onChange={(event) => { setSector(event.target.value); setPage(0); }}>
                  <option value="">All sectors</option>
                  {sectors.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                  Environmental objective
                  <FieldHint label="Environmental objective" text={CATALOGUE_FIELD_HELP.environmentalObjective} />
                </span>
                <select className={controlClass} value={objective} onChange={(event) => { setObjective(event.target.value); setPage(0); }}>
                  <option value="">All objectives</option>
                  {objectives.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <div className="flex items-end gap-2">
                <button type="button" className={view === "cards" ? buttonClass : quietButtonClass} onClick={() => setView("cards")} aria-pressed={view === "cards"}>
                  <LayoutGrid className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                  Cards
                </button>
                <button type="button" className={view === "table" ? buttonClass : quietButtonClass} onClick={() => setView("table")} aria-pressed={view === "table"}>
                  <Table2 className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                  Table
                </button>
              </div>
            </div>
          </section>
          <section className={`${cardClass} overflow-hidden`}>
            <div className="flex items-center justify-between gap-3 px-4 py-2 text-[13px] font-medium text-[#64748B]">
              <p>{matches.length === 0 ? "No activities" : `${matches.length} ${matches.length === 1 ? "activity" : "activities"}`}</p>
              <p>{matches.length === 0 ? "" : `${pageStart + 1}–${Math.min(pageStart + rows.length, matches.length)}`}</p>
            </div>
            {rows.length === 0 ? (
              <p className="px-4 py-6 text-[13px] leading-5 text-[#64748B]">No activities match this search or filter.</p>
            ) : view === "cards" ? (
              <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
                {rows.map((item) => (
                  <ActivityCard
                    key={item.id}
                    activity={item}
                    reference={catalogue.reference}
                    onOpen={() => openActivity(item)}
                  />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-[13px]">
                  <thead className="bg-[#F7FCFA] text-[11px] uppercase tracking-[0.08em] text-[#64748B]">
                    <tr>
                      <th className="px-4 py-2 font-bold">
                        <span className="inline-flex items-center gap-1">Activity code <FieldHint label="Activity code" text={CATALOGUE_FIELD_HELP.activityCode} /></span>
                      </th>
                      <th className="px-4 py-2 font-bold">Activity title</th>
                      <th className="px-4 py-2 font-bold">Sector</th>
                      <th className="px-4 py-2 font-bold">Methodology group</th>
                      <th className="px-4 py-2 font-bold">Environmental objectives</th>
                      <th className="px-4 py-2 font-bold">Assessment availability</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => {
                      const classified = classificationSupport(item.code, catalogue.reference);
                      const available = assessmentAvailability(item.code, catalogue.reference);
                      return (
                        <tr key={item.id} className="border-t border-[#F4F7F6]">
                          <td className="px-4 py-2.5">
                            <button type="button" className="font-bold text-[#0F6E56]" onClick={() => openActivity(item)}>{item.code}</button>
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-[#10221C]">
                            <button type="button" className="text-left" onClick={() => openActivity(item)}>{item.title}</button>
                          </td>
                          <td className="px-4 py-2.5 text-[#334155]">{item.sector}</td>
                          <td className="px-4 py-2.5 text-[#334155]">{methodologyGroupLabel(item.pathway)}</td>
                          <td className="px-4 py-2.5 text-[#334155]">{applicableObjectives(item).join(", ")}</td>
                          <td className="px-4 py-2.5">
                            <StatusPills assessment={available} classification={classified} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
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
          <RegisterDrawer
            open={drawerOpen && !!activity}
            title={activity ? `${activity.code} · ${activity.title}` : "Activity"}
            description={activity ? `${activity.sector} · ${methodologyGroupLabel(activity.pathway)}` : undefined}
            onOpenChange={setDrawerOpen}
            footer={
              assessmentReady && activity ? (
                <Link className={buttonClass} to={assessmentStartPath(activity.code)}>Start Assessment</Link>
              ) : (
                <p className="text-[13px] text-[#64748B]">Assessment is available after the activity is supported by the assessment workflow. Facility selection and validation remain required.</p>
              )
            }
          >
            {activity ? (
              <ActivityDetail
                activity={activity}
                detail={detail?.activity.code === activity.code ? detail : null}
                detailError={detailError}
                practices={catalogue.practices.filter((item) => item.parent_activity_id === activity.id)}
                classification={support}
                assessment={assessmentReady ? "available" : "unavailable"}
                officialSource={catalogue.reference?.official_source_document || "Pakistan Green Taxonomy, 2025 Edition"}
                mss={mss}
              />
            ) : null}
          </RegisterDrawer>
        </>
      ) : null}
    </PgtLayout>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-[#EEF2F1] px-4 py-2.5 [&:nth-child(odd)]:border-r lg:border-r lg:[&:nth-child(4n)]:border-r-0">
      <p className="text-[12px] font-semibold text-[#64748B]">{label}</p>
      <p className="mt-1 text-[22px] font-bold leading-none tabular-nums tracking-[-0.03em] text-[#10221C]">{value}</p>
    </div>
  );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold ${active ? "border-[#1D9E75] bg-[#F3FBF7] text-[#10221C]" : "border-[#E4E8EA] bg-white text-[#334155]"}`}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function StatusPills({
  assessment,
  classification,
}: {
  assessment: "available" | "unavailable";
  classification: "supported" | "catalogue_only";
}) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <span className="rounded-full bg-[#F7FCFA] px-2 py-0.5 text-[11px] font-semibold text-[#22634E]">
        {assessment === "available" ? "Assessment available" : "Assessment reference only"}
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-[#334155]">
        {classification === "supported" ? "Classification supported" : "Catalogue only"}
        <FieldHint
          label={classification === "supported" ? "Classification supported" : "Catalogue only"}
          text={classification === "supported" ? CATALOGUE_FIELD_HELP.classificationSupported : CATALOGUE_FIELD_HELP.catalogueOnly}
        />
      </span>
    </span>
  );
}

function ActivityCard({
  activity,
  reference,
  onOpen,
}: {
  activity: CatalogueActivity;
  reference: CatalogueSummary["reference"];
  onOpen: () => void;
}) {
  const classified = classificationSupport(activity.code, reference);
  const available = assessmentAvailability(activity.code, reference);
  return (
    <article className="rounded-xl border border-[#E6EBE8] bg-white p-4 text-left hover:border-[#BFE3D3] hover:bg-[#F7FCFA]">
      <button type="button" className="w-full text-left" onClick={onOpen}>
        <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F6E56]">{activity.code}</p>
        <h2 className="mt-1 text-[15px] font-bold leading-snug text-[#10221C]">{activity.title}</h2>
        <p className="mt-2 text-[13px] text-[#64748B]">{activity.sector}</p>
        <p className="mt-1 text-[13px] font-medium text-[#334155]">{methodologyGroupLabel(activity.pathway)}</p>
        <p className="mt-1 text-[13px] text-[#334155]">{applicableObjectives(activity).join(", ")}</p>
      </button>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <FieldHint label="Activity code" text={CATALOGUE_FIELD_HELP.activityCode} />
        <FieldHint label="Methodology group" text={CATALOGUE_FIELD_HELP.methodologyGroup} />
        <FieldHint label="Environmental objective" text={CATALOGUE_FIELD_HELP.environmentalObjective} />
      </div>
      <div className="mt-3">
        <StatusPills assessment={available} classification={classified} />
      </div>
    </article>
  );
}

function ActivityDetail({
  activity,
  detail,
  detailError,
  practices,
  classification,
  assessment,
  officialSource,
  mss,
}: {
  activity: CatalogueActivity;
  detail: CatalogueActivityReference | null;
  detailError: string;
  practices: CataloguePractice[];
  classification: "supported" | "catalogue_only";
  assessment: "available" | "unavailable";
  officialSource: string;
  mss: RequirementNode[];
}) {
  return (
    <div className="space-y-4">
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Activity description</h3>
        <p className="mt-1 text-[13px] font-medium leading-5 text-[#334155]">
          {activity.description || "No official description is recorded for this activity."}
        </p>
      </section>
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Applicable classification pathways</h3>
        <p className="mt-1 text-[13px] font-semibold text-[#10221C]">{objectiveLabel(activity.pathway)}</p>
        {detail?.coverage.restricted_pathways.length ? (
          <p className="mt-1 text-[12px] leading-5 text-[#8A6A2F]">
            {detail.coverage.restricted_pathways.map((item) => RESTRICTED_LABELS[item] || item.replace(/_/g, " ")).join(". ")}.
          </p>
        ) : null}
      </section>
      <section>
        <h3 className="flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
          Current classification support status
        </h3>
        <div className="mt-2">
          <StatusPills assessment={assessment} classification={classification} />
        </div>
        <p className="mt-2 text-[13px] leading-5 text-[#334155]">
          {classification === "supported" ? CATALOGUE_FIELD_HELP.classificationSupported : CATALOGUE_FIELD_HELP.catalogueOnly}
        </p>
      </section>
      <Criteria detail={detail} error={detailError} />
      <Safeguards detail={detail} error={detailError} mss={mss} />
      <References activity={activity} practices={practices} detail={detail} officialSource={officialSource} />
      {practices.length ? (
        <CollapsibleSection title="Land-use practices">
          <ul className="space-y-2">
            {practices.map((item) => (
              <li key={item.id} className="text-[13px] leading-5 text-[#334155]">
                <span className="font-bold text-[#10221C]">{PRACTICE_CLASS[item.classification] || item.classification}</span>
                <span className="text-[#64748B]"> · {PRACTICE_LOGIC[item.condition_logic] || item.condition_logic}</span>
                <span className="mt-0.5 block">{item.text}</span>
              </li>
            ))}
          </ul>
        </CollapsibleSection>
      ) : null}
    </div>
  );
}

function CollapsibleSection({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border border-[#E6EBE8]">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] font-bold text-[#10221C]">
        <span>{title}</span>
        <ChevronDown className={`h-4 w-4 text-[#64748B] transition ${open ? "rotate-180" : ""}`} strokeWidth={1.75} aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-[#EEF2F1] px-3 py-2">{children}</CollapsibleContent>
    </Collapsible>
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
    <section className="space-y-2">
      <h3 className="flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
        Technical Screening Criteria
        <FieldHint label="Technical Screening Criteria" text={CATALOGUE_FIELD_HELP.technicalScreeningCriteria} />
      </h3>
      <p className="text-[12px] leading-5 text-[#64748B]">These are printed screening criteria. They are not an assessment outcome.</p>
      {groups.map((group) => (
        <CollapsibleSection key={group.title} title={group.title}>
          {group.rows.length === 0 ? <p className="text-[13px] text-[#64748B]">None recorded for this activity.</p> : <RequirementList rows={group.rows} />}
        </CollapsibleSection>
      ))}
    </section>
  );
}

function Safeguards({ detail, error, mss }: { detail: CatalogueActivityReference | null; error: string; mss: RequirementNode[] }) {
  if (error) return <p className="text-[13px] leading-5 text-[#64748B]">{error}</p>;
  if (!detail) return <p className="text-[13px] text-[#64748B]">Loading recorded safeguards…</p>;
  return (
    <section className="space-y-2">
      <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Relevant DNSH requirements</h3>
      <CollapsibleSection title="Activity-specific DNSH requirements">
        {detail.environmental_safeguards.activity_specific_dnsh.length === 0 ? (
          <p className="text-[13px] text-[#64748B]">No activity-specific DNSH requirement is recorded for this activity.</p>
        ) : <RequirementList rows={detail.environmental_safeguards.activity_specific_dnsh} />}
      </CollapsibleSection>
      <CollapsibleSection title="Generic DNSH requirements">
        {detail.environmental_safeguards.generic_dnsh.length === 0 ? (
          <p className="text-[13px] text-[#64748B]">No generic DNSH requirement is recorded.</p>
        ) : <RequirementList rows={detail.environmental_safeguards.generic_dnsh} />}
      </CollapsibleSection>
      <h3 className="pt-2 text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Applicable safeguard references</h3>
      <CollapsibleSection title="Minimum social safeguards">
        <p className="mb-2 text-[12px] leading-5 text-[#64748B]">These safeguards apply at counterparty level. They are shown here for reference and are not an activity alignment result.</p>
        {mss.length === 0 ? <p className="text-[13px] text-[#64748B]">Minimum social safeguard text is not available from the current response.</p> : <RequirementList rows={mss} />}
      </CollapsibleSection>
    </section>
  );
}

function RequirementList({ rows }: { rows: RequirementNode[] }) {
  return (
    <ul className="space-y-2">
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

function References({
  activity,
  practices,
  detail,
  officialSource,
}: {
  activity: CatalogueActivity;
  practices: CataloguePractice[];
  detail: CatalogueActivityReference | null;
  officialSource: string;
}) {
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
    <section className="space-y-2">
      <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Original methodology source and page references</h3>
      <p className="text-[13px] font-medium text-[#334155]">{officialSource}</p>
      <p className="text-[13px] text-[#334155]">Activity pages: {activity.pages.length ? activity.pages.join(", ") : "No page reference is stored on this card."}</p>
      {requirementPages.length ? <p className="text-[13px] text-[#334155]">Criteria and safeguard pages: {requirementPages.join(", ")}</p> : null}
      {practicePages.length ? <p className="text-[13px] text-[#334155]">Land-use practice pages: {uniquePages(practicePages).join(", ")}</p> : null}
    </section>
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
