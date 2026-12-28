"use client";

import React from "react";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_PARAGRAPH,
} from "../properties";

export interface ProgressBarItem {
  label: string;
  value: number;
  max?: number;
  displayValue?: string;
  color?: string;
}

export interface ProgressBarsContent {
  title?: string;
  items: ProgressBarItem[];
  bordered?: boolean;
}

export function ProgressBars({
  title,
  items = [],
  bordered = true,
}: ProgressBarsContent) {
  return (
    <div
      className="w-full h-full flex flex-col justify-start text-left overflow-hidden"
      style={
        bordered
          ? {
              backgroundColor: DEFAULT_COLORS.background,
              border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.border}`,
              padding: DEFAULT_PARAGRAPH.padding.progressCard,
              boxShadow: DEFAULT_BORDERS.card.shadow,
            }
          : undefined
      }
    >
      {title && (
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <div
            style={{
              width: DEFAULT_BORDERS.accentBar.chartTitleBarWidth,
              height: DEFAULT_BORDERS.accentBar.chartTitleBarHeight,
              backgroundColor: DEFAULT_COLORS.accent,
            }}
          />
          <h3
            style={{
              fontSize: DEFAULT_FONTS.sizes.progress_bars.title,
              fontWeight: DEFAULT_FONTS.weights.bold,
              color: DEFAULT_COLORS.textPrimary,
            }}
          >
            {title}
          </h3>
        </div>
      )}

      <div className="flex flex-col" style={{ gap: DEFAULT_PARAGRAPH.gap.progressItems }}>
        {items.map((item, idx) => {
          const maxVal = item.max && item.max > 0 ? item.max : 100;
          const pct = Math.min(100, Math.max(0, (item.value / maxVal) * 100));
          const barColor =
            item.color ??
            (idx === 0
              ? DEFAULT_COLORS.accent
              : DEFAULT_COLORS.chartPalette[
                  idx % DEFAULT_COLORS.chartPalette.length
                ]);

          return (
            <div key={idx} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-4">
                <span
                  className="truncate"
                  style={{
                    fontSize: DEFAULT_FONTS.sizes.progress_bars.label,
                    fontWeight: DEFAULT_FONTS.weights.semibold,
                    color: DEFAULT_COLORS.textPrimary,
                  }}
                >
                  {item.label}
                </span>
                <span
                  className="tabular-nums shrink-0"
                  style={{
                    fontSize: DEFAULT_FONTS.sizes.progress_bars.value,
                    fontWeight: DEFAULT_FONTS.weights.bold,
                    color: barColor,
                  }}
                >
                  {item.displayValue ?? `${pct.toFixed(0)}%`}
                </span>
              </div>

              <div
                className="w-full overflow-hidden"
                style={{
                  height: DEFAULT_BORDERS.progressBar.height,
                  backgroundColor: DEFAULT_COLORS.surface,
                  border: `${DEFAULT_BORDERS.progressBar.borderWidth}px solid ${DEFAULT_COLORS.border}`,
                }}
              >
                <div
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ProgressBars;
