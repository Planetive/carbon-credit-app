import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, Building2, ChevronRight, Cloud, FileSpreadsheet, Info, Leaf, Menu, RefreshCw, Search, Shield, Sparkles, Wallet } from "lucide-react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useAuth } from "@/contexts/AuthContext";
import { Switch } from "@/components/ui/switch";
import { OrganisationControl } from "@/components/enterprise/EnterpriseHeader";
import { ReportingPeriodControl } from "@/components/enterprise/ReportingPeriodControl";
import { useEnterpriseChrome } from "@/components/enterprise/EnterpriseShell";
import { StatusIndicator } from "@/components/enterprise/StatusIndicator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PortfolioClient } from "@/integrations/supabase/portfolioClient";
import { getExposureReconciliation, type ExposureReconciliation } from "@/api/exposureReconciliation";
import { USE_JWT_AUTH } from "@/api/config";
import {
  dashboardOverviewNote,
  kgToTco2eOrNull,
  type DashboardEmissionsSummary,
} from "@/features/dashboard/dashboardEmissions";
import OverviewEmissionsCard, { OVERVIEW_EMISSIONS_SCOPE_COLORS } from "@/features/dashboard/components/OverviewEmissionsCard";
import OverviewEsgProgressCard from "@/features/dashboard/components/OverviewEsgProgressCard";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatCompact, formatExact } from "./bankingFormat";
import { ComparisonBars, ConcentrationChart, ExposureBars, IllustrativeTrend, SectorRing, TrendArea } from "./bankingCharts";
import { ILLUSTRATIVE_TREND_NOTE, showIllustrativeTrend } from "./illustrativeTrend";
import {
  buildBankingDashboard,
  dashboardPortfolioFinancing,
  type BankingDashboardModel,
  type RegisterRow,
  type RegisterStatus,
} from "./bankingDashboardModel";
import { canUsePresentationMode, demoChartData } from "./demoBankingFixtures";

type DashboardChartModel = Pick<BankingDashboardModel, "sectorEmissions" | "sectorExposure" | "trend" | "dataQuality" | "sectorComparison"> & {
  comparisonAvailable: boolean;
};

type BankingDashboardProps = {
  reportingYear: number;
  emissionsSummary: DashboardEmissionsSummary | null;
  emissionsLoading: boolean;
  onRetryEmissions: () => void;
  reportingSite?: ReactNode;
  esgScorePercent: number | null;
  esgMaturityLabel: string;
  assessmentProgressPercent: number | null;
  environmentPercent: number | null;
  governancePercent: number | null;
};

type SortKey = "name" | "sector" | "exposure" | "emissions" | "quality" | "status";
type RecordFilter = "all" | "included" | "review" | "not_assessed";

const CARD = "rounded-2xl border-2 border-[#D3E6DC] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_10px_22px_-14px_rgba(16,44,40,0.55),0_2px_4px_rgba(16,44,40,0.06)] transition-shadow duration-200 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_16px_28px_-14px_rgba(16,44,40,0.45)]";
const SCORE_COLOR = ["#1D9E75", "#7ED9C4", "#E2C16B", "#E39A4A", "#C98484"];
const SELECT_CLASS =
  "h-8 rounded-lg border-[#E3E8EA] bg-white px-2.5 text-[12px] text-[#14221F] shadow-none focus:ring-0 focus:ring-offset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D9E75]";

const QUALITY_NOTE =
  "Unweighted average of stored PCAF scores on the selected financed-emissions calculations. It is not weighted by exposure. Score 1 is the highest quality and score 5 is the lowest. Each score is counted in the nearest whole score from 1 to 5. Coverage is scored calculations over selected calculations.";

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return reduced;
}

function HoverNote({
  label,
  text,
  align = "start",
  children,
}: {
  label: string;
  text: string;
  align?: "start" | "end";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <span
      className="relative inline-flex max-w-full"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (document.activeElement !== buttonRef.current) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="inline-flex max-w-full rounded-sm text-inherit focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D9E75]"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        {children}
      </button>
      {open ? (
        <span
          id={id}
          role="tooltip"
          className={cn(
            "absolute top-full z-30 mt-1.5 w-64 rounded-lg bg-[#102C28] px-3 py-2 text-left text-[11px] font-normal normal-case leading-relaxed tracking-normal text-[#E7F4EF] shadow-lg",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {text}
        </span>
      ) : null}
    </span>
  );
}

function InfoButton({ label, text }: { label: string; text: string }) {
  return (
    <HoverNote label={label} text={text} align="end">
      <span className="flex h-6 w-6 items-center justify-center rounded-full text-[#94A3B8] hover:bg-[#F4F7F6] hover:text-[#334155]">
        <Info className="h-3.5 w-3.5" aria-hidden />
      </span>
    </HoverNote>
  );
}

function inventoryCopy(summary: DashboardEmissionsSummary | null): string {
  if (!summary) return "The operational inventory has not loaded. Missing data is not shown as zero. Completeness is the reporting inventory status, not a count of populated scopes.";
  return [
    "Completeness is the reporting inventory status. It is not calculated by counting how many of Scope 1, 2 and 3 are filled in.",
    dashboardOverviewNote(summary),
    summary.periodNote,
    summary.scopeNote,
    summary.biogenicLabel,
    summary.reconciliationPending ? "Historical stationary combustion is excluded until reconciliation." : null,
  ]
    .filter((line): line is string => Boolean(line))
    .join(" ");
}

export default function BankingDashboard(props: BankingDashboardProps) {
  const { currentOrganization, loading: organizationLoading } = useOrganization();
  const { user } = useAuth();
  const animate = !useReducedMotion();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof PortfolioClient.listFinancedReportingRows>>>([]);
  const [counterparties, setCounterparties] = useState<{ id: string; name: string; sector: string | null }[]>([]);
  const [exposures, setExposures] = useState<{ counterpartyId: string; amountPkr: number }[]>([]);
  const [reconciliation, setReconciliation] = useState<ExposureReconciliation | null>(null);
  const [registeredFinancingAvailable, setRegisteredFinancingAvailable] = useState(false);
  const [activePresentationKey, setActivePresentationKey] = useState<string | null>(null);
  const chrome = useEnterpriseChrome();
  const canPresent = canUsePresentationMode(user?.id, currentOrganization?.id);
  const presentationKey = canPresent ? `${user!.id}:${currentOrganization!.id}` : null;
  const presentationMode = presentationKey !== null && activePresentationKey === presentationKey;

  useEffect(() => {
    chrome?.setHeaderHidden(true);
    return () => chrome?.setHeaderHidden(false);
  }, [chrome]);

  useEffect(() => {
    if (organizationLoading) return;
    if (!currentOrganization?.id) {
      setRows([]);
      setCounterparties([]);
      setExposures([]);
      setReconciliation(null);
      setRegisteredFinancingAvailable(false);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      PortfolioClient.listFinancedReportingRows(),
      PortfolioClient.getCounterparties(),
      PortfolioClient.getExposures(),
      USE_JWT_AUTH
        ? getExposureReconciliation(props.reportingYear, "PKR")
            .then((payload) => ({ payload, available: true as const }))
            .catch(() => ({ payload: null, available: true as const }))
        : Promise.resolve({ payload: null, available: false as const }),
    ])
      .then(([reportingRows, parties, exposureRows, reconciled]) => {
        if (cancelled) return;
        setRows(reportingRows);
        setCounterparties(parties.map((party) => ({ id: party.id, name: party.name, sector: party.sector || null })));
        setExposures(exposureRows.map((exposure) => ({ counterpartyId: exposure.counterparty_id, amountPkr: Number(exposure.amount_pkr) })));
        setReconciliation(reconciled.payload);
        setRegisteredFinancingAvailable(reconciled.available);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(loadError instanceof Error ? loadError.message : "Portfolio records could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id, organizationLoading, props.reportingYear]);

  const model = useMemo(
    () => buildBankingDashboard({ rows, counterparties, exposures, reportingYear: props.reportingYear, reconciliation }),
    [rows, counterparties, exposures, props.reportingYear, reconciliation],
  );
  const chartModel = useMemo(
    () => demoChartData(model, presentationMode),
    [model, presentationMode],
  );

  return (
    <div className="space-y-4 pb-4">
      <header className="relative h-[92px] overflow-hidden rounded-2xl border-2 border-[#C9E6D8] bg-[linear-gradient(100deg,#F7FCF9_0%,#E7F6EE_38%,#D7F3E6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_12px_24px_-16px_rgba(29,158,117,0.55)]">
        <svg className="pointer-events-none absolute inset-y-0 right-0 h-full w-[52%]" viewBox="0 0 640 140" preserveAspectRatio="xMaxYMid slice" aria-hidden>
          <path d="M0 92 C 80 70, 140 108, 230 78 C 310 52, 360 96, 460 70 C 530 52, 580 64, 640 46 L 640 140 L 0 140 Z" fill="#D8F3E6" />
          <path d="M40 108 C 130 78, 210 124, 320 92 C 410 66, 500 108, 640 74 L 640 140 L 40 140 Z" fill="#BFE8D4" />
          <path d="M180 116 C 260 86, 340 128, 450 98 C 530 78, 590 96, 640 82 L 640 140 L 180 140 Z" fill="#EAF8F2" />
          <path d="M300 104 C 380 84, 450 118, 540 96 C 590 84, 620 92, 640 86 L 640 140 L 300 140 Z" fill="#F7FCF9" opacity="0.85" />
        </svg>
        <div className="relative flex h-full items-start justify-between gap-4 px-5 pt-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D9E75]">Financial institution</p>
            <h1 className="text-[26px] font-semibold leading-none tracking-[-0.03em] text-[#0F172A]">Climate & Sustainable Finance</h1>
            <p className="mt-1 truncate text-[13px] text-[#64748B]">Portfolio emissions, exposures and sustainability performance.</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {canPresent && presentationKey ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#D3E6DC] bg-white/80 px-2 py-1">
                <span className="text-[11px] font-medium text-[#475569]">Presentation mode</span>
                <Switch
                  checked={presentationMode}
                  onCheckedChange={(checked) => setActivePresentationKey(checked ? presentationKey : null)}
                  aria-label="Presentation Mode"
                  className="h-5 w-9 [&>span]:h-4 [&>span]:w-4"
                />
                {presentationMode ? <span className="whitespace-nowrap text-[10px] font-semibold text-[#1D9E75]">Sample charts</span> : null}
              </div>
            ) : null}
            <button
              type="button"
              className="inline-flex h-7 w-7 items-center justify-center text-[#134E4A] focus-visible:outline-none focus-visible:underline lg:hidden"
              onClick={() => chrome?.openNav()}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <ReportingPeriodControl tone="hero" />
            <OrganisationControl tone="hero" />
          </div>
        </div>
      </header>

      {loading ? <DashboardSkeleton /> : null}
      {error ? (
        <div className="rounded-2xl border border-[#F0D2D2] bg-[#FDF7F7] px-4 py-3 text-sm text-[#7A3030]" role="alert">
          Portfolio records could not be loaded. {error}
        </div>
      ) : null}

      {!loading && !error ? (
        <DashboardBody
          {...props}
          model={model}
          chartModel={chartModel}
          animate={animate}
          navigate={navigate}
          registeredFinancingAvailable={registeredFinancingAvailable}
        />
      ) : null}
    </div>
  );
}

function DashboardBody({
  model,
  chartModel,
  animate,
  navigate,
  emissionsSummary,
  emissionsLoading,
  onRetryEmissions,
  reportingSite,
  reportingYear,
  esgScorePercent,
  esgMaturityLabel,
  assessmentProgressPercent,
  environmentPercent,
  governancePercent,
  registeredFinancingAvailable,
}: BankingDashboardProps & {
  model: BankingDashboardModel;
  chartModel: DashboardChartModel;
  animate: boolean;
  navigate: ReturnType<typeof useNavigate>;
  registeredFinancingAvailable: boolean;
}) {
  const s1 = kgToTco2eOrNull(emissionsSummary?.scope1Kg ?? null);
  const s2 = kgToTco2eOrNull(emissionsSummary?.scope2Kg ?? null);
  const s3 = kgToTco2eOrNull(emissionsSummary?.scope3Kg ?? null);
  const totalEmissions = kgToTco2eOrNull(emissionsSummary?.grandKg ?? null);
  const emissionsUnavailable =
    !emissionsLoading &&
    (emissionsSummary == null ||
      emissionsSummary.inventory === "unavailable" ||
      emissionsSummary.inventory === "missing_organization" ||
      emissionsSummary.status === "incomplete" ||
      emissionsSummary.status === "missing_organization");
  const donutData = useMemo(() => {
    const rows = [
      { name: "Scope 1", value: s1, color: OVERVIEW_EMISSIONS_SCOPE_COLORS[0].chart },
      { name: "Scope 2", value: s2, color: OVERVIEW_EMISSIONS_SCOPE_COLORS[1].chart },
      { name: "Scope 3", value: s3, color: OVERVIEW_EMISSIONS_SCOPE_COLORS[2].chart },
    ];
    return rows.flatMap((row) => (typeof row.value === "number" && row.value > 0 ? [row] : []));
  }, [s1, s2, s3]);
  const portfolioFinancing = dashboardPortfolioFinancing(model, registeredFinancingAvailable);
  const financedShown = model.financed.tonnes == null ? "—" : formatCompact(model.financed.tonnes);
  const facilitatedShown = model.facilitated.tonnes == null ? "—" : formatCompact(model.facilitated.tonnes);
  const emissionsAssessed = model.financed.tonnes != null || model.facilitated.tonnes != null;

  const emissionsDetail = (
    <DialogContent>
      <DialogTitle>Portfolio emissions</DialogTitle>
      <DialogDescription>Reporting year {reportingYear} · tonnes CO₂e</DialogDescription>
      {([["Financed", model.financed], ["Facilitated", model.facilitated]] as const).map(([name, value]) => {
        return (
          <section key={name} className="space-y-1">
            <h3 className="font-semibold text-[#0F172A]">{name} emissions</h3>
            <p>{value.tonnes == null ? "Not assessed" : formatExact(value.tonnes, "tCO₂e")}</p>
            {value.scopes.map(({ name: scopeName, value: scopeValue, count }) => (
              <p key={scopeName} className="text-sm text-[#475569]">
                {scopeName} · {formatExact(scopeValue, "tCO₂e")} ({count} contributing records)
              </p>
            ))}
            {value.tonnes != null && !value.scopes.length ? <p className="text-sm text-[#475569]">Scope breakdown unavailable</p> : null}
          </section>
        );
      })}
      <section className="space-y-1">
        <h3 className="font-semibold text-[#0F172A]">Operational GHG emissions</h3>
        <p>{ghgKpi(emissionsSummary, emissionsLoading).hint}</p>
        {!emissionsLoading ? (
          <>
            {totalEmissions != null && emissionsSummary?.inventory === "complete" ? <p>{formatExact(totalEmissions, "tCO₂e")}</p> : null}
            {[s1, s2, s3].map((value, i) => (
              <p key={i} className="text-sm text-[#475569]">
                Scope {i + 1} · {value == null ? "Unavailable" : formatExact(value, "tCO₂e")}
              </p>
            ))}
          </>
        ) : null}
      </section>
      <section className="space-y-1">
        <h3 className="font-semibold text-[#0F172A]">Financed emissions by sector</h3>
        {model.sectorEmissions.length === 0 ? <p>No sector data available</p> : null}
        {model.sectorEmissions.map(({ name, value }) => (
          <p key={name} className="text-sm text-[#475569]">
            {name} · {formatExact(value, "tCO₂e")}
            {model.financed.tonnes ? ` (${(100 * value / model.financed.tonnes).toFixed(2)}%)` : ""}
          </p>
        ))}
      </section>
    </DialogContent>
  );

  return (
    <>
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={<Wallet className="h-5 w-5" aria-hidden />}
          tint="#E7F6EF"
          accent="#1D9E75"
          label="Portfolio Financing"
          shown={portfolioFinancing == null ? "—" : formatCompact(portfolioFinancing)}
          unit={portfolioFinancing == null ? undefined : "PKR"}
          exact={portfolioFinancing == null ? null : formatExact(portfolioFinancing, "PKR", 0)}
          hint={portfolioFinancing == null ? "Not recorded" : `Outstanding financing · ${reportingYear}`}
          info="Outstanding financing for the selected reporting year. A missing amount is not shown as zero."
        />
        <Kpi
          detail={emissionsDetail}
          icon={<Cloud className="h-5 w-5" aria-hidden />}
          tint="#E7F4FA"
          accent="#1F6F8B"
          label="Portfolio Emissions"
          shown=""
          exact={null}
          hint={emissionsAssessed ? "PCAF methodology" : "Not assessed"}
          info={`${partInfo("financed and facilitated emissions", reportingYear)} Financed and facilitated emissions are shown separately. Undated calculations stay out of the selected year.`}
          figures={[
            {
              label: "Financed",
              shown: financedShown,
              unit: model.financed.tonnes == null ? undefined : "tCO₂e",
              exact: model.financed.tonnes == null ? null : formatExact(model.financed.tonnes, "tCO₂e"),
            },
            {
              label: "Facilitated",
              shown: facilitatedShown,
              unit: model.facilitated.tonnes == null ? undefined : "tCO₂e",
              exact: model.facilitated.tonnes == null ? null : formatExact(model.facilitated.tonnes, "tCO₂e"),
            },
          ]}
        />
        <Kpi
          icon={<Leaf className="h-5 w-5" aria-hidden />}
          tint="#FBF6EA"
          accent="#8A6A2F"
          label="Operational GHG Emissions"
          {...ghgKpi(emissionsSummary, emissionsLoading)}
          info="Operational inventory for this reporting year and site. A partial inventory is not shown as a complete total. Missing scopes stay blank."
        />

        <Kpi
          icon={<Shield className="h-5 w-5" aria-hidden />}
          tint="#F3F0FA"
          accent="#7C6BB5"
          label="PCAF Data Quality Score"
          shown={model.dataQuality?.average == null ? "—" : model.dataQuality.average.toLocaleString("en-US", { maximumFractionDigits: 1 })}
          unit={model.dataQuality?.average == null ? undefined : "/ 5"}
          exact={
            model.dataQuality?.average == null
              ? null
              : `Unweighted average ${model.dataQuality.average.toLocaleString("en-US", { maximumFractionDigits: 2 })} from ${model.dataQuality.scored} of ${model.dataQuality.selected} scores`
          }
          hint={
            model.dataQuality == null
              ? "Financed emissions not assessed"
              : model.dataQuality.average == null
                ? "No score stored"
                : `${model.dataQuality.scored} of ${model.dataQuality.selected} scored`
          }
          info={QUALITY_NOTE}
          align="end"
        />
      </div>

      <div className="grid grid-cols-1 items-stretch gap-3 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <OverviewEmissionsCard
            scopeRows={[
              { label: "Scope 1", sub: "Direct emissions", value: s1, missingLabel: emissionsUnavailable ? "Unavailable" : "Not recorded" },
              { label: "Scope 2", sub: "Energy indirect", value: s2, missingLabel: emissionsUnavailable ? "Unavailable" : "Not recorded" },
              { label: "Scope 3", sub: "Value chain", value: s3, missingLabel: emissionsUnavailable ? "Unavailable" : "Not recorded" },
            ]}
            donutData={donutData}
            totalEmissions={totalEmissions}
            loading={emissionsLoading}
            incomplete={emissionsUnavailable}
            centerMode={emissionsUnavailable ? "unavailable" : emissionsSummary?.inventory === "complete" && totalEmissions != null ? "official" : "partial"}
            headerExtra={<div className="flex items-center gap-2">{reportingSite}</div>}
            onRetry={onRetryEmissions}
            onViewFullResults={() => navigate("/emission-results-calculator")}
            title="GHG Inventory Overview"
          />
        </div>
        <div className="xl:col-span-5">
          <OverviewEsgProgressCard
            esgScore={esgScorePercent}
            readinessLabel={esgMaturityLabel}
            assessmentProgress={assessmentProgressPercent}
            impactAreas={[
              { label: "Environment", pct: environmentPercent, color: "bg-[#1D9E75]", icon: Leaf },
              { label: "Governance", pct: governancePercent, color: "bg-sky-500", icon: Building2 },
            ]}
            onViewAssessment={() => navigate("/esg-health-check")}
            title="ESG Readiness & Assessment Progress"
            impactTitle="ESG Pillar Scores"
          />
        </div>
      </div>

      <PortfolioAnalytics model={chartModel} animate={animate} />
      <QualityAndComparison model={chartModel} animate={animate} />
      <PortfolioRegister model={model} />
      <LowerBand model={model} emissionsSummary={emissionsSummary} emissionsLoading={emissionsLoading} reportingSite={reportingSite} onRetryEmissions={onRetryEmissions} />
    </>
  );
}

function Kpi({
  detail,
  icon,
  tint,
  accent,
  label,
  shown,
  unit,
  exact,
  hint,
  info,
  figures,
  align = "start",
}: {
  detail?: ReactNode;
  icon: ReactNode;
  tint: string;
  accent: string;
  label: string;
  shown: string;
  unit?: string;
  exact: string | null;
  hint: string;
  info: string;
  figures?: Array<{ label: string; shown: string; unit?: string; exact: string | null }>;
  align?: "start" | "end";
}) {
  const figure = (value: string, valueUnit?: string) => (
    <span className="flex items-baseline gap-1">
      {valueUnit === "PKR" ? <span className="text-[12px] font-semibold text-[#64748B]">PKR</span> : null}
      <span className="text-[1.35rem] font-semibold leading-none tracking-[-0.03em] text-[#0F172A] tabular-nums">{value}</span>
      {valueUnit && valueUnit !== "PKR" ? <span className="text-[12px] font-medium text-[#64748B]">{valueUnit}</span> : null}
    </span>
  );
  const card = (
    <article
      className={cn(
        "relative flex h-full min-h-[96px] items-start gap-2.5 rounded-2xl border-2 border-[#C9DDD4] px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_18px_-12px_rgba(16,44,40,0.55),0_2px_4px_rgba(16,44,40,0.08)] transition-shadow duration-200 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_16px_24px_-12px_rgba(16,44,40,0.45)]",
        detail ? "cursor-pointer" : "",
      )}
      title={detail && exact ? exact : undefined}
      style={{ background: tint }}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)]" style={{ color: accent }}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[13px] font-semibold leading-snug text-[#334155]">
            {detail ? <DialogTrigger className="text-left after:absolute after:inset-0 after:rounded-2xl" aria-label={`View emissions breakdown for ${label}`}>{label}</DialogTrigger> : label}
          </p>
          <span className="relative z-10"><InfoButton label={`About ${label}`} text={info} /></span>
        </div>
        {figures ? (
          <div className="mt-1.5 space-y-1.5">
            {figures.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-medium text-[#64748B]">{item.label}</span>
                {figure(item.shown, item.unit)}
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-1.5">
            {exact && !detail ? (
              <HoverNote label={`Exact ${label}`} text={exact} align={align}>
                {figure(shown, unit)}
              </HoverNote>
            ) : (
              figure(shown, unit)
            )}
          </div>
        )}
        <p className="mt-1.5 text-[12px] font-medium leading-snug" style={{ color: accent }}>
          {hint}
        </p>
      </div>
    </article>
  );
  return detail ? <Dialog>{card}{detail}</Dialog> : card;
}

function PortfolioAnalytics({ model, animate }: { model: DashboardChartModel; animate: boolean }) {
  const hasEmissions = model.sectorEmissions.length > 0;
  const hasExposure = model.sectorExposure.length > 0;
  const hasConcentration = model.sectorEmissions.some((item) => item.value > 0);
  return (
    <div className="grid grid-cols-12 items-stretch gap-3">
      {hasEmissions ? (
        <section className={cn(CARD, "col-span-12 flex h-full flex-col p-5", hasExposure ? "xl:col-span-7" : "")} aria-label="Sectoral financed emissions">
          <ChartTitle title="Sectoral Financed Emissions" info="Financed-emissions totals joined to the counterparty industry sector. Percentages keep two decimal places, so 99.58% is not labelled 100%. A sector with no result is omitted and is not treated as zero." />
          <div className="min-h-[210px] flex-1">
            <SectorRing data={model.sectorEmissions} animate={animate} />
          </div>
        </section>
      ) : (
        <Quiet className={hasExposure ? "xl:col-span-7" : ""} title="Sectoral Financed Emissions" text="Financed emissions have not been assessed by industry sector." />
      )}
      {hasExposure ? (
        <section className={cn(CARD, "col-span-12 flex h-full flex-col p-5", hasEmissions ? "xl:col-span-5" : "")} aria-label="Sectoral exposure distribution">
          <ChartTitle title="Sectoral Exposure Distribution" info="PKR financing by counterparty industry sector for the selected reporting year. A recorded zero stays zero. A sector with no recorded amount is omitted and is not treated as zero." />
          <div className="min-h-[180px] flex-1">
            <ExposureBars data={model.sectorExposure} animate={animate} />
          </div>
        </section>
      ) : (
        <Quiet className={hasEmissions ? "xl:col-span-5" : ""} title="Sectoral Exposure Distribution" text="No exposure amounts are recorded." />
      )}
      {model.trend ? (
        <section className={cn(CARD, "col-span-12 flex h-full flex-col p-5 xl:col-span-7")} aria-label="Historical emissions">
          <ChartTitle title="Historical Emissions Trend" info="Year-stamped financed and facilitated emissions only. Records without a reporting year are excluded. A missing point is not drawn as zero." />
          <TrendPanel data={model.trend} animate={animate} />
        </section>
      ) : showIllustrativeTrend() ? (
        <section className={cn(CARD, "col-span-12 flex h-full flex-col p-5 xl:col-span-7")} aria-label="Illustrative emissions trend">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#0F172A]">Emissions trend</h2>
            <span className="rounded-full bg-[#E7F6EF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1D9E75]">Illustrative preview</span>
          </div>
          <p className="mb-1 text-[11px] leading-snug text-[#64748B]">{ILLUSTRATIVE_TREND_NOTE}</p>
          <IllustrativeTrend animate={animate} />
        </section>
      ) : (
        <Quiet className="xl:col-span-7" title="Emissions trend" text="Comparable history needs two year-stamped results." />
      )}
      {hasConcentration ? (
        <section className={cn(CARD, "col-span-12 flex h-full flex-col p-5 xl:col-span-5")} aria-label="Sector concentration">
          <ChartTitle title="Sector concentration" info="Area follows financed-emissions tonnes. Percentages stay exact, including shares such as 99.58%. When one sector is 90% or more, that share is the large tile and smaller sectors keep their exact labels in companion tiles." />
          <div className="min-h-[230px] flex-1">
            <ConcentrationChart data={model.sectorEmissions} animate={animate} />
          </div>
        </section>
      ) : (
        <Quiet className="xl:col-span-5" title="Sector concentration" text="There is no positive financed-emissions result to size by industry sector." />
      )}
    </div>
  );
}

function TrendPanel({ data, animate }: { data: NonNullable<BankingDashboardModel["trend"]>; animate: boolean }) {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const series = [
    { key: "financed", label: "Financed", color: "#1D9E75" },
    { key: "facilitated", label: "Facilitated", color: "#1F6F8B" },
  ];
  return (
    <div className="flex min-h-[230px] flex-1 flex-col">
      <div className="mb-1 flex justify-end gap-1">
        {series.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={!hidden[item.key]}
            onClick={() => setHidden((current) => ({ ...current, [item.key]: !current[item.key] }))}
            className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] text-[#334155] transition-opacity hover:bg-[#F4F8F6]", hidden[item.key] && "opacity-40")}
          >
            <span className="h-1.5 w-3 rounded-full" style={{ background: item.color }} />
            {item.label}
          </button>
        ))}
      </div>
      {hidden.financed && hidden.facilitated ? (
        <p className="py-10 text-center text-[12px] text-[#64748B]">Both series are hidden.</p>
      ) : (
        <TrendArea data={data} hidden={hidden} animate={animate} />
      )}
    </div>
  );
}

function QualityAndComparison({ model, animate }: { model: DashboardChartModel; animate: boolean }) {
  const quality = model.dataQuality;
  const canCompare = model.comparisonAvailable;
  const showQuality = Boolean(quality && quality.average != null);
  return (
    <div className="grid grid-cols-12 items-stretch gap-3">
      {showQuality && quality ? (
        <section className={cn(CARD, "col-span-12 flex h-full flex-col p-5", canCompare ? "xl:col-span-6" : "")} aria-label="PCAF data quality score">
          <ChartTitle title="PCAF Data Quality Score" info={QUALITY_NOTE} />
          <div className="grid flex-1 items-center gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
            <ScoreGauge average={quality.average || 0} />
            <ScoreDistribution buckets={quality.buckets} scored={quality.scored} selected={quality.selected} />
          </div>
        </section>
      ) : (
        <Quiet className={canCompare ? "xl:col-span-6" : ""} title="PCAF Data Quality Score" text={quality ? "Selected calculations have no stored score." : "Financed emissions have not been assessed for this year."} />
      )}
      {canCompare ? (
        <section className={cn(CARD, "col-span-12 flex h-full flex-col p-5", showQuality ? "xl:col-span-6" : "")} aria-label="Exposure and financed emissions">
          <ChartTitle title="Exposure and financed emissions" info="The two series use different units and are not stacked. A missing emissions or exposure figure is left blank. It is not drawn as zero." />
          <div className="mb-1 flex justify-end gap-3 text-[11px] text-[#64748B]">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#8FD9BE]" /> Exposure PKR</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#1D9E75]" /> Financed tCO₂e</span>
          </div>
          <div className="min-h-[250px] flex-1">
            <ComparisonBars rows={model.sectorComparison} animate={animate} />
          </div>
        </section>
      ) : (
        <Quiet className={showQuality ? "xl:col-span-6" : ""} title="Exposure and financed emissions" text="Both an exposure amount and a financed-emissions result are needed before this comparison is drawn." />
      )}
    </div>
  );
}

function gaugeArc(cx: number, cy: number, radius: number, start: number, end: number): string {
  const x1 = cx + radius * Math.cos(start);
  const y1 = cy - radius * Math.sin(start);
  const x2 = cx + radius * Math.cos(end);
  const y2 = cy - radius * Math.sin(end);
  return `M ${x1} ${y1} A ${radius} ${radius} 0 0 0 ${x2} ${y2}`;
}

function ScoreGauge({ average }: { average: number }) {
  const clamped = Math.max(1, Math.min(5, average));
  const t = (clamped - 1) / 4;
  const angle = Math.PI - t * Math.PI;
  const cx = 80;
  const cy = 74;
  const radius = 52;
  const nx = cx + Math.cos(angle) * 38;
  const ny = cy - Math.sin(angle) * 38;
  const inset = 0.04;
  return (
    <div className="text-center">
      <svg viewBox="0 0 160 92" className="mx-auto h-[104px] w-[168px]" role="img" aria-label={`Unweighted PCAF average ${average.toLocaleString("en-US", { maximumFractionDigits: 1 })} out of 5. Score 1 is highest quality and score 5 is lowest.`}>
        {SCORE_COLOR.map((color, index) => {
          const left = Math.PI - (index * Math.PI) / 5;
          const right = Math.PI - ((index + 1) * Math.PI) / 5;
          const start = left - (index === 0 ? 0 : inset);
          const end = right + (index === 4 ? 0 : inset);
          return (
            <path
              key={color}
              d={gaugeArc(cx, cy, radius, start, end)}
              fill="none"
              stroke={color}
              strokeWidth="8"
              strokeLinecap="butt"
            />
          );
        })}
        <text x="18" y="86" fill="#1D9E75" fontSize="11" fontWeight="600">1</text>
        <text x="136" y="86" fill="#C98484" fontSize="11" fontWeight="600">5</text>
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#1C4540" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={nx} cy={ny} r="5" fill="#fff" stroke="#1C4540" strokeWidth="2" />
        <circle cx={cx} cy={cy} r="4.5" fill="#1C4540" />
      </svg>
      <p className="-mt-1 text-[32px] font-semibold tabular-nums leading-none tracking-[-0.04em] text-[#0F172A]">
        {average.toLocaleString("en-US", { maximumFractionDigits: 1 })}
        <span className="text-[15px] font-medium text-[#94A3B8]"> / 5</span>
      </p>
      <p className="mt-1 text-[12px] font-medium text-[#64748B]">Unweighted average</p>
      <p className="text-[11px] text-[#94A3B8]">1 highest · 5 lowest</p>
    </div>
  );
}

function scoreShare(count: number, scored: number): string {
  if (!(scored > 0)) return "0%";
  const pct = Math.round((count / scored) * 1000) / 10;
  return `${pct.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
}

function ScoreDistribution({ buckets, scored, selected }: { buckets: [number, number, number, number, number]; scored: number; selected: number }) {
  const labels = ["1 · Highest", "2", "3", "4", "5 · Lowest"];
  return (
    <div>
      <ul className="space-y-2">
        {labels.map((label, index) => {
          const count = buckets[index];
          const width = scored > 0 ? (count / scored) * 100 : 0;
          return (
            <li key={label} className="grid grid-cols-[78px_minmax(0,1fr)_72px] items-center gap-2 text-[12px]">
              <span className="text-[#64748B]">{label}</span>
              <div className="h-2 rounded-full bg-[#EEF3F1]">
                <div className="h-2 rounded-full" style={{ width: `${width}%`, background: SCORE_COLOR[index] }} />
              </div>
              <span className="text-right tabular-nums text-[#0F172A]">
                {count} · {scoreShare(count, scored)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] text-[#64748B]">
        {scored} scored · {selected - scored} without a score · {selected} selected
      </p>
    </div>
  );
}

function PortfolioRegister({ model }: { model: BankingDashboardModel }) {
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("all");
  const [recordFilter, setRecordFilter] = useState<RecordFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("emissions");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const sectors = useMemo(() => [...new Set(model.register.map((row) => row.sector))].sort((a, b) => a.localeCompare(b)), [model.register]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = model.register.filter((row) => {
      if (sector !== "all" && row.sector !== sector) return false;
      if (recordFilter !== "all" && row.status !== recordFilter) return false;
      if (!needle) return true;
      return `${row.name} ${row.sector}`.toLowerCase().includes(needle);
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => compareRows(a, b, sortKey, dir));
  }, [model.register, query, recordFilter, sector, sortDir, sortKey]);
  const sortBy = (key: SortKey) => {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "name" || key === "sector" || key === "status" ? "asc" : "desc");
    }
  };
  return (
    <section className={cn(CARD, "overflow-hidden")}>
      <div className="flex flex-wrap items-center gap-2 border-b border-[#EEF2F2] px-4 py-3">
        <h2 className="mr-1 text-[15px] font-semibold text-[#0F172A]">Counterparty portfolio</h2>
        <label className="relative min-w-[180px] flex-1">
          <span className="sr-only">Search counterparties</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" aria-hidden />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search counterparty or sector" className="h-8 w-full rounded-lg border border-[#E3E8EA] bg-[#F8FAF9] pl-8 pr-2 text-[12px] outline-none focus:border-[#1D9E75] focus:bg-white" />
        </label>
        <QuietSelect label="Filter by sector" value={sector} onChange={setSector} options={[{ value: "all", label: "All sectors" }, ...sectors.map((item) => ({ value: item, label: item }))]} />
        <QuietSelect
          label="Filter register records"
          value={recordFilter}
          onChange={(value) => setRecordFilter(value as RecordFilter)}
          options={[
            { value: "all", label: "All records" },
            { value: "included", label: "Included" },
            { value: "review", label: "Review" },
            { value: "not_assessed", label: "Not assessed" },
          ]}
        />
        <Link to="/bank-portfolio" className="text-[12px] font-medium text-[#1D9E75] hover:underline">
          Open portfolio
        </Link>
        <span className="text-[11px] tabular-nums text-[#64748B]">{visible.length} of {model.register.length}</span>
      </div>
      <div className="overflow-x-auto overflow-y-hidden">
        <table className="w-full border-collapse text-[13px]">
          <caption className="sr-only">Portfolio register</caption>
          <thead className="bg-[#F8FAF9] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">
            <tr>
              <SortHeader label="Counterparty" column="name" sortKey={sortKey} sortDir={sortDir} onSort={sortBy} />
              <SortHeader label="Industry Sector" column="sector" sortKey={sortKey} sortDir={sortDir} onSort={sortBy} />
              <SortHeader label="Recorded Exposure" column="exposure" numeric sortKey={sortKey} sortDir={sortDir} onSort={sortBy} />
              <SortHeader label="Financed Emissions" column="emissions" numeric sortKey={sortKey} sortDir={sortDir} onSort={sortBy} />
              <SortHeader label="PCAF Score" column="quality" numeric sortKey={sortKey} sortDir={sortDir} onSort={sortBy} />
              <SortHeader label="Status" column="status" numeric sortKey={sortKey} sortDir={sortDir} onSort={sortBy} />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[12px] text-[#64748B]">
                  {model.register.length === 0 ? "No counterparties are stored for this organisation." : "No counterparties match this view."}
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr key={row.counterpartyId} className="border-t border-[#F1F5F4] hover:bg-[#F7FBFA]">
                  <td className="px-3 py-2">
                    <Link to={row.href} className="font-medium text-[#1B5342] hover:underline">{row.name}</Link>
                  </td>
                  <td className="px-3 py-2 text-[#475569]">{row.sector}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.exposurePkr == null ? "—" : <ExactValue label={`Exact exposure for ${row.name}`} text={formatExact(row.exposurePkr, "PKR", 0)}>{formatCompact(row.exposurePkr)}</ExactValue>}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.financedTonnes == null ? "—" : <ExactValue label={`Exact financed emissions for ${row.name}`} text={formatExact(row.financedTonnes, "tCO₂e")}>{formatCompact(row.financedTonnes)}</ExactValue>}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end">
                      <StatusIndicator tone={row.dataQuality == null ? "neutral" : row.dataQuality <= 2 ? "ready" : row.dataQuality <= 3 ? "partial" : "attention"} label={row.dataQuality == null ? "—" : row.dataQuality.toLocaleString("en-US", { maximumFractionDigits: 1 })} />
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end">
                      <StatusIndicator tone={row.status === "included" ? "ready" : row.status === "review" ? "partial" : "neutral"} label={statusLabel(row.status)} />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LowerBand({
  model,
  emissionsSummary,
  emissionsLoading,
  reportingSite,
  onRetryEmissions,
}: {
  model: BankingDashboardModel;
  emissionsSummary: DashboardEmissionsSummary | null;
  emissionsLoading: boolean;
  reportingSite?: ReactNode;
  onRetryEmissions: () => void;
}) {
  const [showRecords, setShowRecords] = useState(false);
  const quality = model.dataQuality;
  const scopes = [
    { label: "Scope 1", value: kgToTco2eOrNull(emissionsSummary?.scope1Kg ?? null) },
    { label: "Scope 2", value: kgToTco2eOrNull(emissionsSummary?.scope2Kg ?? null) },
    { label: "Scope 3", value: kgToTco2eOrNull(emissionsSummary?.scope3Kg ?? null) },
  ];
  const recorded = scopes.filter((scope) => scope.value != null).length;
  const actionRows = [
    {
      title: "No financed-emissions calculation",
      count: model.actionCounts.missing,
      href: model.actions.find((action) => action.title === "No financed-emissions calculation")?.href || "/bank-portfolio",
      icon: AlertTriangle,
      wash: "bg-[#FBF6EA] text-[#8A6A2F]",
    },
    {
      title: "Incomplete records",
      count: model.actionCounts.incomplete,
      href: model.actions.find((action) => action.title === "Incomplete calculation")?.href || "/finance-emission",
      icon: FileSpreadsheet,
      wash: "bg-[#E7F6EF] text-[#1D9E75]",
    },
    {
      title: "Overlap reviews",
      count: model.actionCounts.overlap,
      href: model.actions.find((action) => action.title === "Overlap review")?.href || "/finance-emission",
      icon: RefreshCw,
      wash: "bg-[#EAF3FA] text-[#1F6F8B]",
    },
  ];
  const insights = buildInsights(model, emissionsSummary, scopes);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 items-stretch gap-3 xl:grid-cols-3">
        <section className={cn(CARD, "flex h-full flex-col p-4")}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Operational GHG Emissions</h2>
            <InfoButton label="About operational GHG" text="Operational inventory for this reporting year and site. A missing scope is shown as a dash and is not zero." />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-[#64748B]">Site</span>
            {reportingSite}
            <InventoryBadge summary={emissionsSummary} loading={emissionsLoading} />
            <button type="button" onClick={onRetryEmissions} className="ml-auto text-[12px] font-medium text-[#1D9E75] hover:text-[#0F6E56]">
              Retry
            </button>
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {scopes.map((scope) => (
              <li key={scope.label} className={cn("rounded-xl px-2.5 py-2.5", scope.value == null ? "bg-[#FBF6EA]" : "bg-[#E7F6EF]")} title={scope.value == null ? "Not recorded. This is not zero." : formatExact(scope.value, "tCO₂e")}>
                <p className="text-[11px] text-[#64748B]">{scope.label}</p>
                <p className={cn("mt-1 text-[20px] font-semibold leading-none tabular-nums", scope.value == null ? "text-[#C4A35A]" : "text-[#0F172A]")}>
                  {scope.value == null ? "—" : scope.value.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: scope.value >= 100 ? 0 : 2 })}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">tCO₂e</p>
              </li>
            ))}
          </ul>
        </section>

        <section className={cn(CARD, "flex h-full flex-col p-4")}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Inventory status</h2>
            <InfoButton label="How inventory status is read" text={inventoryCopy(emissionsSummary)} />
          </div>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[32px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-[#0F172A]">
                {emissionsLoading || !emissionsSummary ? "—" : recorded}
                <span className="text-[18px] font-medium text-[#94A3B8]"> / 3</span>
              </p>
              <p className="mt-1 text-[12px] text-[#64748B]">Scopes recorded</p>
            </div>
            <InventoryBadge summary={emissionsSummary} loading={emissionsLoading} />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1.5" aria-hidden>
            {scopes.map((scope) => (
              <div key={scope.label} className={cn("h-2 rounded-full", scope.value == null ? "bg-[#F3E6C4]" : "bg-[#1D9E75]")} />
            ))}
          </div>
          <p className="mt-3 text-[12px] leading-snug text-[#64748B]">Missing scopes stay blank. This count is not a completeness percentage.</p>
        </section>

        <section className={cn(CARD, "flex h-full flex-col p-4")}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Action centre</h2>
            <button type="button" onClick={() => setShowRecords((open) => !open)} className="text-[12px] font-semibold text-[#1D9E75] hover:text-[#0F6E56]">
              {showRecords ? "Hide actions" : "View all actions"}
            </button>
          </div>
          <ul className="mt-3 space-y-2">
            {actionRows.map((row) => {
              const Icon = row.icon;
              return (
                <li key={row.title}>
                  <Link to={row.href} className="flex items-center gap-2.5 rounded-xl bg-[#F7FBFA] px-2.5 py-2 transition-colors hover:bg-[#EEF6F2]">
                    <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", row.wash)}>
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] text-[#334155]">{row.title}</span>
                    <span className="text-[13px] font-semibold tabular-nums text-[#0F172A]">{row.count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {showRecords ? (
            model.actions.length === 0 ? (
              <p className="mt-3 text-[12px] text-[#64748B]">No individual records are waiting on a calculation, an incomplete result, or an overlap review.</p>
            ) : (
              <ul className="mt-3 space-y-2 border-t border-[#F1F5F4] pt-2">
                {model.actions.map((action) => (
                  <li key={action.id} className="flex items-start gap-2">
                    <StatusIndicator tone={action.tone} label={action.title} />
                    <p className="min-w-0 flex-1 text-[11px] leading-snug text-[#64748B]">{action.detail}</p>
                    {action.href ? <Link to={action.href} className="shrink-0 text-[11px] font-semibold text-[#1D9E75]">Open</Link> : null}
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </section>
      </div>

      {insights.length > 0 ? (
        <section className={cn(CARD, "p-4")}>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]">
            <Sparkles className="h-4 w-4 text-[#1D9E75]" aria-hidden />
            Key insights
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            {insights.map((insight) => {
              const Icon = insight.icon;
              return (
                <li key={insight.title}>
                  <Link to={insight.href} className="flex h-full items-start gap-3 rounded-xl bg-[#F7FBFA] p-3 transition-colors hover:bg-[#EEF6F2]">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E7F6EF] text-[#1D9E75]">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-[#0F172A]">{insight.title}</span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-[#64748B]">{insight.body}</span>
                    </span>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#94A3B8]" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function buildInsights(
  model: BankingDashboardModel,
  summary: DashboardEmissionsSummary | null,
  scopes: { label: string; value: number | null }[],
): { title: string; body: string; href: string; icon: typeof Leaf }[] {
  const notes: { title: string; body: string; href: string; icon: typeof Leaf }[] = [];
  const scope3 = scopes[2]?.value ?? null;
  if (summary && summary.inventory !== "complete" && scope3 == null) {
    notes.push({
      title: "Record Scope 3",
      body: "Scope 3 is not recorded. It is not treated as zero.",
      href: "/emission-results-calculator",
      icon: Leaf,
    });
  }
  if (model.dataQuality && model.dataQuality.selected > 0) {
    notes.push({
      title: "Improve PCAF data quality",
      body: `${model.dataQuality.scored} of ${model.dataQuality.selected} selected calculations have a score. Score 1 is the highest quality.`,
      href: "/finance-emission",
      icon: Shield,
    });
  }
  if (model.actionCounts.incomplete > 0) {
    notes.push({
      title: "Resolve incomplete records",
      body: `${model.actionCounts.incomplete} ${model.actionCounts.incomplete === 1 ? "counterparty has" : "counterparties have"} a calculation that is not in the reportable total.`,
      href: model.actions.find((action) => action.title === "Incomplete calculation")?.href || "/finance-emission",
      icon: FileSpreadsheet,
    });
  }
  return notes.slice(0, 3);
}

function ChartTitle({ title, info }: { title: string; info: string }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-2">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#0F172A]">{title}</h2>
      <InfoButton label={`About ${title}`} text={info} />
    </div>
  );
}

function Quiet({ title, text, className }: { title: string; text: string; className?: string }) {
  return (
    <section className={cn(CARD, "col-span-12 flex h-full flex-col justify-center p-5", className)}>
      <h2 className="text-[15px] font-semibold text-[#0F172A]">{title}</h2>
      <p className="mt-1 text-[13px] leading-snug text-[#64748B]">{text}</p>
    </section>
  );
}

function InventoryBadge({ summary, loading }: { summary: DashboardEmissionsSummary | null; loading: boolean }) {
  if (loading) return <StatusIndicator tone="neutral" label="Loading" />;
  if (summary?.inventory === "complete") return <StatusIndicator tone="ready" label="Complete" />;
  if (summary?.inventory === "partial") return <StatusIndicator tone="partial" label="Partial" />;
  return <StatusIndicator tone="attention" label="Not complete" />;
}

function QuietSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn(SELECT_CLASS, "w-[150px]")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SortHeader({ label, column, numeric, sortKey, sortDir, onSort }: { label: string; column: SortKey; numeric?: boolean; sortKey: SortKey; sortDir: "asc" | "desc"; onSort: (column: SortKey) => void }) {
  const active = sortKey === column;
  const Icon = !active ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"} className="px-3 py-2 font-semibold">
      <button type="button" onClick={() => onSort(column)} className={cn("inline-flex w-full items-center gap-1 whitespace-nowrap hover:text-[#0F172A]", numeric && "justify-end")}>
        {label}
        <Icon className="h-3 w-3" aria-hidden />
      </button>
    </th>
  );
}

function ExactValue({ label, text, children }: { label: string; text: string; children: ReactNode }) {
  return (
    <span className="flex justify-end">
      <HoverNote label={label} text={text} align="end">{children}</HoverNote>
    </span>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading portfolio records</span>
      <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-[108px] rounded-2xl bg-[#E7F3EE] motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 h-64 rounded-2xl bg-[#E8EEF0] motion-safe:animate-pulse xl:col-span-7" />
        <div className="col-span-12 h-64 rounded-2xl bg-[#E8EEF0] motion-safe:animate-pulse xl:col-span-5" />
      </div>
    </div>
  );
}

function ghgKpi(summary: DashboardEmissionsSummary | null, loading: boolean): { shown: string; unit?: string; exact: string | null; hint: string } {
  if (loading) return { shown: "…", exact: null, hint: "Loading inventory" };
  if (!summary) return { shown: "—", exact: null, hint: "Not loaded" };
  const tonnes = kgToTco2eOrNull(summary.grandKg);
  if (tonnes != null && summary.inventory === "complete") {
    return { shown: formatCompact(tonnes), unit: "tCO₂e", exact: formatExact(tonnes, "tCO₂e"), hint: summary.reconciliationPending ? "Reconciliation pending" : "Calculated inventory" };
  }
  const scope1 = kgToTco2eOrNull(summary.scope1Kg);
  if (summary.inventory === "partial" && scope1 != null && tonnes == null) {
    return { shown: formatCompact(scope1), unit: "tCO₂e", exact: formatExact(scope1, "tCO₂e"), hint: "Partial Scope 1" };
  }
  if (summary.inventory === "partial" && tonnes != null) {
    return { shown: formatCompact(tonnes), unit: "tCO₂e", exact: formatExact(tonnes, "tCO₂e"), hint: "Partial inventory" };
  }
  if (summary.inventory === "partial") return { shown: "Partial", exact: null, hint: "Annual total withheld" };
  return { shown: "—", exact: null, hint: "Total not available" };
}

function partInfo(part: string, year: number): string {
  return `PCAF ${part} from the official portfolio summary for ${year}. A blank value means no reportable calculation, not zero. A record counts only when its period is that year or a month inside that year. Undated records are shown separately and are not given a year from the save date.`;
}

function statusLabel(status: RegisterStatus): string {
  if (status === "included") return "Included";
  if (status === "review") return "Review";
  return "Not assessed";
}

function compareRows(a: RegisterRow, b: RegisterRow, key: SortKey, dir: number): number {
  if (key === "name" || key === "sector" || key === "status") return a[key].localeCompare(b[key]) * dir;
  const left = key === "exposure" ? a.exposurePkr : key === "emissions" ? a.financedTonnes : a.dataQuality;
  const right = key === "exposure" ? b.exposurePkr : key === "emissions" ? b.financedTonnes : b.dataQuality;
  if (left == null && right == null) return a.name.localeCompare(b.name);
  if (left == null) return 1;
  if (right == null) return -1;
  const delta = (left - right) * dir;
  return delta === 0 ? a.name.localeCompare(b.name) : delta;
}
