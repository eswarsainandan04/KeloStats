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

export interface PieChartContent {
  title?: string;
  subtitle?: string;
  labels?: string[];
  values?: number[];
  data?: Array<Record<string, any>>;
  nameKey?: string;
  valueKey?: string;
  doughnut?: boolean;
  centerLabel?: string;
  centerValue?: string;
  showPercentages?: boolean;
  valuePrefix?: string;
  valueSuffix?: string;
  colors?: string[];
  bordered?: boolean;
}

export function PieChart({
  title,
  subtitle,
  labels,
  values,
  data,
  nameKey,
  valueKey,
  doughnut = DEFAULT_CHART.pie.doughnut,
  centerLabel,
  centerValue,
  showPercentages = DEFAULT_CHART.pie.showPercentages,
  valuePrefix = "",
  valueSuffix = "",
  colors,
  bordered = DEFAULT_CHART.bordered,
}: PieChartContent) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  const resolvedLabels: string[] =
    labels ??
    (data && nameKey ? data.map((row) => String(row[nameKey] ?? "")) : []);

  const resolvedValues: number[] =
    values ??
    (data && valueKey ? data.map((row) => Number(row[valueKey] ?? 0)) : []);

  const total = resolvedValues.reduce((sum, v) => sum + (Number(v) || 0), 0);

  useEffect(() => {
    ensureChartRegistered();
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvas, {
      type: doughnut ? "doughnut" : "pie",
      data: {
        labels: resolvedLabels,
        datasets: [
          {
            data: resolvedValues,
            backgroundColor: resolvedValues.map((_, i) =>
              getSeriesColor(i, colors)
            ),
            borderColor: DEFAULT_CHART.pie.borderColor,
            borderWidth: DEFAULT_CHART.pie.borderWidth,
            hoverOffset: DEFAULT_CHART.pie.hoverOffset,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: doughnut ? DEFAULT_CHART.pie.cutout : 0,
        animation: { duration: DEFAULT_CHART.common.animationDuration },
        plugins: {
          legend: {
            display: true,
            position: DEFAULT_CHART.pie.legendPosition,
            labels: {
              boxWidth: DEFAULT_CHART.pie.legendBoxSize,
              boxHeight: DEFAULT_CHART.pie.legendBoxSize,
              padding: DEFAULT_CHART.pie.legendPadding,
              color: DEFAULT_CHART.common.legendTextColor,
              font: {
                family: DEFAULT_FONTS.families.sans,
                size: DEFAULT_CHART.common.sizes.pieLegend,
                weight: "bold",
              },
            },
          },
          tooltip: {
            backgroundColor: DEFAULT_CHART.common.tooltipBg,
            callbacks: {
              label: (ctx) => {
                const raw = Number(ctx.raw ?? 0);
                const pct = total > 0 ? ((raw / total) * 100).toFixed(1) : "0";
                return `${ctx.label}: ${formatMetricValue(
                  raw,
                  valuePrefix,
                  valueSuffix
                )} (${pct}%)`;
              },
            },
          },
          datalabels: {
            display: showPercentages,
            color: DEFAULT_CHART.pie.datalabelColor,
            font: {
              family: DEFAULT_FONTS.families.sans,
              size: DEFAULT_CHART.common.sizes.datalabel,
              weight: "bold",
            },
            formatter: (val: number) => {
              if (!total) return "";
              const pct = (Number(val) / total) * 100;
              return pct >= DEFAULT_CHART.pie.minPercentLabel
                ? `${pct.toFixed(0)}%`
                : "";
            },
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
    JSON.stringify(resolvedValues),
    doughnut,
    showPercentages,
    valuePrefix,
    valueSuffix,
    total,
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
        {doughnut && (centerValue || centerLabel) && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex flex-col items-center justify-center w-[55%]">
            {centerValue && (
              <span
                className="leading-none"
                style={{
                  fontSize: DEFAULT_CHART.common.sizes.centerValue,
                  fontWeight: DEFAULT_FONTS.weights.extrabold,
                  color: DEFAULT_COLORS.textPrimary,
                }}
              >
                {centerValue}
              </span>
            )}
            {centerLabel && (
              <span
                className="uppercase mt-1"
                style={{
                  fontSize: DEFAULT_CHART.common.sizes.centerLabel,
                  fontWeight: DEFAULT_FONTS.weights.bold,
                  letterSpacing: DEFAULT_FONTS.letterSpacing.wideLabel,
                  color: DEFAULT_COLORS.textMuted,
                }}
              >
                {centerLabel}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default PieChart;
