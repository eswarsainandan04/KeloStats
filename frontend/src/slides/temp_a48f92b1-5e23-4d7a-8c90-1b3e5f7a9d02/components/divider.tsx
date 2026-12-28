"use client";

import React from "react";
import { DEFAULT_COLORS, DEFAULT_MEDIA } from "../properties";

export interface DividerContent {
  orientation?: "horizontal" | "vertical";
  variant?: "accent" | "subtle" | "dark";
  thickness?: number;
}

export function DividerLine({
  orientation = DEFAULT_MEDIA.divider.orientation,
  variant = DEFAULT_MEDIA.divider.variant,
  thickness,
}: DividerContent) {
  const color =
    variant === "accent"
      ? DEFAULT_COLORS.accent
      : variant === "dark"
        ? DEFAULT_COLORS.textPrimary
        : DEFAULT_COLORS.borderStrong;

  const size =
    thickness ??
    (variant === "accent"
      ? DEFAULT_MEDIA.divider.accentThickness
      : DEFAULT_MEDIA.divider.subtleThickness);

  if (orientation === "vertical") {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div style={{ width: size, height: "100%", backgroundColor: color }} />
      </div>
    );
  }

  return (
    <div className="w-full h-full flex items-center">
      <div style={{ width: "100%", height: size, backgroundColor: color }} />
    </div>
  );
}

export default DividerLine;
