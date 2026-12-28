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

export interface LineDataset {
  label: string;
  data: number[];
  color?: string;
  fill?: boolean;
}

export interface LineChartContent {
  title?: string;
  subtitle?: string;
  labels?: string[];
  datasets?: LineDataset[];
  data?: Array<Record<string, any>>;
  xKey?: string;
  yKey?: string;
  smooth?: boolean;
  area?: boolean;
  showValues?: boolean;
  showLegend?: boolean;
  valuePrefix?: string;
  valueSuffix?: string;
  colors?: string[];
  bordered?: boolean;
}

export function LineChart({
  title,
  subtitle,
  labels,
  datasets,
  data,
  xKey,
  yKey,
  smooth = DEFAULT_CHART.line.smooth,
  area = DEFAULT_CHART.line.area,
  showValues = DEFAULT_CHART.line.showValues,
  showLegend,
  valuePrefix = "",
  valueSuffix = "",
  colors,
  bordered = DEFAULT_CHART.bordered,
}: LineChartContent) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  const resolvedLabels: string[] =
    labels ??
    (data && xKey ? data.map((row) => String(row[xKey] ?? "")) : []);

  const resolvedDatasets: LineDataset[] =
    datasets && datasets.length > 0
      ? datasets
      : data && yKey
        ? [
            {
              label: yKey,
              data: data.map((row) => Number(row[yKey] ?? 0)),
              color: DEFAULT_COLORS.accent,
              fill: area,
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

    const ctx2d = canvas.getContext("2d");

    chartRef.current = new Chart(canvas, {
      type: "line",
      data: {
        labels: resolvedLabels,
        datasets: resolvedDatasets.map((ds, i) => {
          const lineColor = ds.color ?? getSeriesColor(i, colors);
          const shouldFill = ds.fill ?? area;

          let bgFill: string | CanvasGradient = "transparent";
          if (shouldFill && ctx2d) {
            const grad = ctx2d.createLinearGradient(
              0,
              0,
              0,
              DEFAULT_CHART.line.gradientHeight
            );
            grad.addColorStop(0, `${lineColor}${DEFAULT_CHART.line.gradientTopAlpha}`);
            grad.addColorStop(1, `${lineColor}${DEFAULT_CHART.line.gradientBottomAlpha}`);
            bgFill = grad;
          }

          return {
            label: ds.label,
            data: ds.data,
            borderColor: lineColor,
            backgroundColor: bgFill,
            fill: shouldFill,
            borderWidth: DEFAULT_CHART.line.borderWidth,
            tension: smooth
              ? DEFAULT_CHART.line.tensionSmooth
              : DEFAULT_CHART.line.tensionSharp,
            pointRadius: DEFAULT_CHART.line.pointRadius,
            pointHoverRadius: DEFAULT_CHART.line.pointHoverRadius,
            pointBackgroundColor: DEFAULT_CHART.line.pointBackgroundColor,
            pointBorderColor: lineColor,
            pointBorderWidth: DEFAULT_CHART.line.pointBorderWidth,
          };
        }),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: DEFAULT_CHART.common.animationDuration },
        layout: {
          padding: {
            top: showValues
              ? DEFAULT_CHART.line.paddingTopWithValues
              : DEFAULT_CHART.line.paddingTopDefault,
            right: DEFAULT_CHART.line.paddingRightDefault,
          },
        },
        plugins: {
          legend: {
            display: displayLegend,
            position: DEFAULT_CHART.common.legendPosition,
            align: DEFAULT_CHART.common.legendAlign,
            labels: {
              boxWidth: DEFAULT_CHART.line.legendBoxWidth,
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
            callbacks: {
              label: (ctx) =>
                `${ctx.dataset.label}: ${formatMetricValue(
                  Number(ctx.raw ?? 0),
                  valuePrefix,
                  valueSuffix
                )}`,
            },
          },
          datalabels: {
            display: showValues,
            align: "top",
            offset: DEFAULT_CHART.line.datalabelOffset,
            color: DEFAULT_CHART.common.datalabelColor,
            font: {
              family: DEFAULT_FONTS.families.sans,
              size: DEFAULT_CHART.common.sizes.lineDatalabel,
              weight: "bold",
            },
            formatter: (val: number) =>
              formatMetricValue(Number(val), valuePrefix, valueSuffix),
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: DEFAULT_CHART.common.tickColor,
              font: {
                family: DEFAULT_FONTS.families.sans,
                size: DEFAULT_CHART.common.sizes.axisTick,
              },
            },
            border: { color: DEFAULT_CHART.common.axisBorderColor },
          },
          y: {
            beginAtZero: true,
            grid: { color: DEFAULT_CHART.common.gridColor },
            ticks: {
              color: DEFAULT_CHART.common.tickColor,
              font: {
                family: DEFAULT_FONTS.families.sans,
                size: DEFAULT_CHART.common.sizes.axisTick,
              },
              callback: (val) =>
                formatMetricValue(Number(val), valuePrefix, valueSuffix),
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
    smooth,
    area,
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

export default LineChart;
