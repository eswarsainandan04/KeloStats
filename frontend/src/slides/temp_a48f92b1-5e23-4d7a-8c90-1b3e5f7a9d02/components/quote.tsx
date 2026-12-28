"use client";

import React from "react";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_PARAGRAPH,
} from "../properties";

export interface QuoteContent {
  quote: string;
  author?: string;
  role?: string;
  variant?: "accent_left" | "centered" | "dark";
}

export function QuoteBlock({
  quote,
  author,
  role,
  variant = "accent_left",
}: QuoteContent) {
  const isDark = variant === "dark";
  const isCentered = variant === "centered";

  const containerStyle: React.CSSProperties = isCentered
    ? {
        paddingLeft: DEFAULT_PARAGRAPH.padding.quoteCenteredX,
        paddingRight: DEFAULT_PARAGRAPH.padding.quoteCenteredX,
      }
    : isDark
      ? {
          backgroundColor: DEFAULT_COLORS.darkSurface,
          padding: DEFAULT_PARAGRAPH.padding.quoteDark,
          borderTop: `${DEFAULT_BORDERS.card.accentTopWidth}px solid ${DEFAULT_COLORS.accent}`,
        }
      : {
          paddingLeft: DEFAULT_PARAGRAPH.padding.quoteLeftPad,
          paddingRight: DEFAULT_PARAGRAPH.padding.quoteRightPad,
          borderLeft: `${DEFAULT_BORDERS.card.accentLeftWidth}px solid ${DEFAULT_COLORS.accent}`,
        };

  return (
    <div
      className={`w-full h-full flex flex-col justify-center overflow-hidden ${
        isCentered ? "items-center text-center" : "items-start text-left"
      }`}
      style={containerStyle}
    >
      <span
        className="select-none mb-2"
        style={{
          fontSize: DEFAULT_FONTS.sizes.quote.mark,
          fontWeight: DEFAULT_FONTS.weights.bold,
          color: DEFAULT_COLORS.accent,
          fontFamily: DEFAULT_FONTS.families.serif,
          lineHeight: DEFAULT_FONTS.lineHeight.quoteMark,
        }}
        aria-hidden="true"
      >
        “
      </span>

      <blockquote
        className="italic leading-relaxed"
        style={{
          fontSize: DEFAULT_FONTS.sizes.quote.text,
          fontFamily: DEFAULT_FONTS.families.serif,
          color: isDark
            ? DEFAULT_COLORS.textInverse
            : DEFAULT_COLORS.textPrimary,
        }}
      >
        {quote}
      </blockquote>

      {(author || role) && (
        <div className="mt-6 flex flex-col gap-1">
          {author && (
            <span
              className="uppercase"
              style={{
                fontSize: DEFAULT_FONTS.sizes.quote.author,
                fontWeight: DEFAULT_FONTS.weights.bold,
                letterSpacing: DEFAULT_FONTS.letterSpacing.wideEyebrow,
                color: isDark
                  ? DEFAULT_COLORS.accent
                  : DEFAULT_COLORS.textPrimary,
              }}
            >
              {author}
            </span>
          )}
          {role && (
            <span
              style={{
                fontSize: DEFAULT_FONTS.sizes.quote.role,
                color: isDark
                  ? DEFAULT_COLORS.textDarkMuted
                  : DEFAULT_COLORS.textMuted,
              }}
            >
              {role}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default QuoteBlock;
