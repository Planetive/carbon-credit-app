import type { TrendPoint } from "./bankingDashboardModel";

/**
 * Fixed demo shape for the dashboard preview only.
 * These points are not client records and must not be passed into calculations or reports.
 */
export const ILLUSTRATIVE_TREND: TrendPoint[] = [
  { year: "2019", financed: 4200, facilitated: 1600 },
  { year: "2020", financed: 4550, facilitated: 1900 },
  { year: "2021", financed: 5100, facilitated: 2300 },
  { year: "2022", financed: 4900, facilitated: 2700 },
  { year: "2023", financed: 5600, facilitated: 2500 },
  { year: "2024", financed: 6100, facilitated: 2900 },
  { year: "2025", financed: 6450, facilitated: 3100 },
];

export const ILLUSTRATIVE_TREND_NOTE =
  "Illustrative preview only — historical trend will appear when comparable year-stamped data is available.";

/** Local development, or an explicit demo flag. Production stays off unless that flag is set. */
export function showIllustrativeTrend(): boolean {
  const flag = import.meta.env.VITE_ILLUSTRATIVE_TREND;
  if (flag === "true") return true;
  if (flag === "false") return false;
  return import.meta.env.DEV === true;
}
