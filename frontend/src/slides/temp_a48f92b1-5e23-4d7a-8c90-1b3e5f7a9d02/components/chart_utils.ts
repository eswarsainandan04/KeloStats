"use client";

import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { DEFAULT_CHART } from "../properties";

let registered = false;

export function ensureChartRegistered() {
  if (registered) return;
  ChartJS.register(
    BarController,
    LineController,
    PieController,
    DoughnutController,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler,
    ChartDataLabels
  );
  registered = true;
}

export function getSeriesColor(index: number, customColors?: string[]): string {
  const palette =
    customColors && customColors.length > 0
      ? customColors
      : DEFAULT_CHART.palette;
  return palette[index % palette.length];
}

export function formatMetricValue(
  value: number,
  prefix = "",
  suffix = ""
): string {
  if (Math.abs(value) >= 1_000_000) {
    return `${prefix}${(value / 1_000_000).toFixed(1)}M${suffix}`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${prefix}${(value / 1_000).toFixed(1)}K${suffix}`;
  }
  return `${prefix}${value.toLocaleString()}${suffix}`;
}
