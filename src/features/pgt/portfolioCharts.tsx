import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import type { EChartsCoreOption } from "echarts/core";
import { BarChart, PieChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([BarChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer]);

export type NamedAmount = { name: string; value: number; color: string };

function useChart(optionBuilder: () => EChartsCoreOption, deps: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const instance = echarts.init(ref.current);
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(optionBuilder(), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}

export function ClassificationDonut({ slices, caption }: { slices: NamedAmount[]; caption: string }) {
  const plotted = slices.filter((slice) => slice.value > 0);
  const total = plotted.reduce((sum, slice) => sum + slice.value, 0);
  const ref = useChart(
    () => ({
      animation: false,
      tooltip: {
        trigger: "item",
        backgroundColor: "#102C28",
        borderWidth: 0,
        textStyle: { color: "#F4FBF7", fontSize: 12 },
        valueFormatter: (value: number) => value.toLocaleString(),
      },
      series: [
        {
          type: "pie",
          radius: ["58%", "82%"],
          center: ["50%", "50%"],
          label: { show: false },
          data: plotted.map((slice) => ({
            name: slice.name,
            value: slice.value,
            itemStyle: { color: slice.color },
          })),
        },
      ],
    }),
    [plotted.map((s) => `${s.name}:${s.value}`).join("|")],
  );

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-[132px] w-[132px] shrink-0" role="img" aria-label={caption}>
        <div ref={ref} className="h-full w-full" />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
          <span className="text-[11px] font-medium text-[#64748B]">{caption}</span>
        </div>
      </div>
      <ul className="min-w-0 space-y-1.5 text-[13px]">
        {slices.map((slice) => (
          <li key={slice.name} className="flex items-center gap-2 text-[#334155]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: slice.color }} aria-hidden />
            <span className="truncate">{slice.name}</span>
            <span className="ml-auto tabular-nums text-[#10221C]">
              {slice.value > 0 ? slice.value.toLocaleString() : "—"}
            </span>
          </li>
        ))}
        {total === 0 ? <li className="text-[#64748B]">No classified outstanding amounts in filter.</li> : null}
      </ul>
    </div>
  );
}

export function SectorBars({ rows }: { rows: Array<{ sector: string; amount: number }> }) {
  const ref = useChart(
    () => ({
      animation: false,
      grid: { left: 8, right: 16, top: 8, bottom: 8, containLabel: true },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#102C28",
        borderWidth: 0,
        textStyle: { color: "#F4FBF7", fontSize: 12 },
      },
      xAxis: {
        type: "value",
        axisLabel: { color: "#64748B", fontSize: 11 },
        splitLine: { lineStyle: { color: "#EEF2F1" } },
      },
      yAxis: {
        type: "category",
        data: rows.map((row) => row.sector),
        axisLabel: { color: "#334155", fontSize: 12 },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [
        {
          type: "bar",
          data: rows.map((row) => row.amount),
          barMaxWidth: 18,
          itemStyle: { color: "#1D9E75", borderRadius: [0, 4, 4, 0] },
        },
      ],
    }),
    [rows.map((r) => `${r.sector}:${r.amount}`).join("|")],
  );

  if (rows.length === 0) {
    return <p className="text-[13px] text-[#64748B]">No sector-attributed outstanding financing in this filter.</p>;
  }

  return <div ref={ref} className="h-[220px] w-full" role="img" aria-label="Sector financing breakdown" />;
}

export function CoverageBars({
  assessed,
  unassessed,
}: {
  assessed: number;
  unassessed: number;
}) {
  const ref = useChart(
    () => ({
      animation: false,
      grid: { left: 8, right: 8, top: 20, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#102C28",
        borderWidth: 0,
        textStyle: { color: "#F4FBF7", fontSize: 12 },
      },
      xAxis: {
        type: "category",
        data: ["Assessed", "Unassessed"],
        axisLabel: { color: "#64748B", fontSize: 12 },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#64748B", fontSize: 11 },
        splitLine: { lineStyle: { color: "#EEF2F1" } },
      },
      series: [
        {
          type: "bar",
          data: [
            { value: assessed, itemStyle: { color: "#22634E" } },
            { value: unassessed, itemStyle: { color: "#94A3B8" } },
          ],
          barMaxWidth: 48,
          itemStyle: { borderRadius: [4, 4, 0, 0] },
        },
      ],
    }),
    [assessed, unassessed],
  );

  return <div ref={ref} className="h-[180px] w-full" role="img" aria-label="Assessment coverage" />;
}
