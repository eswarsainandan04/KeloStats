"use client";

import React, { useEffect, useRef } from "react";
import { Chart } from "chart.js";
import {
  ensureChartRegistered,
  formatMetricValue,
  getSeriesColor,
} from "./chart_utils";
import {
  DEFAULT_BORDERS,
  DEFAULT_CHART,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
} from "../properties";

export interface BarDataset {
  label: string;
  data: number[];
  color?: string;
}

export interface BarChartContent {
  title?: string;
  subtitle?: string;
  labels?: string[];
  datasets?: BarDataset[];
  /** Optional raw object rows mapped via xKey / yKey (for direct SQL injection) */
  data?: Array<Record<string, any>>;
  xKey?: string;
  yKey?: string;
  horizontal?: boolean;
  stacked?: boolean;
  showValues?: boolean;
  showLegend?: boolean;
  valuePrefix?: string;
  valueSuffix?: string;
  colors?: string[];
  bordered?: boolean;
}

export function BarChart({
  title,
  subtitle,
  labels,
  datasets,
  data,
  xKey,
  yKey,
  horizontal = DEFAULT_CHART.bar.horizontal,
  stacked = DEFAULT_CHART.bar.stacked,
  showValues = DEFAULT_CHART.bar.showValues,
  showLegend,
  valuePrefix = "",
  valueSuffix = "",
  colors,
  bordered = DEFAULT_CHART.bordered,
}: BarChartContent) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  const resolvedLabels: string[] =
    labels ??
    (data && xKey ? data.map((row) => String(row[xKey] ?? "")) : []);

  const resolvedDatasets: BarDataset[] =
    datasets && datasets.length > 0
      ? datasets
      : data && yKey
        ? [
            {
              label: yKey,
              data: data.map((row) => Number(row[yKey] ?? 0)),
              color: DEFAULT_COLORS.accent,
            },
          ]
        : [];

  const displayLegend = showLegend ?? resolvedDatasets.length > 1;

  useEffect(() => {
    ensureChartRegistered();
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const useSingleColorPerBar = resolvedDatasets.length === 1;

    chartRef.current = new Chart(canvas, {
      type: "bar",
      data: {
        labels: resolvedLabels,
        datasets: resolvedDatasets.map((ds, i) => ({
          label: ds.label,
          data: ds.data,
          backgroundColor: useSingleColorPerBar
            ? ds.data.map((_, idx) =>
                idx === 0
                  ? ds.color ?? getSeriesColor(0, colors)
                  : getSeriesColor(idx, colors)
              )
            : ds.color ?? getSeriesColor(i, colors),
          borderRadius: DEFAULT_CHART.bar.borderRadius,
          borderSkipped: false,
          maxBarThickness: horizontal
            ? DEFAULT_CHART.bar.maxBarThicknessHorizontal
            : DEFAULT_CHART.bar.maxBarThicknessVertical,
        })),
      },
      options: {
        indexAxis: horizontal ? "y" : "x",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: DEFAULT_CHART.common.animationDuration },
        layout: {
          padding: {
            top: showValues
              ? DEFAULT_CHART.bar.paddingTopWithValues
              : DEFAULT_CHART.bar.paddingTopDefault,
            right: horizontal
              ? DEFAULT_CHART.bar.paddingRightHorizontal
              : DEFAULT_CHART.bar.paddingRightDefault,
          },
        },
        plugins: {
          legend: {
            display: displayLegend,
            position: DEFAULT_CHART.common.legendPosition,
            align: DEFAULT_CHART.common.legendAlign,
            labels: {
              boxWidth: DEFAULT_CHART.bar.legendBoxWidth,
              boxHeight: DEFAULT_CHART.bar.legendBoxHeight,
              color: DEFAULT_CHART.common.legendTextColor,
              font: {
                family: DEFAULT_FONTS.families.sans,
                size: DEFAULT_CHART.common.sizes.legend,
                weight: "bold",
              },
            },
          },
          tooltip: {
            backgroundColor: DEFAULT_CHART.common.tooltipBg,
            titleFont: {
              family: DEFAULT_FONTS.families.sans,
              size: DEFAULT_CHART.common.sizes.tooltip,
            },
            bodyFont: {
              family: DEFAULT_FONTS.families.sans,
              size: DEFAULT_CHART.common.sizes.tooltip,
            },
            callbacks: {
              label: (ctx) => {
                const raw = Number(ctx.raw ?? 0);
                return `${ctx.dataset.label}: ${formatMetricValue(
                  raw,
                  valuePrefix,
                  valueSuffix
                )}`;
              },
            },
          },
          datalabels: {
            display: showValues && !stacked,
            anchor: "end",
            align: "end",
            offset: DEFAULT_CHART.bar.datalabelOffset,
            color: DEFAULT_CHART.common.datalabelColor,
            font: {
              family: DEFAULT_FONTS.families.sans,
              size: DEFAULT_CHART.common.sizes.datalabel,
              weight: "bold",
            },
            formatter: (val: number) =>
              formatMetricValue(Number(val), valuePrefix, valueSuffix),
          },
        },
        scales: {
          x: {
            stacked,
            grid: {
              display: horizontal,
              color: DEFAULT_CHART.common.gridColor,
            },
            ticks: {
              color: DEFAULT_CHART.common.tickColor,
              font: {
                family: DEFAULT_FONTS.families.sans,
                size: DEFAULT_CHART.common.sizes.axisTick,
              },
              ...(horizontal
                ? {
                    callback: (val: string | number) =>
                      formatMetricValue(Number(val), valuePrefix, valueSuffix),
                  }
                : {}),
            },
            border: { color: DEFAULT_CHART.common.axisBorderColor },
          },
          y: {
            stacked,
            beginAtZero: true,
            grid: {
              display: !horizontal,
              color: DEFAULT_CHART.common.gridColor,
            },
            ticks: {
              color: DEFAULT_CHART.common.tickColor,
              font: {
                family: DEFAULT_FONTS.families.sans,
                size: DEFAULT_CHART.common.sizes.axisTick,
              },
              ...(!horizontal
                ? {
                    callback: (val: string | number) =>
                      formatMetricValue(Number(val), valuePrefix, valueSuffix),
                  }
                : {}),
            },
            border: { display: false },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [
    JSON.stringify(resolvedLabels),
    JSON.stringify(resolvedDatasets),
    horizontal,
    stacked,
    showValues,
    displayLegend,
    valuePrefix,
    valueSuffix,
  ]);

  return (
    <div
      className="w-full h-full flex flex-col text-left overflow-hidden"
      style={
        bordered
          ? {
              backgroundColor: DEFAULT_CHART.card.backgroundColor,
              border: `${DEFAULT_CHART.card.borderWidth}px solid ${DEFAULT_CHART.card.borderColor}`,
              padding: DEFAULT_CHART.card.padding,
              boxShadow: DEFAULT_CHART.card.boxShadow,
            }
          : undefined
      }
    >
      {(title || subtitle) && (
        <div className="mb-4 shrink-0">
          {title && (
            <div className="flex items-center gap-3">
              <div
                style={{
                  width: DEFAULT_BORDERS.accentBar.chartTitleBarWidth,
                  height: DEFAULT_BORDERS.accentBar.chartTitleBarHeight,
                  backgroundColor: DEFAULT_COLORS.accent,
                }}
              />
              <h3
                style={{
                  fontSize: DEFAULT_CHART.common.sizes.title,
                  fontWeight: DEFAULT_FONTS.weights.bold,
                  color: DEFAULT_COLORS.textPrimary,
                }}
              >
                {title}
              </h3>
            </div>
          )}
          {subtitle && (
            <p
              className="mt-1 ml-5"
              style={{
                fontSize: DEFAULT_CHART.common.sizes.subtitle,
                color: DEFAULT_COLORS.textMuted,
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
      )}

      <div className="relative flex-1 min-h-0 w-full">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}

export default BarChart;
