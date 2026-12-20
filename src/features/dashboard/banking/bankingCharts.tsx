import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, LineChart, PieChart, TreemapChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";
import { formatCompact, formatExact, formatShare } from "./bankingFormat";
import type { NamedValue, SectorComparison, TrendPoint } from "./bankingDashboardModel";
import { ILLUSTRATIVE_TREND } from "./illustrativeTrend";

echarts.use([BarChart, LineChart, PieChart, TreemapChart, GridComponent, TooltipComponent, CanvasRenderer]);

const PALETTE = ["#1D9E75", "#5EC8A5", "#1F6F8B", "#C4A35A", "#8B7CC9", "#1C4540"];

function ChartFrame({ option, height, animate }: { option: EChartsCoreOption; height: number; animate: boolean }) {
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
    chart.current?.setOption({ ...option, animation: animate, animationDuration: animate ? 700 : 0 }, true);
  }, [option, animate]);
  return <div ref={ref} style={{ width: "100%", height }} />;
}

const tip = {
  backgroundColor: "#102C28",
  borderWidth: 0,
  textStyle: { color: "#F4FBF7", fontSize: 12 },
  extraCssText: "border-radius:8px;padding:8px 10px;",
};

export function sectorDonutOption(data: NamedValue[]): EChartsCoreOption {
  const plotted = data.filter((item) => item.value > 0);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return {
    tooltip: {
      ...tip,
      trigger: "item",
      formatter: (params: unknown) => {
        const row = params as { name?: string; value?: number };
        const value = typeof row.value === "number" ? row.value : null;
        return `${row.name}<br/>${value == null ? "Not recorded" : formatExact(value, "tCO₂e")}<br/>${value == null ? "" : formatShare(value, total)} of plotted financed emissions`;
      },
    },
    series: [
      {
        type: "pie",
        radius: ["62%", "82%"],
        center: ["50%", "50%"],
        avoidLabelOverlap: true,
        label: { show: false },
        itemStyle: { borderColor: "#fff", borderWidth: 2, borderRadius: 6 },
        data: plotted.map((item, index) => ({ name: item.name, value: item.value, itemStyle: { color: PALETTE[index % PALETTE.length] } })),
      },
    ],
  };
}

export function SectorRing({ data, animate }: { data: NamedValue[]; animate: boolean }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const plotted = data.filter((item) => item.value > 0);
  return (
    <div className="grid items-center gap-2 sm:grid-cols-[210px_minmax(0,1fr)]">
      <div className="relative">
        <ChartFrame option={sectorDonutOption(data)} height={210} animate={animate} />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[22px] font-semibold tabular-nums tracking-[-0.03em] text-[#0F172A]">{formatCompact(total)}</span>
          <span className="text-[11px] text-[#64748B]">tCO₂e · financed</span>
        </div>
      </div>
      <ul className="space-y-1.5">
        {data.map((entry) => {
          const colorIndex = plotted.findIndex((item) => item.name === entry.name);
          return (
            <li key={entry.name} className="flex items-center gap-2 text-[13px]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorIndex >= 0 ? PALETTE[colorIndex % PALETTE.length] : "#E2E8F0" }} />
              <span className="min-w-0 flex-1 text-[#334155]">{entry.name}</span>
              <span className="tabular-nums text-[#64748B]">{formatShare(entry.value, total)}</span>
              <span className="w-16 text-right tabular-nums text-[#0F172A]" title={formatExact(entry.value, "tCO₂e")}>{formatCompact(entry.value)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function exposureBarOption(data: NamedValue[]): EChartsCoreOption {
  return {
    grid: { left: 8, right: 48, top: 8, bottom: 8, containLabel: true },
    tooltip: {
      ...tip,
      trigger: "axis",
      axisPointer: { type: "line", lineStyle: { color: "#D5E3DC" } },
      formatter: (params: unknown) => {
        const row = (Array.isArray(params) ? params[0] : params) as { name?: string; value?: number };
        const value = typeof row.value === "number" ? row.value : null;
        return `${row.name}<br/>${value == null ? "Not recorded" : formatExact(value, "PKR", 0)}`;
      },
    },
    xAxis: {
      type: "value",
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: "#E7EEEA", type: "dashed" } },
      axisLabel: { color: "#64748B", fontSize: 11, formatter: (value: number) => formatCompact(value) },
    },
    yAxis: {
      type: "category",
      inverse: true,
      data: data.map((item) => item.name),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: "#334155", fontSize: 11, width: 110, overflow: "truncate" },
    },
    series: [
      {
        type: "bar",
        data: data.map((item) => (item.value > 0 ? item.value : null)),
        barWidth: 10,
        barMinHeight: 6,
        label: {
          show: true,
          position: "right",
          color: "#64748B",
          fontSize: 11,
          formatter: (params: { value?: number }) => (typeof params.value === "number" ? formatCompact(params.value) : ""),
        },
        itemStyle: {
          borderRadius: [0, 6, 6, 0],
          color: { type: "linear", x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: "#1D9E75" }, { offset: 1, color: "#8FE0C4" }] },
        },
      },
    ],
  };
}

export function ExposureBars({ data, animate }: { data: NamedValue[]; animate: boolean }) {
  return <ChartFrame option={exposureBarOption(data)} height={Math.max(180, data.length * 42)} animate={animate} />;
}

export function concentrationIsExtreme(data: NamedValue[]): boolean {
  const total = data.reduce((sum, item) => sum + Math.max(item.value, 0), 0);
  if (total <= 0 || data.length <= 1) return true;
  const largest = Math.max(...data.map((item) => item.value));
  return largest / total >= 0.9;
}

export function treemapOption(data: NamedValue[]): EChartsCoreOption {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return {
    tooltip: {
      ...tip,
      formatter: (params: unknown) => {
        const row = params as { name?: string; value?: number };
        const value = typeof row.value === "number" ? row.value : null;
        return `${row.name}<br/>${value == null ? "Not recorded" : formatExact(value, "tCO₂e")}<br/>${value == null ? "" : formatShare(value, total)}`;
      },
    },
    series: [
      {
        type: "treemap",
        roam: false,
        nodeClick: false,
        breadcrumb: { show: false },
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        label: {
          show: true,
          formatter: (params: { name?: string; value?: number }) => `${params.name}\n${typeof params.value === "number" ? formatShare(params.value, total) : ""}`,
          color: "#fff",
          fontSize: 13,
          fontWeight: 600,
        },
        itemStyle: { borderColor: "#fff", borderWidth: 4, gapWidth: 4, borderRadius: 10 },
        data: data.filter((item) => item.value > 0).map((item, index) => ({
          name: item.name,
          value: item.value,
          itemStyle: { color: PALETTE[index % PALETTE.length] },
        })),
      },
    ],
  };
}

const TILE_WASH = [
  "linear-gradient(145deg,#146B52 0%,#1D9E75 58%,#5EC8A5 100%)",
  "linear-gradient(160deg,#1F6F8B 0%,#3AA0B8 100%)",
  "linear-gradient(160deg,#8A6A2F 0%,#C4A35A 100%)",
  "linear-gradient(160deg,#5B4E8A 0%,#8B7CC9 100%)",
  "linear-gradient(160deg,#1C4540 0%,#3D6B62 100%)",
];

function ConcentrationTile({
  item,
  total,
  wash,
  dominant,
}: {
  item: NamedValue;
  total: number;
  wash: string;
  dominant?: boolean;
}) {
  return (
    <div
      className={dominant ? "flex min-h-[158px] flex-1 flex-col justify-between rounded-2xl p-4 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]" : "flex min-h-[92px] flex-col justify-between rounded-2xl p-3 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"}
      style={{ background: wash }}
      title={formatExact(item.value, "tCO₂e")}
    >
      <p className="text-[12px] font-medium text-white/80">{item.name}</p>
      <div>
        <p className={dominant ? "text-[32px] font-semibold leading-none tracking-[-0.04em] tabular-nums" : "text-[20px] font-semibold leading-none tracking-[-0.03em] tabular-nums"}>
          {formatShare(item.value, total)}
        </p>
        <p className="mt-1 text-[12px] text-white/80 tabular-nums">{formatCompact(item.value)} tCO₂e</p>
      </div>
    </div>
  );
}

export function ConcentrationChart({ data, animate }: { data: NamedValue[]; animate: boolean }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const positive = data.filter((item) => item.value > 0).sort((a, b) => b.value - a.value);
  const zeros = data.filter((item) => item.value === 0);
  const zeroNote = zeros.length > 0 ? <p className="text-[11px] text-[#64748B]">Recorded at zero, so given no area: {zeros.map((item) => item.name).join(", ")}.</p> : null;

  if (concentrationIsExtreme(data)) {
    const [lead, ...rest] = positive;
    return (
      <div className="flex h-full flex-col gap-2">
        {lead ? <ConcentrationTile item={lead} total={total} wash={TILE_WASH[0]} dominant /> : null}
        {rest.length > 0 ? (
          <div className={`grid gap-2 ${rest.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {rest.map((item, index) => (
              <ConcentrationTile key={item.name} item={item} total={total} wash={TILE_WASH[(index + 1) % TILE_WASH.length]} />
            ))}
          </div>
        ) : null}
        <p className="text-[11px] leading-snug text-[#64748B]">
          The large tile is the dominant financed-emissions share. Smaller sectors keep their exact percentage in companion tiles so the label stays readable. Tile size is not a second share.
        </p>
        {zeroNote}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <ChartFrame option={treemapOption(data)} height={230} animate={animate} />
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1">
        {positive.map((item, index) => (
          <li key={item.name} className="flex items-center gap-2 text-[12px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: PALETTE[index % PALETTE.length] }} />
            <span className="min-w-0 flex-1 truncate text-[#334155]">{item.name}</span>
            <span className="tabular-nums text-[#0F172A]" title={formatExact(item.value, "tCO₂e")}>{formatShare(item.value, total)}</span>
          </li>
        ))}
      </ul>
      {zeroNote ? <div className="mt-2">{zeroNote}</div> : null}
    </div>
  );
}

export function illustrativeTrendOption(): EChartsCoreOption {
  return {
    grid: { left: 4, right: 12, top: 16, bottom: 0, containLabel: true },
    tooltip: {
      ...tip,
      trigger: "axis",
      formatter: (params: unknown) => {
        const rows = (Array.isArray(params) ? params : [params]) as Array<{ seriesName?: string; axisValue?: string }>;
        const title = rows[0]?.axisValue || "";
        return `${title}<br/>Illustrative preview<br/>Not a reported result`;
      },
    },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: ILLUSTRATIVE_TREND.map((item) => item.year),
      axisLine: { lineStyle: { color: "#D5E3DC" } },
      axisTick: { show: false },
      axisLabel: { color: "#64748B", fontSize: 11 },
    },
    yAxis: {
      type: "value",
      min: 0,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: "#E7EEEA" } },
      axisLabel: { color: "#94A3B8", fontSize: 11, formatter: (value: number) => formatCompact(value) },
    },
    series: [
      { key: "financed", name: "Illustrative financed", color: "#1D9E75" },
      { key: "facilitated", name: "Illustrative facilitated", color: "#7ED9C4" },
    ].map((item) => ({
      type: "line",
      name: item.name,
      smooth: true,
      showSymbol: true,
      symbol: "circle",
      symbolSize: 7,
      data: ILLUSTRATIVE_TREND.map((point) => (item.key === "financed" ? point.financed : point.facilitated)),
      lineStyle: { width: 2.5, color: item.color },
      itemStyle: { color: "#fff", borderColor: item.color, borderWidth: 2 },
      areaStyle: {
        color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: `${item.color}55` }, { offset: 1, color: `${item.color}05` }] },
      },
    })),
  };
}

export function IllustrativeTrend({ animate }: { animate: boolean }) {
  return (
    <div className="relative">
      <ChartFrame option={illustrativeTrendOption()} height={210} animate={animate} />
    </div>
  );
}

export function trendOption(data: TrendPoint[], hidden: Record<string, boolean>): EChartsCoreOption {
  const series = [
    { key: "financed", name: "Financed", color: "#1D9E75" },
    { key: "facilitated", name: "Facilitated", color: "#1F6F8B" },
  ].filter((item) => !hidden[item.key]);
  return {
    grid: { left: 8, right: 12, top: 16, bottom: 8, containLabel: true },
    tooltip: {
      ...tip,
      trigger: "axis",
      formatter: (params: unknown) => {
        const rows = (Array.isArray(params) ? params : [params]) as Array<{ seriesName?: string; value?: number | null; axisValue?: string }>;
        const title = rows[0]?.axisValue || "";
        const lines = rows.map((row) => `${row.seriesName}: ${typeof row.value === "number" ? formatExact(row.value, "tCO₂e") : "Not recorded"}`);
        return [title, ...lines].join("<br/>");
      },
    },
    xAxis: { type: "category", data: data.map((item) => item.year), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#64748B", fontSize: 11 } },
    yAxis: { type: "value", axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: "#E7EEEA", type: "dashed" } }, axisLabel: { color: "#64748B", fontSize: 11, formatter: (value: number) => formatCompact(value) } },
    series: series.map((item) => ({
      type: "line",
      name: item.name,
      smooth: true,
      connectNulls: false,
      showSymbol: true,
      symbol: "circle",
      symbolSize: 7,
      data: data.map((point) => (item.key === "financed" ? point.financed : point.facilitated)),
      lineStyle: { width: 2.5, color: item.color },
      itemStyle: { color: "#fff", borderColor: item.color, borderWidth: 2 },
      areaStyle: {
        color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: `${item.color}48` }, { offset: 1, color: `${item.color}00` }] },
      },
    })),
  };
}

export function TrendArea({ data, hidden, animate }: { data: TrendPoint[]; hidden: Record<string, boolean>; animate: boolean }) {
  return <ChartFrame option={trendOption(data, hidden)} height={230} animate={animate} />;
}

export function comparisonOption(rows: SectorComparison[]): EChartsCoreOption {
  return {
    grid: { left: 8, right: 8, top: 16, bottom: 8, containLabel: true },
    tooltip: {
      ...tip,
      trigger: "axis",
      formatter: (params: unknown) => {
        const items = (Array.isArray(params) ? params : [params]) as Array<{ seriesName?: string; value?: number | null; axisValue?: string }>;
        const lines = items.map((item) => {
          const unit = item.seriesName === "Exposure" ? "PKR" : "tCO₂e";
          return `${item.seriesName}: ${typeof item.value === "number" ? formatExact(item.value, unit, unit === "PKR" ? 0 : 2) : "Not recorded"}`;
        });
        return [items[0]?.axisValue || "", ...lines].join("<br/>");
      },
    },
    xAxis: { type: "category", data: rows.map((row) => row.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#64748B", fontSize: 11, width: 72, overflow: "truncate" } },
    yAxis: [
      { type: "value", axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: "#E7EEEA", type: "dashed" } }, axisLabel: { color: "#64748B", fontSize: 11, formatter: (value: number) => formatCompact(value) } },
      { type: "value", axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { color: "#64748B", fontSize: 11, formatter: (value: number) => formatCompact(value) } },
    ],
    series: [
      {
        name: "Exposure",
        type: "bar",
        data: rows.map((row) => row.exposurePkr),
        barWidth: 14,
        itemStyle: { borderRadius: [8, 8, 0, 0], color: { type: "linear", x: 0, y: 1, x2: 0, y2: 0, colorStops: [{ offset: 0, color: "#B7E7D2" }, { offset: 1, color: "#5EC8A5" }] } },
      },
      {
        name: "Financed",
        type: "bar",
        yAxisIndex: 1,
        data: rows.map((row) => row.financedTonnes),
        barWidth: 14,
        itemStyle: { borderRadius: [8, 8, 0, 0], color: { type: "linear", x: 0, y: 1, x2: 0, y2: 0, colorStops: [{ offset: 0, color: "#1D9E75" }, { offset: 1, color: "#146B52" }] } },
      },
    ],
  };
}

export function ComparisonBars({ rows, animate }: { rows: SectorComparison[]; animate: boolean }) {
  return <ChartFrame option={comparisonOption(rows)} height={250} animate={animate} />;
}
