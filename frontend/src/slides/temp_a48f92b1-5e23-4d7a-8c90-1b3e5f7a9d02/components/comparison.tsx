"use client";

import React from "react";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_PARAGRAPH,
} from "../properties";

export interface ComparisonColumn {
  title: string;
  subtitle?: string;
  badge?: string;
  highlighted?: boolean;
  items: string[];
}

export interface ComparisonContent {
  columns: ComparisonColumn[];
  gap?: number;
}

export function ComparisonBlock({
  columns = [],
  gap = DEFAULT_PARAGRAPH.gap.comparisonColumns,
}: ComparisonContent) {
  return (
    <div
      className="w-full h-full grid text-left"
      style={{
        gridTemplateColumns: `repeat(${Math.max(1, columns.length)}, minmax(0, 1fr))`,
        gap,
      }}
    >
      {columns.map((col, idx) => {
        const isFeatured = Boolean(col.highlighted);
        return (
          <div
            key={idx}
            className="flex flex-col overflow-hidden"
            style={{
              padding: DEFAULT_PARAGRAPH.padding.comparison,
              ...(isFeatured
                ? {
                    backgroundColor: DEFAULT_COLORS.darkSurface,
                    color: DEFAULT_COLORS.textInverse,
                    borderTop: `${DEFAULT_BORDERS.card.accentTopWidth}px solid ${DEFAULT_COLORS.accent}`,
                  }
                : {
                    backgroundColor: DEFAULT_COLORS.surface,
                    color: DEFAULT_COLORS.textPrimary,
                    border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.border}`,
                    borderTop: `${DEFAULT_BORDERS.card.accentTopWidth}px solid ${DEFAULT_COLORS.textPrimary}`,
                  }),
            }}
          >
            <div className="flex items-start justify-between gap-3 mb-2">
              <h3
                className="leading-snug"
                style={{
                  fontSize: DEFAULT_FONTS.sizes.comparison.title,
                  fontWeight: DEFAULT_FONTS.weights.bold,
                  color: isFeatured
                    ? DEFAULT_COLORS.textInverse
                    : DEFAULT_COLORS.textPrimary,
                }}
              >
                {col.title}
              </h3>

              {col.badge && (
                <span
                  className="shrink-0 uppercase px-3 py-1"
                  style={{
                    fontSize: DEFAULT_FONTS.sizes.comparison.badge,
                    fontWeight: DEFAULT_FONTS.weights.bold,
                    letterSpacing: DEFAULT_FONTS.letterSpacing.wideLabel,
                    backgroundColor: DEFAULT_COLORS.accent,
                    color: DEFAULT_COLORS.textInverse,
                  }}
                >
                  {col.badge}
                </span>
              )}
            </div>

            {col.subtitle && (
              <p
                className="mb-6"
                style={{
                  fontSize: DEFAULT_FONTS.sizes.comparison.subtitle,
                  color: isFeatured
                    ? DEFAULT_COLORS.textDarkSecondary
                    : DEFAULT_COLORS.textMuted,
                }}
              >
                {col.subtitle}
              </p>
            )}

            <ul className="flex flex-col gap-3.5 mt-2">
              {col.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3.5">
                  <span
                    className="shrink-0 mt-2.5"
                    style={{
                      width: DEFAULT_PARAGRAPH.markers.comparisonBulletSize,
                      height: DEFAULT_PARAGRAPH.markers.comparisonBulletSize,
                      backgroundColor: DEFAULT_COLORS.accent,
                    }}
                  />
                  <span
                    className="leading-relaxed"
                    style={{
                      fontSize: DEFAULT_FONTS.sizes.comparison.item,
                      color: isFeatured
                        ? DEFAULT_COLORS.textDarkHighlight
                        : DEFAULT_COLORS.textSecondary,
                    }}
                  >
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export default ComparisonBlock;
