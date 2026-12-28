"use client";

import React from "react";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_PARAGRAPH,
} from "../properties";

export interface TimelineStep {
  label?: string;
  title: string;
  description?: string;
  status?: "done" | "active" | "upcoming";
}

export interface TimelineContent {
  steps: TimelineStep[];
  orientation?: "horizontal" | "vertical";
}

export function Timeline({
  steps = [],
  orientation = "horizontal",
}: TimelineContent) {
  if (orientation === "vertical") {
    return (
      <div
        className="w-full h-full flex flex-col justify-start text-left"
        style={{ gap: DEFAULT_PARAGRAPH.gap.timelineVertical }}
      >
        {steps.map((step, idx) => (
          <div key={idx} className="flex items-start gap-6 relative">
            <div className="flex flex-col items-center shrink-0">
              <div
                className="w-12 h-12 flex items-center justify-center tabular-nums"
                style={{
                  fontSize: DEFAULT_FONTS.sizes.timeline.verticalNode,
                  fontWeight: DEFAULT_FONTS.weights.bold,
                  backgroundColor:
                    step.status === "upcoming"
                      ? DEFAULT_COLORS.surface
                      : DEFAULT_COLORS.accent,
                  color:
                    step.status === "upcoming"
                      ? DEFAULT_COLORS.textMuted
                      : DEFAULT_COLORS.textInverse,
                  border:
                    step.status === "upcoming"
                      ? `${DEFAULT_BORDERS.timeline.verticalBorderWidth}px solid ${DEFAULT_COLORS.borderStrong}`
                      : "none",
                }}
              >
                {String(idx + 1).padStart(2, "0")}
              </div>
              {idx < steps.length - 1 && (
                <div
                  className="mt-2"
                  style={{
                    width: DEFAULT_BORDERS.timeline.verticalLineWidth,
                    height: DEFAULT_BORDERS.timeline.verticalLineHeight,
                    backgroundColor: DEFAULT_COLORS.borderStrong,
                  }}
                />
              )}
            </div>

            <div className="flex flex-col gap-1 pt-1 min-w-0">
              {step.label && (
                <span
                  className="uppercase"
                  style={{
                    fontSize: DEFAULT_FONTS.sizes.timeline.label,
                    fontWeight: DEFAULT_FONTS.weights.bold,
                    letterSpacing: DEFAULT_FONTS.letterSpacing.wideStep,
                    color: DEFAULT_COLORS.accent,
                  }}
                >
                  {step.label}
                </span>
              )}
              <h4
                style={{
                  fontSize: DEFAULT_FONTS.sizes.timeline.verticalTitle,
                  fontWeight: DEFAULT_FONTS.weights.bold,
                  color: DEFAULT_COLORS.textPrimary,
                }}
              >
                {step.title}
              </h4>
              {step.description && (
                <p
                  className="leading-relaxed"
                  style={{
                    fontSize: DEFAULT_FONTS.sizes.timeline.verticalDescription,
                    color: DEFAULT_COLORS.textSecondary,
                  }}
                >
                  {step.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="w-full h-full flex items-start justify-between relative text-left"
      style={{ gap: DEFAULT_PARAGRAPH.gap.timelineHorizontal }}
    >
      {/* Connecting line */}
      <div
        className="absolute left-0 right-0"
        style={{
          top: DEFAULT_BORDERS.timeline.horizontalLineTop,
          height: DEFAULT_BORDERS.timeline.horizontalLineHeight,
          backgroundColor: DEFAULT_COLORS.border,
          zIndex: 0,
        }}
      />

      {steps.map((step, idx) => (
        <div
          key={idx}
          className="relative flex-1 flex flex-col items-start min-w-0 z-10"
        >
          <div
            className="w-14 h-14 flex items-center justify-center tabular-nums mb-5"
            style={{
              fontSize: DEFAULT_FONTS.sizes.timeline.horizontalNode,
              fontWeight: DEFAULT_FONTS.weights.extrabold,
              backgroundColor:
                step.status === "upcoming"
                  ? DEFAULT_COLORS.white
                  : DEFAULT_COLORS.accent,
              color:
                step.status === "upcoming"
                  ? DEFAULT_COLORS.textPrimary
                  : DEFAULT_COLORS.textInverse,
              border:
                step.status === "upcoming"
                  ? `${DEFAULT_BORDERS.timeline.horizontalBorderWidth}px solid ${DEFAULT_COLORS.accent}`
                  : "none",
            }}
          >
            {String(idx + 1).padStart(2, "0")}
          </div>

          {step.label && (
            <span
              className="uppercase mb-1.5"
              style={{
                fontSize: DEFAULT_FONTS.sizes.timeline.label,
                fontWeight: DEFAULT_FONTS.weights.bold,
                letterSpacing: DEFAULT_FONTS.letterSpacing.wideStep,
                color: DEFAULT_COLORS.accent,
              }}
            >
              {step.label}
            </span>
          )}

          <h4
            className="leading-snug mb-2"
            style={{
              fontSize: DEFAULT_FONTS.sizes.timeline.horizontalTitle,
              fontWeight: DEFAULT_FONTS.weights.bold,
              color: DEFAULT_COLORS.textPrimary,
            }}
          >
            {step.title}
          </h4>

          {step.description && (
            <p
              className="leading-relaxed"
              style={{
                fontSize: DEFAULT_FONTS.sizes.timeline.horizontalDescription,
                color: DEFAULT_COLORS.textSecondary,
              }}
            >
              {step.description}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export default Timeline;
