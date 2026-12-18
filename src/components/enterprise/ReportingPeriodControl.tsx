import { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  REPORTING_YEAR_EVENT,
  readSelectedReportingYear,
  reportingYearChoices,
  writeSelectedReportingYear,
} from "@/features/emission-calculator/results/reportingYear";

/** Keeps a screen on the same session year the shell control writes. */
export function useReportingYearSync(setYear: (year: number) => void): void {
  useEffect(() => {
    const sync = (event: Event) => {
      const next = (event as CustomEvent<number>).detail;
      if (typeof next === "number" && Number.isFinite(next)) setYear(next);
    };
    window.addEventListener(REPORTING_YEAR_EVENT, sync);
    return () => window.removeEventListener(REPORTING_YEAR_EVENT, sync);
  }, [setYear]);
}

export function ReportingPeriodControl({ tone = "bar" }: { tone?: "bar" | "hero" }) {
  const [year, setYear] = useState(readSelectedReportingYear);
  const hero = tone === "hero";

  useReportingYearSync(setYear);

  return (
    <div className={hero ? "inline-flex items-center gap-1.5 text-[12px] text-[#3D6B62]" : "inline-flex items-center gap-2 text-xs font-medium text-rc-muted"}>
      <span className="hidden sm:inline" id="reporting-year-label">
        {hero ? "Year" : "Reporting year"}
      </span>
      <Select
        value={String(year)}
        onValueChange={(value) => {
          const next = Number(value);
          writeSelectedReportingYear(next);
          setYear(next);
        }}
      >
        <SelectTrigger
          aria-labelledby="reporting-year-label"
          className={
            hero
              ? "h-7 w-auto gap-1 rounded-none border-0 bg-transparent px-0 py-0 text-[13px] font-semibold tabular-nums text-[#134E4A] shadow-none ring-0 ring-offset-0 focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:underline [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:opacity-70"
              : "h-8 w-[92px] rounded-full border-rc-line bg-white px-3 text-sm font-medium tabular-nums text-rc-ink shadow-none focus:ring-0 focus:ring-offset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D9E75]"
          }
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {reportingYearChoices(year).map((option) => (
            <SelectItem key={option} value={String(option)}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
