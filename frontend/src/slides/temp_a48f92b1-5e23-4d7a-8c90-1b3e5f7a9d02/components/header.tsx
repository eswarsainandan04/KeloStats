"use client";

import React from "react";
import { AccentBar } from "./layout";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_PARAGRAPH,
} from "../properties";
import { HorizontalAlign } from "../types";

export interface HeaderContent {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  showAccentBar?: boolean;
  accentWidth?: number;
  titleSize?: number;
  dark?: boolean;
  align?: HorizontalAlign;
}

export function SlideHeader({
  title,
  eyebrow,
  subtitle,
  showAccentBar = true,
  accentWidth = DEFAULT_BORDERS.accentBar.headerWidth,
  titleSize = DEFAULT_FONTS.sizes.header.title,
  dark = false,
  align = DEFAULT_PARAGRAPH.align,
}: HeaderContent) {
  const alignClass =
    align === "center"
      ? "items-center text-center"
      : align === "right"
        ? "items-end text-right"
        : "items-start text-left";

  return (
    <div className={`w-full h-full flex flex-col justify-start ${alignClass}`}>
      {eyebrow && (
        <span
          className="uppercase mb-2"
          style={{
            fontSize: DEFAULT_FONTS.sizes.header.eyebrow,
            fontWeight: DEFAULT_FONTS.weights.bold,
            color: DEFAULT_COLORS.accent,
            letterSpacing: DEFAULT_FONTS.letterSpacing.wideHeaderEyebrow,
          }}
        >
          {eyebrow}
        </span>
      )}

      <h2
        style={{
          fontSize: titleSize,
          fontWeight: DEFAULT_FONTS.weights.bold,
          lineHeight: DEFAULT_FONTS.lineHeight.heading,
          letterSpacing: DEFAULT_FONTS.letterSpacing.tightHeader,
          color: dark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary,
        }}
      >
        {title}
      </h2>

      {showAccentBar && (
        <AccentBar
          width={accentWidth}
          height={DEFAULT_BORDERS.accentBar.headerHeight}
          className="mt-5"
        />
      )}

      {subtitle && (
        <p
          className="mt-4 leading-relaxed"
          style={{
            fontSize: DEFAULT_FONTS.sizes.header.subtitle,
            color: dark
              ? DEFAULT_COLORS.textDarkSecondary
              : DEFAULT_COLORS.textSecondary,
          }}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

export default SlideHeader;
