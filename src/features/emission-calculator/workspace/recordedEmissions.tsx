import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export type RecordedEmissionRow = {
  id: string;
  reportingPeriod: string;
  source: string;
  quantity: string;
  unit: string;
  emissionsTco2e: string;
  actions?: ReactNode;
};

export function RecordedEmissionsTable({
  rows,
  emptyLabel = "No recorded emissions for this activity.",
}: {
  rows: RecordedEmissionRow[];
  emptyLabel?: string;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-3 py-2">
        <h3 className="text-sm font-semibold text-slate-900">Recorded Emissions</h3>
      </div>
      {rows.length === 0 ? (
        <p className="px-3 py-3 text-sm text-slate-500">{emptyLabel}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Reporting Period</th>
                <th className="px-3 py-2 font-medium">Emission source</th>
                <th className="px-3 py-2 font-medium">Activity quantity</th>
                <th className="px-3 py-2 font-medium">Unit</th>
                <th className="px-3 py-2 font-medium">Recorded emissions (tCO₂e)</th>
                <th className="px-3 py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 text-slate-700">{row.reportingPeriod || "—"}</td>
                  <td className="px-3 py-2 text-slate-800">{row.source || "—"}</td>
                  <td className="px-3 py-2 tabular-nums text-slate-700">{row.quantity || "—"}</td>
                  <td className="px-3 py-2 text-slate-700">{row.unit || "—"}</td>
                  <td className="px-3 py-2 tabular-nums text-slate-900">{row.emissionsTco2e}</td>
                  <td className="px-3 py-2">{row.actions ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function RecordedRowAction({
  label,
  onClick,
  destructive = false,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  destructive?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={disabled}
      onClick={onClick}
      className={destructive ? "h-7 px-2 text-xs text-red-700 hover:bg-red-50" : "h-7 px-2 text-xs"}
    >
      {label}
    </Button>
  );
}

export function formatKgAsTonnesDisplay(kg: number): string {
  if (!Number.isFinite(kg)) return "—";
  return (kg / 1000).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
