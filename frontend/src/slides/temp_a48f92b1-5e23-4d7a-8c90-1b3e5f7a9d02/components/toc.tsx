"use client";

import React from "react";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_PARAGRAPH,
} from "../properties";

export interface TocItem {
  number?: string;
  title: string;
  description?: string;
}

export interface TocContent {
  items: TocItem[];
  showDividers?: boolean;
  fontSize?: number;
  rowGap?: number;
  dark?: boolean;
}

export function TableOfContents({
  items = [],
  showDividers = false,
  fontSize = DEFAULT_FONTS.sizes.toc.item,
  rowGap = DEFAULT_PARAGRAPH.gap.tocRow,
  dark = false,
}: TocContent) {
  return (
    <div
      className="w-full h-full flex flex-col justify-start"
      style={{ gap: rowGap }}
    >
      {items.map((item, idx) => {
        const num = item.number ?? `${String(idx + 1).padStart(2, "0")}.`;
        return (
          <div
            key={`${num}-${idx}`}
            className={`flex items-baseline gap-8 ${showDividers ? "pb-6" : ""}`}
            style={{
              borderBottom: showDividers
                ? `${DEFAULT_BORDERS.card.borderWidth}px solid ${
                    dark ? DEFAULT_COLORS.darkDivider : DEFAULT_COLORS.border
                  }`
                : undefined,
            }}
          >
            <span
              className="shrink-0 tabular-nums"
              style={{
                fontSize,
                fontWeight: DEFAULT_FONTS.weights.bold,
                color: DEFAULT_COLORS.accent,
                minWidth: DEFAULT_PARAGRAPH.gap.tocMinNumberWidth,
              }}
            >
              {num}
            </span>
            <div className="flex flex-col gap-1.5 min-w-0">
              <span
                className="leading-snug"
                style={{
                  fontSize,
                  fontWeight: DEFAULT_FONTS.weights.bold,
                  color: dark
                    ? DEFAULT_COLORS.textInverse
                    : DEFAULT_COLORS.textPrimary,
                }}
              >
                {item.title}
              </span>
              {item.description && (
                <span
                  className="leading-relaxed"
                  style={{
                    fontSize: Math.max(
                      DEFAULT_FONTS.sizes.toc.minDescription,
                      Math.round(
                        fontSize * DEFAULT_FONTS.sizes.toc.descriptionRatio
                      )
                    ),
                    fontWeight: DEFAULT_FONTS.weights.normal,
                    color: dark
                      ? DEFAULT_COLORS.textDarkSecondary
                      : DEFAULT_COLORS.textSecondary,
                  }}
                >
                  {item.description}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default TableOfContents;
