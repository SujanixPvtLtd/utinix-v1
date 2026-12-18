import { Box, Stack, Typography } from "@mui/material";
import ReactECharts from "echarts-for-react";
import { useMemo } from "react";
import type { ChartBlockData } from "./types";

const palette = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

function resolveCssVar(name: string): string {
  if (typeof window === "undefined") return "#A63A3A";
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || "#A63A3A";
}

function paletteColors(): string[] {
  return palette.map((p) => resolveCssVar(p.replace("var(", "").replace(")", "")));
}

const ChartBlock = ({ block }: { block: ChartBlockData }): JSX.Element => {
  const option = useMemo(() => {
    const colors = paletteColors();
    const base = {
      backgroundColor: "transparent",
      grid: { top: 30, right: 20, bottom: 56, left: 50 },
      tooltip: { trigger: block.chartType === "donut" ? "item" : "axis" },
      legend: { bottom: 0, textStyle: { color: "#5E5A5A" } },
    } as Record<string, unknown>;
    if (block.chartType === "donut" && block.items) {
      return {
        ...base,
        series: [
          {
            name: block.title,
            type: "pie",
            radius: ["46%", "72%"],
            data: block.items.map((it, i) => ({
              name: it.name,
              value: it.value,
              itemStyle: { color: it.color ?? colors[i % colors.length] },
            })),
            label: { show: false },
          },
        ],
      };
    }
    if (block.chartType === "hbar" && block.items) {
      return {
        ...base,
        grid: { top: 10, right: 20, bottom: 20, left: 110 },
        xAxis: { type: "value" },
        yAxis: { type: "category", data: block.items.map((it) => it.name).reverse() },
        series: [
          {
            type: "bar",
            data: block.items.map((it, i) => ({ value: it.value, itemStyle: { color: it.color ?? colors[i % colors.length] } })).reverse(),
            barMaxWidth: 20,
          },
        ],
      };
    }
    // bar + line share axis setup
    const series = (block.series ?? []).map((s, i) => ({
      name: s.name,
      type: block.chartType === "stack" ? "bar" : block.chartType,
      ...(block.chartType === "stack" ? { stack: "total" } : {}),
      data: s.values,
      smooth: true,
      itemStyle: { color: s.color ?? colors[i % colors.length] },
      lineStyle: s.dashed ? { type: "dashed" } : undefined,
    }));
    return {
      ...base,
      xAxis: { type: "category", data: block.labels ?? [], boundaryGap: block.chartType === "bar" },
      yAxis: { type: "value", name: block.unit },
      series,
    };
  }, [block]);

  return (
    <Box sx={{ border: "1px solid var(--color-line)", borderRadius: 2, p: 1.5, background: "var(--color-surface)" }}>
      <Stack spacing={0.25} sx={{ mb: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {block.title}
        </Typography>
        {block.sub ? (
          <Typography variant="caption" color="text.secondary">
            {block.sub}
          </Typography>
        ) : null}
      </Stack>
      <ReactECharts option={option} style={{ height: 280 }} notMerge opts={{ renderer: "svg" }} />
      {block.target != null ? (
        <Typography variant="caption" color="text.secondary">
          Target: {block.target}
          {block.targetLabel ? ` (${block.targetLabel})` : ""}
        </Typography>
      ) : null}
    </Box>
  );
};

export default ChartBlock;
