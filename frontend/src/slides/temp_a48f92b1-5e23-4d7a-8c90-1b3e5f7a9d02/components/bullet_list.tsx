"use client";

import React from "react";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_PARAGRAPH,
} from "../properties";

export interface BulletItem {
  label?: string;
  text: string;
}

export interface BulletListContent {
  title?: string;
  items: Array<string | BulletItem>;
  marker?: "square" | "dot" | "number" | "bar";
  fontSize?: number;
  dark?: boolean;
}

export function BulletList({
  title,
  items = [],
  marker = DEFAULT_PARAGRAPH.markers.bullet,
  fontSize = DEFAULT_FONTS.sizes.bullet_list.body,
  dark = false,
}: BulletListContent) {
  return (
    <div className="w-full h-full flex flex-col justify-start text-left">
      {title && (
        <div className="mb-5">
          <h3
            style={{
              fontSize: Math.round(
                fontSize * DEFAULT_FONTS.sizes.bullet_list.titleRatio
              ),
              fontWeight: DEFAULT_FONTS.weights.bold,
              color: dark
                ? DEFAULT_COLORS.textInverse
                : DEFAULT_COLORS.textPrimary,
            }}
          >
            {title}
          </h3>
          <div
            className="mt-2.5"
            style={{
              width: DEFAULT_BORDERS.accentBar.sectionUnderlineWidth,
              height: DEFAULT_BORDERS.accentBar.sectionUnderlineHeight,
              backgroundColor: DEFAULT_COLORS.accent,
            }}
          />
        </div>
      )}

      <ul className="flex flex-col" style={{ gap: DEFAULT_PARAGRAPH.gap.bulletItems }}>
        {items.map((raw, idx) => {
          const item: BulletItem =
            typeof raw === "string" ? { text: raw } : raw;

          return (
            <li key={idx} className="flex items-start gap-4">
              {marker === "number" ? (
                <span
                  className="shrink-0 tabular-nums mt-0.5"
                  style={{
                    fontSize,
                    fontWeight: DEFAULT_FONTS.weights.bold,
                    color: DEFAULT_COLORS.accent,
                    minWidth: DEFAULT_PARAGRAPH.gap.bulletMinNumberWidth,
                  }}
                >
                  {String(idx + 1).padStart(2, "0")}.
                </span>
              ) : marker === "bar" ? (
                <span
                  className="shrink-0 mt-2.5"
                  style={{
                    width: DEFAULT_BORDERS.accentBar.bulletBarWidth,
                    height: DEFAULT_BORDERS.accentBar.bulletBarHeight,
                    backgroundColor: DEFAULT_COLORS.accent,
                  }}
                />
              ) : marker === "dot" ? (
                <span
                  className="shrink-0 rounded-full mt-3"
                  style={{
                    width: DEFAULT_PARAGRAPH.markers.dotSize,
                    height: DEFAULT_PARAGRAPH.markers.dotSize,
                    backgroundColor: DEFAULT_COLORS.accent,
                  }}
                />
              ) : (
                <span
                  className="shrink-0 mt-3"
                  style={{
                    width: DEFAULT_PARAGRAPH.markers.squareSize,
                    height: DEFAULT_PARAGRAPH.markers.squareSize,
                    backgroundColor: DEFAULT_COLORS.accent,
                  }}
                />
              )}

              <p
                className="leading-relaxed min-w-0"
                style={{
                  fontSize,
                  color: dark
                    ? DEFAULT_COLORS.textDarkLight
                    : DEFAULT_COLORS.textSecondary,
                }}
              >
                {item.label && (
                  <strong
                    className="mr-1.5"
                    style={{
                      fontWeight: DEFAULT_FONTS.weights.bold,
                      color: dark
                        ? DEFAULT_COLORS.textInverse
                        : DEFAULT_COLORS.textPrimary,
                    }}
                  >
                    {item.label}:
                  </strong>
                )}
                {item.text}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default BulletList;
