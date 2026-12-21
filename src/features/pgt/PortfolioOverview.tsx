import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Download, Info } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganization } from "@/contexts/OrganizationContext";
import { readSelectedReportingYear, REPORTING_YEAR_EVENT } from "@/features/emission-calculator/results/reportingYear";
import { formatMoney } from "@/features/financing-register/decimal";
import { FieldHint } from "@/features/financing-register/FieldHint";
import { canIncludePgtDemoData } from "./access";
import { exportPortfolioReport, getPortfolioOverview } from "./api";
import { ClassificationDonut, CoverageBars, SectorBars } from "./portfolioCharts";
import { PgtLayout } from "./PgtLayout";
import { AMOUNT_BASES, PGT_PATH, type PortfolioOverview as PortfolioData } from "./types";
import { AMOUNT_BASIS_LABELS } from "./rules";
import { cardClass, controlClass, labelClass, quietButtonClass } from "./ui";

const AMOUNT_BASIS_HELP =
  "Disbursed financing is not a supported portfolio amount basis. Facilitated and other recorded bases are available on the assessment, while portfolio analytics currently use outstanding financing and committed financing.";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "Portfolio analytics could not be loaded.";
}

/** Format API decimal strings without Number() float coercion. */
function money(value: string | null | undefined, currency?: string): string {
  if (value == null || value === "") return "—";
  try {
    return formatMoney(value, currency);
  } catch {
    return currency ? `${value} ${currency}` : value;
  }
}

function ratioLabel(value: string | null | undefined): string {
  if (value == null) return "—";
  // Coverage ratios are 0–1 with at most 4 dp from the API; format via string math.
  const [whole, fraction = ""] = value.split(".");
  const padded = `${whole}.${fraction.padEnd(4, "0").slice(0, 4)}`;
  const cents = BigInt(padded.replace(".", ""));
  const pct = Number(cents) / 100;
  if (!Number.isFinite(pct)) return `${value}`;
  return `${pct.toFixed(1)}%`;
}

/** Chart-only approximate magnitude; KPI totals always use decimal strings. */
function chartMagnitude(value: string | null | undefined): number {
  if (value == null || value === "") return 0;
  const [whole] = value.split(".");
  const digits = whole.replace(/[^\d-]/g, "");
  if (!digits || digits === "-") return 0;
  try {
    const asBig = BigInt(digits);
    if (asBig > BigInt(Number.MAX_SAFE_INTEGER)) {
      return Number(asBig / 1000000n) * 1_000_000;
    }
    return Number(asBig);
  } catch {
    return 0;
  }
}

const BUCKET_COLORS: Record<string, string> = {
  "Green-Aligned Financing": "#1D9E75",
  "Amber-Aligned Financing": "#C9852A",
  "Not aligned": "#B42318",
  Undetermined: "#64748B",
  Unsupported: "#64748B",
  "Methodology blocked": "#0F766E",
  "Pending review": "#2563EB",
  Unallocated: "#94A3B8",
  "Stale current": "#A16207",
  "Reassessment Required": "#A16207",
  "Evidence blocked": "#A16207",
  "Financing Allocation Conflict": "#B42318",
};

const ROLE_LABELS: Record<string, string> = {
  unassessed: "Unassessed financing",
  assessed_unbound: "Assessed financing not bound to a facility",
  assessed_bound_conflicted: "Financing Allocation Conflict",
  assessed_bound_unallocated: "Assessed Financing Pending Allocation",
  assessed_bound_classified: "Assessed financing with a classification outcome",
  assessed_bound_pending: "Assessed financing pending review",
  assessed_bound_unclassified: "Assessed financing without a classification outcome",
};

const REASON_LABELS: Record<string, string> = {
  package_reassessment_required: "Reassessment Required",
  approval_package_version_differs_from_active_runtime_reassessment_required: "Reassessment Required",
  allocation_conflict: "Financing Allocation Conflict",
  overlapping_allocations_exceed_facility: "Financing Allocation Conflict",
  unallocated: "Assessed Financing Pending Allocation",
  evidence_blocked: "Evidence blocked",
  evidence_cannot_support_current_positive: "Evidence cannot support the current positive outcome",
  pending_review: "Pending review",
  classification_review_outstanding: "Classification review outstanding",
  stale_current: "Stale current proposal",
  latest_proposal_is_stale_no_resurrection: "Latest proposal is stale",
  methodology_blocked: "Methodology blocked",
  unsupported: "Unsupported activity",
  supported_catalogue_outside_classification_allowlist: "Listed activity outside classification coverage",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  draft_proposal: "Draft proposal",
  submitted_for_review: "Submitted for review",
  approved_local_pilot: "Approved",
  returned_for_revision: "Returned for revision",
  superseded_stale: "Superseded",
};

const BUCKET_LABELS: Record<string, string> = {
  approved_green: "Green-Aligned Financing",
  approved_amber: "Amber-Aligned Financing",
  not_aligned: "Not aligned",
  undetermined: "Undetermined",
  unsupported: "Unsupported",
  methodology_blocked: "Methodology blocked",
  pending_review: "Pending review",
  unclassified: "Unclassified",
  stale_current: "Stale current proposal",
  package_reassessment_required: "Reassessment Required",
  evidence_blocked: "Evidence blocked",
  allocation_conflict: "Financing Allocation Conflict",
  unallocated: "Assessed Financing Pending Allocation",
  basis_not_outstanding: "Classification totals require outstanding financing",
};

const OUTCOME_LABELS: Record<string, string> = {
  green_aligned: "Green (proposed)",
  amber_aligned: "Amber (proposed)",
  not_aligned: "Not aligned",
  not_eligible: "Not eligible",
  undetermined: "Undetermined",
  methodology_blocked: "Methodology blocked",
  unsupported_activity: "Unsupported activity",
};

function labelFor(map: Record<string, string>, value: string | null | undefined): string {
  if (!value) return "—";
  return map[value] || value.replace(/_/g, " ");
}

function isEmptyPortfolio(data: PortfolioData): boolean {
  return data.financing.facility_count === 0 && data.assessments.count === 0;
}

function alignmentValue(data: PortfolioData, value: string | null | undefined): string {
  if (isEmptyPortfolio(data)) return "—";
  return money(value, data.filters.currency);
}

export default function PortfolioOverview() {
  const { user } = useAuth();
  const { currentOrganization } = useOrganization();
  const workspaceKey = JSON.stringify([user?.id, currentOrganization?.id, currentOrganization?.status, currentOrganization?.is_active, user?.email]);
  return <PortfolioFilters key={workspaceKey} />;
}

function PortfolioFilters() {
  const { user } = useAuth();
  const { currentOrganization } = useOrganization();
  const [demoDenied, setDemoDenied] = useState(false);
  const demoControlsVisible = !demoDenied && canIncludePgtDemoData({
    email: user?.email,
    organizationStatus: currentOrganization?.status,
    membershipActive: Boolean(currentOrganization?.id) && currentOrganization?.is_active !== false,
  });
  const [workspaceYear, setWorkspaceYear] = useState(readSelectedReportingYear);
  const [reportingYear, setReportingYear] = useState(String(readSelectedReportingYear()));
  const [currency, setCurrency] = useState("PKR");
  const [amountBasis, setAmountBasis] = useState("outstanding_financing");
  const [classificationView, setClassificationView] = useState<"indicative" | "verified">("verified");
  const [includeDemoData, setIncludeDemoData] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const excludeSynthetic = !(demoControlsVisible && includeDemoData);
  const excludeExtreme = excludeSynthetic;
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const requestKey = JSON.stringify([reportingYear, currency, amountBasis, classificationView, workspaceYear, excludeSynthetic, excludeExtreme]);
  const loading = loadedRequestKey !== requestKey;
  const isDemoDataIncluded = demoControlsVisible && includeDemoData;
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const onYear = () => {
      const year = readSelectedReportingYear();
      setWorkspaceYear(year);
      setReportingYear(String(year));
    };
    window.addEventListener(REPORTING_YEAR_EVENT, onYear);
    return () => window.removeEventListener(REPORTING_YEAR_EVENT, onYear);
  }, []);

  useEffect(() => {
    let cancelled = false;
    getPortfolioOverview({
      reporting_year: Number(reportingYear) || workspaceYear,
      currency,
      amount_basis: amountBasis,
      classification_view: classificationView,
      exclude_synthetic_walkthrough: excludeSynthetic,
      exclude_extreme_amounts: excludeExtreme,
    })
      .then((row) => {
        if (!cancelled) {
          setDemoDenied(row.demo_data_available === false);
          setError("");
          setData(row);
        }
      })
      .catch((exc: unknown) => {
        if (!cancelled) {
          setDemoDenied(true);
          setData(null);
          setError(messageFrom(exc));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedRequestKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, reportingYear, currency, amountBasis, classificationView, workspaceYear, excludeSynthetic, excludeExtreme]);

  function onFilter(event: FormEvent) {
    event.preventDefault();
  }

  async function onExport(format: "pdf" | "xlsx") {
    if (isDemoDataIncluded || loading || classificationView === "indicative") return;
    setExportError("");
    setExporting(format);
    try {
      await exportPortfolioReport({
        reporting_year: Number(reportingYear) || workspaceYear,
        currency,
        amount_basis: amountBasis,
        format,
        exclude_synthetic_walkthrough: true,
        exclude_extreme_amounts: true,
      });
    } catch (exc: unknown) {
      setExportError(messageFrom(exc));
    } finally {
      setExporting(null);
    }
  }

  const classificationSlices = useMemo(() => {
    const pilot = data?.classification_local_pilot;
    if (!pilot || !data?.classification_buckets_available) return [];
    if (classificationView === "indicative") return [
      { name: "Indicative Green", value: chartMagnitude(pilot.indicative_green), color: BUCKET_COLORS["Green-Aligned Financing"] },
      { name: "Indicative Amber", value: chartMagnitude(pilot.indicative_amber), color: BUCKET_COLORS["Amber-Aligned Financing"] },
      { name: "Not aligned / eligible", value: chartMagnitude(pilot.indicative_not_aligned), color: BUCKET_COLORS["Not aligned"] },
      { name: "Undetermined", value: chartMagnitude(pilot.indicative_undetermined), color: BUCKET_COLORS.Undetermined },
      { name: "Unsupported", value: chartMagnitude(pilot.indicative_unsupported), color: BUCKET_COLORS.Unsupported },
      { name: "Methodology blocked", value: chartMagnitude(pilot.indicative_methodology_blocked), color: BUCKET_COLORS["Methodology blocked"] },
      { name: "Allocation conflict", value: chartMagnitude(pilot.allocation_conflict), color: BUCKET_COLORS["Financing Allocation Conflict"] },
      { name: "Unallocated", value: chartMagnitude(pilot.unallocated), color: BUCKET_COLORS.Unallocated },
    ];
    return [
      { name: "Green-Aligned Financing", value: chartMagnitude(pilot.approved_green), color: BUCKET_COLORS["Green-Aligned Financing"] },
      { name: "Amber-Aligned Financing", value: chartMagnitude(pilot.approved_amber), color: BUCKET_COLORS["Amber-Aligned Financing"] },
      {
        name: "Reassessment Required",
        value: chartMagnitude(pilot.package_reassessment_required),
        color: BUCKET_COLORS["Reassessment Required"],
      },
      { name: "Not aligned", value: chartMagnitude(pilot.not_aligned), color: BUCKET_COLORS["Not aligned"] },
      { name: "Undetermined", value: chartMagnitude(pilot.undetermined), color: BUCKET_COLORS.Undetermined },
      { name: "Unsupported", value: chartMagnitude(pilot.unsupported), color: BUCKET_COLORS.Unsupported },
      { name: "Methodology blocked", value: chartMagnitude(pilot.methodology_blocked), color: BUCKET_COLORS["Methodology blocked"] },
      { name: "Pending review", value: chartMagnitude(pilot.pending_review), color: BUCKET_COLORS["Pending review"] },
      { name: "Stale current", value: chartMagnitude(pilot.stale_current), color: BUCKET_COLORS["Stale current"] },
      { name: "Evidence blocked", value: chartMagnitude(pilot.evidence_blocked), color: BUCKET_COLORS["Evidence blocked"] },
      { name: "Financing Allocation Conflict", value: chartMagnitude(pilot.allocation_conflict), color: BUCKET_COLORS["Financing Allocation Conflict"] },
      { name: "Unallocated", value: chartMagnitude(pilot.unallocated), color: BUCKET_COLORS.Unallocated },
    ];
  }, [data, classificationView]);

  const pilotView = data?.classification_local_pilot;
  const greenAmount = classificationView === "indicative" ? pilotView?.indicative_green : pilotView?.approved_green;
  const amberAmount = classificationView === "indicative" ? pilotView?.indicative_amber : pilotView?.approved_amber;
  const classificationPrefix = classificationView === "indicative" ? "Indicative " : "Verified ";

  const sectorRows = useMemo(
    () =>
      (data?.sector_breakdown || []).map((row) => ({
        sector: row.sector,
        amount: chartMagnitude(row.amount),
      })),
    [data],
  );

  return (
    <PgtLayout portfolio>
      <form className={`${cardClass} grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3`} onSubmit={onFilter}>
        <label>
          <span className={labelClass}>Reporting year</span>
          <input
            className={controlClass}
            type="number"
            value={reportingYear}
            onChange={(event) => setReportingYear(event.target.value)}
          />
        </label>
        <label>
          <span className={labelClass}>Currency</span>
          <input
            className={controlClass}
            value={currency}
            maxLength={3}
            onChange={(event) => setCurrency(event.target.value.toUpperCase())}
          />
        </label>
        <label>
          <span className="mb-2 flex items-center gap-1.5">
            <span className={`${labelClass} mb-0`}>Financing amount basis</span>
            <FieldHint label="Financing amount basis" text={AMOUNT_BASIS_HELP} />
          </span>
          <select className={controlClass} value={amountBasis} onChange={(event) => setAmountBasis(event.target.value)}>
            {AMOUNT_BASES.filter((basis) => basis === "outstanding_financing" || basis === "committed_financing").map(
              (basis) => (
                <option key={basis} value={basis}>
                  {AMOUNT_BASIS_LABELS[basis]}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          <span className={labelClass}>Classification view</span>
          <select className={controlClass} value={classificationView} onChange={(event) => setClassificationView(event.target.value as "indicative" | "verified")}>
            {data?.feature_flags?.pgt_indicative_classification_enabled ? <option value="indicative">Indicative assessments</option> : null}
            <option value="verified">Verified assessments</option>
          </select>
        </label>
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" className={quietButtonClass} disabled={!!exporting || !data || loading || isDemoDataIncluded || classificationView === "indicative"} onClick={() => onExport("pdf")}>
            <Download className="h-4 w-4" aria-hidden />
            {exporting === "pdf" ? "Exporting…" : "PDF"}
          </button>
          <button type="button" className={quietButtonClass} disabled={!!exporting || !data || loading || isDemoDataIncluded || classificationView === "indicative"} onClick={() => onExport("xlsx")}>
            <Download className="h-4 w-4" aria-hidden />
            {exporting === "xlsx" ? "Exporting…" : "Excel"}
          </button>
        </div>
        {demoControlsVisible ? (
          <div className="sm:col-span-2 xl:col-span-3">
            <button
              type="button"
              className="text-[12px] font-semibold text-[#22634E]"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((open) => !open)}
            >
              {advancedOpen ? "Hide advanced filters" : "Advanced filters"}
            </button>
            {advancedOpen ? (
              <label className="mt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeDemoData}
                  onChange={(event) => { setData(null); setIncludeDemoData(event.target.checked); }}
                />
                <span className="text-[12px] leading-4 text-[#475569]">Include demo data</span>
              </label>
            ) : null}
          </div>
        ) : null}
      </form>
      {exportError ? <p className="mt-2 text-[13px] text-[#B42318]">{exportError}</p> : null}

      {error ? <p className="mt-4 text-[13px] text-[#B42318]">{error}</p> : null}
      {loading ? <p className="mt-4 text-[13px] text-[#64748B]">Loading portfolio overview…</p> : null}

      {data && !loading ? (
        <div className="mt-4 space-y-4">
          {isDemoDataIncluded ? (
            <p className="rounded-lg border border-[#F3E6C4] bg-[#FFF8F0] px-4 py-2 text-[13px] font-medium text-[#8A6A2F]">
              Demo view: synthetic demonstration records are included. Turn off demo data to export a portfolio report.
            </p>
          ) : null}
          {classificationView === "indicative" ? <p className="rounded-lg border border-[#F3E6C4] bg-[#FFF8F0] px-4 py-2 text-[13px] font-medium text-[#8A6A2F]">Indicative results only — evidence verification pending. Excluded from formal reports.</p> : null}
          {isEmptyPortfolio(data) ? (
            <p className={`${cardClass} px-4 py-3 text-[13px] leading-5 text-[#475569]`}>
              No recorded financing matches this filter. Assessment coverage and alignment ratios are not calculated.
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Total Recorded Financing", value: money(data.financing.total, data.filters.currency) },
              { label: "Assessed Financing", value: money(data.financing.assessed, data.filters.currency) },
              { label: "Unassessed Financing", value: money(data.financing.unassessed, data.filters.currency) },
              { label: "Assessment Coverage", value: isEmptyPortfolio(data) ? "—" : ratioLabel(data.financing.coverage_ratio) },
            ].map((kpi) => (
              <div key={kpi.label} className={`${cardClass} px-4 py-3`}>
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#64748B]">{kpi.label}</p>
                <p className="mt-1 text-[20px] font-bold tabular-nums tracking-[-0.03em] text-[#10221C]">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: `${classificationPrefix}Taxonomy-Eligible Financing`, value: alignmentValue(data, data.classification_local_pilot.eligible) },
              { label: `${classificationPrefix}Green Financing`, value: alignmentValue(data, greenAmount) },
              { label: `${classificationPrefix}Amber Financing`, value: alignmentValue(data, amberAmount) },
              { label: `${classificationPrefix}assessments`, value: String(data.classification_local_pilot.assessment_count ?? data.assessments.count) },
            ].map((kpi) => (
              <div key={kpi.label} className={`${cardClass} px-4 py-3`}>
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#64748B]">{kpi.label}</p>
                <p className="mt-1 text-[18px] font-bold tabular-nums tracking-[-0.03em] text-[#10221C]">{kpi.value}</p>
              </div>
            ))}
          </div>

          {data.reconciliation ? (
            <section className={`${cardClass} p-4`}>
              <h2 className="text-[15px] font-bold text-[#10221C]">Portfolio Exposure Reconciliation</h2>
              <p className="mt-1 text-[12px] text-[#64748B]">
                {data.reconciliation.balanced ? "Reconciliation Complete" : "Reconciliation difference recorded"}
                {" · "}
                {money(data.reconciliation.exclusive_sum, data.filters.currency)}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(data.reconciliation.exclusive_facility_roles).map(([role, amount]) => (
                  <div key={role} className="flex justify-between gap-3 border-t border-[#EEF2F1] pt-2 text-[12px]">
                    <span className="text-[#64748B]">{labelFor(ROLE_LABELS, role)}</span>
                    <span className="tabular-nums text-[#10221C]">{money(amount)}</span>
                  </div>
                ))}
              </div>
              {(data.reconciliation.allocation_conflicts || []).length > 0 ? (
                <p className="mt-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]">
                  {(data.reconciliation.allocation_conflicts || []).length} financing allocation conflict{(data.reconciliation.allocation_conflicts || []).length === 1 ? "" : "s"} recorded. Classification attribution is excluded for those facilities.
                </p>
              ) : null}
            </section>
          ) : null}

          {!data.classification_buckets_available ? (
            <p className="rounded-lg border border-[#F0E6D8] bg-[#FFFBF5] px-4 py-3 text-[13px] text-[#7A5B2E]">
              {data.classification_local_pilot.note ||
                "Classification totals require amount basis outstanding financing."}
            </p>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <section className={`${cardClass} p-4`}>
              <h2 className="text-[15px] font-bold text-[#10221C]">{classificationPrefix}financing classification</h2>
              <p className="mt-1 text-[12px] text-[#64748B]">Classification buckets. Stale approvals are excluded.</p>
              <div className="mt-4">
                <ClassificationDonut slices={classificationSlices} caption="Classification" />
              </div>
            </section>
            <section className={`${cardClass} p-4`}>
              <h2 className="text-[15px] font-bold text-[#10221C]">Assessment coverage</h2>
              <p className="mt-1 text-[12px] text-[#64748B]">Assessment coverage for the selected financing.</p>
              <div className="mt-2">
                <CoverageBars
                  assessed={chartMagnitude(data.financing.assessed)}
                  unassessed={chartMagnitude(data.financing.unassessed)}
                />
              </div>
            </section>
          </div>

          <section className={`${cardClass} p-4`}>
            <h2 className="text-[15px] font-bold text-[#10221C]">Sector-wise financing</h2>
            <p className="mt-1 text-[12px] text-[#64748B]">Attributed outstanding amounts by catalogue sector</p>
            <div className="mt-3">
              <SectorBars rows={sectorRows} />
            </div>
          </section>

          <section className={`${cardClass} overflow-hidden`}>
            <div className="border-b border-[#EEF2F1] px-4 py-3">
              <h2 className="text-[15px] font-bold text-[#10221C]">Outstanding assessment and evidence</h2>
              <p className="mt-1 text-[12px] text-[#64748B]">Reviews, conflicts, stale proposals, and allowlist gaps</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-[13px]">
                <thead className="bg-[#F8FAF9] text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5">Activity</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Outcome</th>
                    <th className="px-4 py-2.5">Reason</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {(data.outstanding || []).length === 0 ? (
                    <tr>
                      <td className="px-4 py-4 text-[#64748B]" colSpan={5}>
                        No outstanding classification or allowlist items for this filter.
                      </td>
                    </tr>
                  ) : (
                    data.outstanding.map((row) => (
                      <tr key={`${row.assessment_id}-${row.activity_id}-${row.reason}`} className="border-t border-[#EEF2F1]">
                        <td className="px-4 py-2.5 font-medium text-[#10221C]">{row.activity_code || "—"}</td>
                        <td className="px-4 py-2.5 text-[#334155]">{labelFor(STATUS_LABELS, row.status)}</td>
                        <td className="px-4 py-2.5 text-[#334155]">{labelFor(OUTCOME_LABELS, row.proposed_outcome)}</td>
                        <td className="px-4 py-2.5 text-[#64748B]">{labelFor(REASON_LABELS, row.reason)}</td>
                        <td className="px-4 py-2.5 text-right">
                          <Link className={quietButtonClass} to={`${PGT_PATH}/assessments/${row.assessment_id}`}>
                            Open
                            <ChevronRight className="h-4 w-4" aria-hidden />
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${cardClass} overflow-hidden`}>
            <div className="border-b border-[#EEF2F1] px-4 py-3">
              <h2 className="text-[15px] font-bold text-[#10221C]">Facility and assessment drill-down</h2>
              <p className="mt-1 text-[12px] text-[#64748B]">
                Demo and synthetic fixtures remain labelled. Objectives do not multiply financing.
              </p>
            </div>
            <ul className="divide-y divide-[#EEF2F1]">
              {(data.assessment_drilldown || []).map((row) => {
                const open = expanded === row.assessment_id;
                return (
                  <li key={row.assessment_id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#F7FCFA]"
                      onClick={() => setExpanded(open ? null : row.assessment_id)}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[#10221C]">
                          {row.financing_instance_id}
                          {row.synthetic_local_walkthrough ? (
                            <span className="ml-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#C9852A]">
                              Synthetic local
                            </span>
                          ) : null}
                          {row.demo_pilot_fixture ? (
                            <span className="ml-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#1D9E75]">
                              Demo
                            </span>
                          ) : null}
                          {row.allocation_conflict ? (
                            <span className="ml-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#B42318]">
                              Conflict
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#64748B]">
                          Workflow {row.status.replace(/_/g, " ")} · {money(row.facility_amount, data.filters.currency)} ·{" "}
                          {row.activities.length} activit{row.activities.length === 1 ? "y" : "ies"}
                        </p>
                      </div>
                      <Link
                        className={quietButtonClass}
                        to={`${PGT_PATH}/assessments/${row.assessment_id}`}
                        onClick={(event) => event.stopPropagation()}
                      >
                        Assessment
                      </Link>
                    </button>
                    {open ? (
                      <div className="bg-[#FCFDFC] px-4 pb-4">
                        <table className="min-w-full text-left text-[12px]">
                          <thead className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                            <tr>
                              <th className="py-2 pr-3">Code</th>
                              <th className="py-2 pr-3">Contribution</th>
                              <th className="py-2 pr-3">Bucket</th>
                              <th className="py-2 pr-3">Proposal</th>
                              <th className="py-2">Objectives</th>
                            </tr>
                          </thead>
                          <tbody>
                            {row.activities.map((activity) => (
                              <tr key={activity.activity_id} className="border-t border-[#EEF2F1] text-[#334155]">
                                <td className="py-2 pr-3 font-medium text-[#10221C]">{activity.activity_code}</td>
                                <td className="py-2 pr-3 tabular-nums">
                                  {activity.contribution_status === "unallocated_line"
                                    ? "Assessed Financing Pending Allocation"
                                    : money(activity.contribution)}
                                </td>
                                <td className="py-2 pr-3">{labelFor(BUCKET_LABELS, activity.classification_bucket)}</td>
                                <td className="py-2 pr-3">{labelFor(STATUS_LABELS, activity.proposal_status)}</td>
                                <td className="py-2">{activity.objectives.join(", ") || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                  </li>
                );
              })}
              {(data.assessment_drilldown || []).length === 0 ? (
                <li className="px-4 py-4 text-[13px] text-[#64748B]">No assessments match this filter.</li>
              ) : null}
            </ul>
          </section>

          <section className={`${cardClass} p-4`}>
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D9E75]" aria-hidden />
              <div>
                <h2 className="text-[15px] font-bold text-[#10221C]">Methodology and data quality</h2>
                <ul className="mt-2 space-y-1.5 text-[13px] leading-5 text-[#475569]">
                  <li>Source provenance: {data.methodology_ref}</li>
                  {data.integrity_ref ? <li>Integrity reference: {data.integrity_ref}</li> : null}
                  <li>Stale approvals are excluded from current totals.</li>
                  <li>Older proposals are not restored after a current approval becomes stale.</li>
                  <li>Financing allocation conflicts are shown and are not silently capped.</li>
                  <li>Amounts are retained as recorded decimal values.</li>
                  <li>
                    Excluded synthetic test fixtures: {data.financing.excluded_extreme_facility_count ?? 0}. Missing amounts:{" "}
                    {data.financing.missing_amount_facilities}. Zero amounts: {data.financing.zero_amount_facilities}.
                  </li>
                  <li>Source provenance remains available in the exported PDF and Excel reports.</li>
                </ul>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </PgtLayout>
  );
}
