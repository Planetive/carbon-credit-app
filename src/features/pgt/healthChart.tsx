import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { PieChart } from "echarts/charts";
import { TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([PieChart, TooltipComponent, CanvasRenderer]);

export type StatusSlice = { name: string; value: number; color: string };

export function StatusDonut({ slices, total, caption = "Assessments" }: { slices: StatusSlice[]; total: number; caption?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const plotted = slices.filter((slice) => slice.value > 0);
  const signature = plotted.map((slice) => `${slice.name}:${slice.value}:${slice.color}`).join("|");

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
    chart.current?.setOption({
      animation: false,
      tooltip: {
        trigger: "item",
        backgroundColor: "#102C28",
        borderWidth: 0,
        textStyle: { color: "#F4FBF7", fontSize: 12 },
        extraCssText: "border-radius:8px;padding:8px 10px;",
      },
      series: [{
        type: "pie",
        radius: ["62%", "86%"],
        center: ["50%", "50%"],
        label: { show: false },
        data: plotted.map((slice) => ({
          name: slice.name,
          value: slice.value,
          itemStyle: { color: slice.color },
        })),
      }],
    }, true);
  }, [signature]);

  return (
    <div className="relative h-[140px] w-[140px] shrink-0" role="img" aria-label={`${total} assessments on this page`}>
      <div ref={ref} className="h-full w-full" />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[28px] font-bold leading-none tabular-nums tracking-[-0.03em] text-[#10221C]">{total}</span>
        <span className="mt-1 text-[13px] font-medium text-[#64748B]">{caption}</span>
      </div>
    </div>
  );
}
