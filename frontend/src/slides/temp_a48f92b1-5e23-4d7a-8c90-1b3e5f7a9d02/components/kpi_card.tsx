"use client";

import React from "react";
import { DEFAULT_BORDERS, DEFAULT_COLORS, DEFAULT_FONTS, DEFAULT_PARAGRAPH } from "../properties";

export interface KpiCardContent {
  label: string;
  value: string | number;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
  subtext?: string;
  prefix?: string;
  suffix?: string;
  variant?: "accent_top" | "accent_left" | "minimal" | "dark" | "tinted";
}

export function KpiCard({
  label,
  value,
  trend,
  trendDirection = "neutral",
  subtext,
  prefix = "",
  suffix = "",
  variant = "accent_top",
}: KpiCardContent) {
  const isDark = variant === "dark";

  const containerStyle: React.CSSProperties =
    variant === "dark"
      ? {
          backgroundColor: DEFAULT_COLORS.darkSurface,
          border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.darkBorder}`,
          color: DEFAULT_COLORS.textInverse,
          padding: DEFAULT_PARAGRAPH.padding.kpiCard,
        }
      : variant === "tinted"
        ? {
            backgroundColor: DEFAULT_COLORS.surfaceAlt,
            border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.tintedBorder}`,
            color: DEFAULT_COLORS.textPrimary,
            padding: DEFAULT_PARAGRAPH.padding.kpiCard,
          }
        : variant === "accent_left"
          ? {
              backgroundColor: DEFAULT_COLORS.surface,
              border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.border}`,
              borderLeft: `${DEFAULT_BORDERS.card.accentLeftWidth}px solid ${DEFAULT_COLORS.accent}`,
              color: DEFAULT_COLORS.textPrimary,
              padding: DEFAULT_PARAGRAPH.padding.kpiCard,
            }
          : variant === "minimal"
            ? {
                backgroundColor: "transparent",
                borderTop: `${DEFAULT_BORDERS.card.accentTopMinimalWidth}px solid ${DEFAULT_COLORS.accent}`,
                paddingTop: 24,
                paddingLeft: 8,
                paddingRight: 8,
              }
            : {
                backgroundColor: DEFAULT_COLORS.background,
                border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.border}`,
                borderTop: `${DEFAULT_BORDERS.card.accentTopWidth}px solid ${DEFAULT_COLORS.accent}`,
                color: DEFAULT_COLORS.textPrimary,
                padding: DEFAULT_PARAGRAPH.padding.kpiCard,
                boxShadow: DEFAULT_BORDERS.card.shadow,
              };

  const trendColors =
    trendDirection === "up"
      ? { bg: DEFAULT_COLORS.positiveBg, text: DEFAULT_COLORS.positive, arrow: "▲" }
      : trendDirection === "down"
        ? { bg: DEFAULT_COLORS.negativeBg, text: DEFAULT_COLORS.negative, arrow: "▼" }
        : {
            bg: isDark ? DEFAULT_COLORS.darkBadgeSoft : DEFAULT_COLORS.accentSoft,
            text: isDark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.accent,
            arrow: "•",
          };

  return (
    <div
      className="w-full h-full flex flex-col justify-between text-left overflow-hidden"
      style={containerStyle}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className="uppercase truncate"
          style={{
            fontSize: DEFAULT_FONTS.sizes.kpi_card.label,
            fontWeight: DEFAULT_FONTS.weights.bold,
            letterSpacing: DEFAULT_FONTS.letterSpacing.wideLabel,
            color: isDark ? DEFAULT_COLORS.textDarkMuted : DEFAULT_COLORS.textMuted,
          }}
        >
          {label}
        </span>

        {trend && (
          <span
            className="shrink-0 px-3 py-1 rounded-sm flex items-center gap-1.5"
            style={{
              fontSize: DEFAULT_FONTS.sizes.kpi_card.trend,
              fontWeight: DEFAULT_FONTS.weights.bold,
              backgroundColor: trendColors.bg,
              color: trendColors.text,
            }}
          >
            <span style={{ fontSize: DEFAULT_FONTS.sizes.kpi_card.trendArrow }}>
              {trendColors.arrow}
            </span>
            {trend}
          </span>
        )}
      </div>

      <div
        className="leading-none my-4 tabular-nums"
        style={{
          fontSize: DEFAULT_FONTS.sizes.kpi_card.value,
          fontWeight: DEFAULT_FONTS.weights.extrabold,
          letterSpacing: DEFAULT_FONTS.letterSpacing.tightKpi,
          color: isDark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary,
        }}
      >
        {prefix}
        {value}
        {suffix}
      </div>

      {subtext ? (
        <p
          className="truncate"
          style={{
            fontSize: DEFAULT_FONTS.sizes.kpi_card.subtext,
            fontWeight: DEFAULT_FONTS.weights.normal,
            color: isDark
              ? DEFAULT_COLORS.textDarkSecondary
              : DEFAULT_COLORS.textSecondary,
          }}
        >
          {subtext}
        </p>
      ) : (
        <div />
      )}
    </div>
  );
}

export default KpiCard;
