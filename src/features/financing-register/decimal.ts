import type { Money } from "./types";

function units(value: string, scale: number): bigint {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(`${whole}${fraction.padEnd(scale, "0")}`);
}

function fromUnits(value: bigint, scale: number): string {
  const sign = value < 0n ? "-" : "";
  const digits = (value < 0n ? -value : value).toString().padStart(scale + 1, "0");
  return `${sign}${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

export function moneyOrNull(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    throw new Error("Enter a non-negative amount with at most two decimal places.");
  }
  const amount = units(value, 2);
  if (amount > 99999999999999999999n) throw new Error("The amount is too large.");
  return fromUnits(amount, 2);
}

export function shareOrNull(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (!/^\d+(?:\.\d{1,8})?$/.test(value) || units(value, 8) > 100000000n) {
    throw new Error("Enter a share from 0 to 1 with at most eight decimal places.");
  }
  return value;
}

export function greaterThan(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && units(a, 2) > units(b, 2);
}

export function formatMoney(value: Money, currency?: string): string {
  if (value == null) return "—";
  const [whole, fraction = ""] = value.split(".");
  const text = `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction.padEnd(2, "0")}`;
  return currency ? `${text} ${currency}` : text;
}

const COMPACT_SCALES: Array<{ divisor: bigint; suffix: string }> = [
  { divisor: 1_000_000_000_000_000_000n, suffix: "qn" },
  { divisor: 1_000_000_000_000_000n, suffix: "qd" },
  { divisor: 1_000_000_000_000n, suffix: "tn" },
  { divisor: 1_000_000_000n, suffix: "bn" },
  { divisor: 1_000_000n, suffix: "mn" },
];

/** Abbreviated display for large register totals. Stored amounts stay exact. */
export function formatCompactMoney(value: Money, currency?: string): string {
  if (value == null) return "—";
  const negative = value.startsWith("-");
  const unsigned = negative ? value.slice(1) : value;
  const [whole, fraction = ""] = unsigned.split(".");
  const cents = BigInt(`${whole}${fraction.padEnd(2, "0").slice(0, 2)}`);
  if (cents < 100_000_000n) return formatMoney(value, currency);

  const scale = COMPACT_SCALES.find((item) => cents >= item.divisor * 100n) || COMPACT_SCALES[COMPACT_SCALES.length - 1];
  const hundredths = (cents + scale.divisor / 2n) / scale.divisor;
  const major = hundredths / 100n;
  const remainder = hundredths % 100n;
  const digits = remainder === 0n
    ? major.toLocaleString("en-US")
    : `${major.toLocaleString("en-US")}.${remainder.toString().padStart(2, "0").replace(/0$/, "")}`;
  const text = `${negative ? "-" : ""}${digits}${scale.suffix}`;
  return currency ? `${text} ${currency}` : text;
}

/** Missing lines are not zero: the recorded subtotal is only a lower bound. */
export function allocationTotals(values: Money[], ceiling: Money, kind: "amount" | "share") {
  const scale = kind === "amount" ? 2 : 8;
  let total = 0n;
  let missing = false;
  for (const value of values) {
    if (value == null) missing = true;
    else total += units(value, scale);
  }
  const render = (value: bigint) => kind === "amount" ? fromUnits(value, 2) : `${fromUnits(value, 6).replace(/0+$/, "").replace(/\.$/, "")}%`;
  return {
    allocated: missing && values.every((value) => value == null) ? null : render(total),
    partial: missing,
    remaining: ceiling == null || missing ? null : render(units(ceiling, scale) - total),
  };
}
