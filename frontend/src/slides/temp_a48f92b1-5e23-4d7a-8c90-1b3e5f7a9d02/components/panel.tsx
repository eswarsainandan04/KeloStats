"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_PARAGRAPH,
} from "../properties";

export interface PanelContent {
  title?: string;
  eyebrow?: string;
  body?: string;
  items?: string[];
  footer?: string;
  variant?: "default" | "accent_top" | "accent_left" | "tinted" | "dark" | "outline";
  padding?: number;
  markdown?: boolean;
}

const VARIANT_STYLES: Record<
  NonNullable<PanelContent["variant"]>,
  React.CSSProperties
> = {
  default: {
    backgroundColor: DEFAULT_COLORS.surface,
    border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.border}`,
    color: DEFAULT_COLORS.textPrimary,
  },
  accent_top: {
    backgroundColor: DEFAULT_COLORS.background,
    border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.border}`,
    borderTop: `${DEFAULT_BORDERS.card.accentTopWidth}px solid ${DEFAULT_COLORS.accent}`,
    color: DEFAULT_COLORS.textPrimary,
    boxShadow: DEFAULT_BORDERS.card.shadow,
  },
  accent_left: {
    backgroundColor: DEFAULT_COLORS.surface,
    border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.border}`,
    borderLeft: `${DEFAULT_BORDERS.card.accentLeftWidth}px solid ${DEFAULT_COLORS.accent}`,
    color: DEFAULT_COLORS.textPrimary,
  },
  tinted: {
    backgroundColor: DEFAULT_COLORS.surfaceAlt,
    border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.tintedBorder}`,
    color: DEFAULT_COLORS.textPrimary,
  },
  dark: {
    backgroundColor: DEFAULT_COLORS.darkSurface,
    border: `${DEFAULT_BORDERS.card.borderWidth}px solid ${DEFAULT_COLORS.darkBorder}`,
    color: DEFAULT_COLORS.textInverse,
  },
  outline: {
    backgroundColor: "transparent",
    border: `${DEFAULT_BORDERS.card.outlineWidth}px solid ${DEFAULT_COLORS.textPrimary}`,
    color: DEFAULT_COLORS.textPrimary,
  },
};

export function PanelCard({
  title,
  eyebrow,
  body,
  items,
  footer,
  variant = "default",
  padding = DEFAULT_PARAGRAPH.padding.panel,
  markdown = false,
}: PanelContent) {
  const isDark = variant === "dark";

  return (
    <div
      className="w-full h-full flex flex-col justify-between text-left overflow-hidden"
      style={{
        ...VARIANT_STYLES[variant],
        padding,
      }}
    >
      <div className="flex flex-col min-h-0">
        {eyebrow && (
          <span
            className="uppercase mb-2"
            style={{
              fontSize: DEFAULT_FONTS.sizes.panel.eyebrow,
              fontWeight: DEFAULT_FONTS.weights.bold,
              color: DEFAULT_COLORS.accent,
              letterSpacing: DEFAULT_FONTS.letterSpacing.wideEyebrow,
            }}
          >
            {eyebrow}
          </span>
        )}

        {title && (
          <h3
            className="mb-4 leading-snug"
            style={{
              fontSize: DEFAULT_FONTS.sizes.panel.title,
              fontWeight: DEFAULT_FONTS.weights.bold,
              color: isDark
                ? DEFAULT_COLORS.textInverse
                : DEFAULT_COLORS.textPrimary,
            }}
          >
            {title}
          </h3>
        )}

        {body && (
          <div
            className="leading-relaxed [&_p]:mb-2 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1"
            style={{
              fontSize: DEFAULT_FONTS.sizes.panel.body,
              color: isDark
                ? DEFAULT_COLORS.textDarkSecondary
                : DEFAULT_COLORS.textSecondary,
            }}
          >
            {markdown ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
            ) : (
              <p className="whitespace-pre-wrap">{body}</p>
            )}
          </div>
        )}

        {items && items.length > 0 && (
          <ul className="mt-4 flex flex-col gap-3">
            {items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span
                  className="shrink-0 mt-2.5"
                  style={{
                    width: DEFAULT_PARAGRAPH.markers.panelBulletSize,
                    height: DEFAULT_PARAGRAPH.markers.panelBulletSize,
                    backgroundColor: DEFAULT_COLORS.accent,
                  }}
                />
                <span
                  style={{
                    fontSize: DEFAULT_FONTS.sizes.panel.item,
                    color: isDark
                      ? DEFAULT_COLORS.textDarkLight
                      : DEFAULT_COLORS.textSecondary,
                  }}
                >
                  {item}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {footer && (
        <p
          className="mt-5 pt-4"
          style={{
            fontSize: DEFAULT_FONTS.sizes.panel.footer,
            fontWeight: DEFAULT_FONTS.weights.medium,
            borderTop: `${DEFAULT_BORDERS.card.borderWidth}px solid ${
              isDark ? DEFAULT_COLORS.darkDivider : DEFAULT_COLORS.border
            }`,
            color: isDark
              ? DEFAULT_COLORS.textDarkMuted
              : DEFAULT_COLORS.textMuted,
          }}
        >
          {footer}
        </p>
      )}
    </div>
  );
}

export default PanelCard;
