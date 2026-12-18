import type { ReactNode } from "react";

type KpiCardProps = {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
};

/** Presentational card. Callers pass a value that already exists. */
export function KpiCard({ label, value, hint, icon }: KpiCardProps) {
  return (
    <article className="flex items-start gap-3 rounded-[10px] border border-rc-line bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(16,44,40,0.04)] transition-shadow duration-200 hover:shadow-[0_8px_20px_-16px_rgba(16,44,40,0.45)]">
      {icon ? (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E7F4EF] text-rc-primary">
          {icon}
        </div>
      ) : null}
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-rc-muted">{label}</p>
        <p className="mt-1 text-[1.65rem] font-semibold leading-none tracking-[-0.03em] text-rc-ink tabular-nums">
          {value}
        </p>
        {hint ? <p className="mt-1.5 text-xs text-rc-muted">{hint}</p> : null}
      </div>
    </article>
  );
}
