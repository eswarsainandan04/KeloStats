"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { DEFAULT_COLORS, DEFAULT_FONTS, DEFAULT_PARAGRAPH } from "../properties";
import { HorizontalAlign } from "../types";

export interface TextContent {
  text: string;
  role?: "title" | "heading" | "subheading" | "body" | "caption" | "eyebrow";
  font?: "sans" | "serif";
  size?: number;
  weight?: "normal" | "medium" | "semibold" | "bold" | "extrabold";
  color?: string;
  align?: HorizontalAlign;
  uppercase?: boolean;
  markdown?: boolean;
}

const ROLE_DEFAULTS = {
  title: {
    size: DEFAULT_FONTS.sizes.text.title,
    weight: "extrabold" as const,
    color: DEFAULT_COLORS.textPrimary,
  },
  heading: {
    size: DEFAULT_FONTS.sizes.text.heading,
    weight: "bold" as const,
    color: DEFAULT_COLORS.textPrimary,
  },
  subheading: {
    size: DEFAULT_FONTS.sizes.text.subheading,
    weight: "semibold" as const,
    color: DEFAULT_COLORS.textSecondary,
  },
  body: {
    size: DEFAULT_FONTS.sizes.text.body,
    weight: "normal" as const,
    color: DEFAULT_COLORS.textSecondary,
  },
  caption: {
    size: DEFAULT_FONTS.sizes.text.caption,
    weight: "normal" as const,
    color: DEFAULT_COLORS.textMuted,
  },
  eyebrow: {
    size: DEFAULT_FONTS.sizes.text.eyebrow,
    weight: "bold" as const,
    color: DEFAULT_COLORS.accent,
  },
};

export function TextBlock({
  text,
  role = "body",
  font,
  size,
  weight,
  color,
  align = DEFAULT_PARAGRAPH.align,
  uppercase = false,
  markdown = false,
}: TextContent) {
  const preset = ROLE_DEFAULTS[role] ?? ROLE_DEFAULTS.body;
  const resolvedSize = size ?? preset.size;
  const resolvedWeight = DEFAULT_FONTS.weights[weight ?? preset.weight];
  const resolvedColor = color ?? preset.color;
  const resolvedFont =
    font === "serif"
      ? DEFAULT_FONTS.families.serif
      : font === "sans"
        ? DEFAULT_FONTS.families.sans
        : undefined;
  const isUppercase = uppercase || role === "eyebrow";

  const sharedStyle: React.CSSProperties = {
    fontSize: resolvedSize,
    fontWeight: resolvedWeight,
    color: resolvedColor,
    ...(resolvedFont ? { fontFamily: resolvedFont } : {}),
    textAlign: align,
    letterSpacing: isUppercase
      ? DEFAULT_FONTS.letterSpacing.wideEyebrow
      : role === "title"
        ? DEFAULT_FONTS.letterSpacing.tightTitle
        : DEFAULT_FONTS.letterSpacing.normal,
    textTransform: isUppercase ? "uppercase" : "none",
    lineHeight:
      role === "title" || role === "heading"
        ? DEFAULT_FONTS.lineHeight.heading
        : DEFAULT_FONTS.lineHeight.body,
  };

  if (markdown) {
    return (
      <div
        className="w-full h-full overflow-hidden [&_p]:mb-3 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1.5"
        style={sharedStyle}
      >
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
      </div>
    );
  }

  return (
    <div className="w-full h-full whitespace-pre-wrap break-words" style={sharedStyle}>
      {text}
    </div>
  );
}

export default TextBlock;
