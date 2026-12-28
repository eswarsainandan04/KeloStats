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

export interface CoverContent {
  title: string;
  companyName?: string;
  author?: string;
  subtitle?: string;
  accentWidth?: number;
  align?: HorizontalAlign;
}

export function CoverBlock({
  title,
  companyName,
  author,
  subtitle,
  accentWidth = DEFAULT_BORDERS.accentBar.coverWidth,
  align = DEFAULT_PARAGRAPH.align,
}: CoverContent) {
  const alignClass =
    align === "center"
      ? "items-center text-center"
      : align === "right"
        ? "items-end text-right"
        : "items-start text-left";

  return (
    <div className={`w-full h-full flex flex-col justify-center ${alignClass}`}>
      <h1
        style={{
          fontSize: DEFAULT_FONTS.sizes.cover.title,
          fontWeight: DEFAULT_FONTS.weights.extrabold,
          letterSpacing: DEFAULT_FONTS.letterSpacing.tightTitle,
          lineHeight: DEFAULT_FONTS.lineHeight.coverTitle,
          color: DEFAULT_COLORS.textPrimary,
        }}
      >
        {title}
      </h1>

      <AccentBar
        width={accentWidth}
        height={DEFAULT_BORDERS.accentBar.coverHeight}
        className="mt-10 mb-11"
      />

      {companyName && (
        <p
          className="leading-snug"
          style={{
            fontSize: DEFAULT_FONTS.sizes.cover.companyName,
            fontWeight: DEFAULT_FONTS.weights.normal,
            color: DEFAULT_COLORS.textSecondary,
            fontFamily: DEFAULT_FONTS.families.serif,
          }}
        >
          {companyName}
        </p>
      )}

      {author && (
        <p
          className="uppercase mt-6"
          style={{
            fontSize: DEFAULT_FONTS.sizes.cover.author,
            fontWeight: DEFAULT_FONTS.weights.bold,
            color: DEFAULT_COLORS.textMuted,
            letterSpacing: DEFAULT_FONTS.letterSpacing.wideAuthor,
          }}
        >
          {author}
        </p>
      )}

      {subtitle && (
        <p
          className="uppercase mt-5"
          style={{
            fontSize: DEFAULT_FONTS.sizes.cover.subtitle,
            fontWeight: DEFAULT_FONTS.weights.normal,
            color: DEFAULT_COLORS.textMuted,
            letterSpacing: DEFAULT_FONTS.letterSpacing.wideSubtitle,
          }}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

export default CoverBlock;
