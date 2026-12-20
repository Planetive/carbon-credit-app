import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CalculationDetailsPanel, CalculationDetailsProvider } from "./calculationDetails";
import type { InventorySummaryModel } from "./inventorySummary";

export function InventorySummaryStrip({ summary }: { summary: InventorySummaryModel }) {
  const items = [
    { label: "Scope 1", value: summary.scope1Label },
    { label: "Scope 2", value: summary.scope2Label },
    { label: "Scope 3", value: summary.scope3Label },
    { label: "Recorded total", value: summary.totalLabel },
  ];

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
      <div className="flex flex-wrap items-stretch gap-x-5 gap-y-2">
        {items.map((item) => (
          <div key={item.label} className="min-w-[7.5rem]">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{item.label}</p>
            <p className="text-sm font-semibold tabular-nums text-slate-900">
              {item.value}
              {/^-?\d/.test(item.value) ? (
                <span className="ml-1 text-xs font-medium text-slate-500">{summary.unit}</span>
              ) : null}
            </p>
          </div>
        ))}
        <div className="min-w-[9rem]">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Inventory Completeness</p>
          <p
            className={`text-sm font-semibold ${
              summary.completenessTone === "error"
                ? "text-red-700"
                : summary.completenessTone === "warning"
                  ? "text-amber-800"
                  : "text-slate-900"
            }`}
          >
            {summary.completenessLabel}
          </p>
        </div>
      </div>
      {summary.note ? <p className="mt-1.5 text-xs text-slate-500">{summary.note}</p> : null}
    </div>
  );
}

export function CalculatorNavFrame({
  title,
  onBack,
  onResults,
  children,
}: {
  title: string;
  onBack: () => void;
  onResults: () => void;
  children: ReactNode;
}) {
  return (
    <aside className="ghg-scrollbar flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:w-[248px] lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
          <p className="text-[11px] text-slate-500">GHG inventory</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={onBack}>
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            Back
          </Button>
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={onResults}>
            View Results
            <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      <nav className="ghg-scrollbar min-h-0 flex-1 overflow-y-auto px-2 py-2">{children}</nav>
    </aside>
  );
}

export function ScopeNavButton({
  title,
  icon: Icon,
  active,
  expanded,
  onClick,
}: {
  title: string;
  icon: LucideIcon;
  active: boolean;
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm font-semibold ${
        active ? "bg-emerald-50 text-emerald-900" : "text-slate-700 hover:bg-slate-50"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon className={`h-4 w-4 shrink-0 ${active ? "text-emerald-700" : "text-slate-500"}`} />
        <span className="truncate">{title}</span>
      </span>
      {expanded ? <ChevronDown className="h-3.5 w-3.5 text-slate-400" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
    </button>
  );
}

export function CategoryNavButton({
  title,
  icon: Icon,
  active,
  onClick,
  trailing,
}: {
  title: string;
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md py-1.5 pl-3 pr-2 text-left text-[13px] ${
        active
          ? "bg-emerald-50 font-medium text-emerald-900"
          : "text-slate-600 hover:bg-slate-50"
      }`}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-emerald-700" : "text-slate-400"}`} />
      <span className="min-w-0 flex-1 leading-snug">{title}</span>
      {trailing}
    </button>
  );
}

export function CalculationWorkspace({
  categoryKey,
  summary,
  title,
  description,
  toolbar,
  children,
  wideForm = false,
}: {
  categoryKey: string;
  summary: InventorySummaryModel;
  title: string;
  description: string;
  toolbar?: ReactNode;
  children: ReactNode;
  wideForm?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-3">
      <InventorySummaryStrip summary={summary} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
        {toolbar}
      </div>
      <CalculationDetailsProvider categoryKey={categoryKey}>
        <div
          className={`grid min-w-0 grid-cols-1 gap-3 ${
            wideForm ? "xl:grid-cols-[minmax(0,7fr)_minmax(260px,3fr)]" : "lg:grid-cols-[minmax(0,13fr)_minmax(260px,7fr)]"
          }`}
        >
          <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 sm:p-4">{children}</section>
          <CalculationDetailsPanel />
        </div>
      </CalculationDetailsProvider>
    </div>
  );
}

export function GhgCalculatorLayout({
  nav,
  children,
}: {
  nav: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-slate-50 lg:flex-row">
      {nav}
      <div className="ghg-scrollbar min-w-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
