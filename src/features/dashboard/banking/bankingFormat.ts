/** Display formatting for the banking dashboard. Does not change stored values. */

export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const scaled = (divisor: number, suffix: string) => {
    const n = abs / divisor;
    const digits = n >= 100 ? 0 : 1;
    const text = n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
    return `${sign}${text}${suffix}`;
  };
  if (abs >= 1_000_000_000) return scaled(1_000_000_000, "B");
  if (abs >= 1_000_000) return scaled(1_000_000, "M");
  if (abs >= 10_000) return scaled(1_000, "K");
  return value.toLocaleString("en-US", { maximumFractionDigits: abs >= 100 ? 0 : 2 });
}

/** Share of a plotted total. Keeps two decimal places so 99.58% is not shown as 100%, and a small positive share is not shown as 0%. */
export function formatShare(value: number, total: number): string {
  if (!Number.isFinite(value) || !(total > 0)) return "—";
  if (value === 0) return "0%";
  const pct = (value / total) * 100;
  const rounded = Math.round(pct * 100) / 100;
  if (rounded >= 100) return "100%";
  if (rounded <= 0) return "<0.01%";
  return `${rounded.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
}

export function formatExact(value: number | null, unit: string, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "Not recorded";
  return `${value.toLocaleString("en-US", { maximumFractionDigits: digits })} ${unit}`;
}
