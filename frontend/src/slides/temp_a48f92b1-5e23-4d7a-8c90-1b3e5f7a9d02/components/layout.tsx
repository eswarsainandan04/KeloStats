"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  DEFAULT_BORDERS,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_MEDIA,
  DEFAULT_PARAGRAPH,
} from "../properties";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  SlideAlignment,
  SlidePosition,
  SlideVariant,
} from "../types";

// ------------------------------------------------------------------------------
// Signature Accent Bar
// ------------------------------------------------------------------------------
export interface AccentBarProps {
  width?: number;
  height?: number;
  color?: string;
  className?: string;
}

export function AccentBar({
  width = DEFAULT_BORDERS.accentBar.defaultWidth,
  height = DEFAULT_BORDERS.accentBar.defaultHeight,
  color = DEFAULT_COLORS.accent,
  className = "",
}: AccentBarProps) {
  return (
    <div
      className={`shrink-0 ${className}`}
      style={{ width, height, backgroundColor: color }}
      aria-hidden="true"
    />
  );
}

// ------------------------------------------------------------------------------
// Signature Dot Matrix Cluster (top-right motif)
// ------------------------------------------------------------------------------
export function TopRightDotCluster({
  x = DEFAULT_MEDIA.dotCluster.x,
  y = DEFAULT_MEDIA.dotCluster.y,
  width = DEFAULT_MEDIA.dotCluster.width,
  height = DEFAULT_MEDIA.dotCluster.height,
  color = DEFAULT_MEDIA.dotCluster.color,
  opacity = DEFAULT_MEDIA.dotCluster.opacityLight,
}: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  color?: string;
  opacity?: number;
}) {
  const { cellSize, radius } = DEFAULT_MEDIA.dotCluster;
  const center = cellSize / 2;

  return (
    <svg
      className="pointer-events-none select-none absolute"
      style={{ left: x, top: y, width, height }}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="kelostatsDotCluster"
          width={cellSize}
          height={cellSize}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={center} cy={center} r={radius} fill={color} opacity={opacity} />
        </pattern>
      </defs>
      <rect width={width} height={height} fill="url(#kelostatsDotCluster)" />
    </svg>
  );
}

// ------------------------------------------------------------------------------
// Signature Cover Dot Matrix (right radial-masked motif)
// ------------------------------------------------------------------------------
export function CoverDotMatrix({
  color = DEFAULT_MEDIA.coverDotMatrix.color,
  opacity = DEFAULT_MEDIA.coverDotMatrix.opacity,
}: {
  color?: string;
  opacity?: number;
}) {
  const { startX, width, height, cellSize, radius } = DEFAULT_MEDIA.coverDotMatrix;
  const center = cellSize / 2;

  return (
    <svg
      className="pointer-events-none select-none absolute top-0 left-0 w-full h-full"
      viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="kelostatsCoverDotPattern"
          width={cellSize}
          height={cellSize}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={center} cy={center} r={radius} fill={color} opacity={opacity} />
        </pattern>
        <radialGradient id="kelostatsCoverDotMaskGrad" cx="100%" cy="50%" r="85%">
          <stop offset="0%" stopColor={DEFAULT_COLORS.white} stopOpacity="0.95" />
          <stop offset="65%" stopColor={DEFAULT_COLORS.white} stopOpacity="0.35" />
          <stop offset="100%" stopColor={DEFAULT_COLORS.white} stopOpacity="0" />
        </radialGradient>
        <mask id="kelostatsCoverDotMask">
          <rect
            x={startX}
            y="0"
            width={width}
            height={height}
            fill="url(#kelostatsCoverDotMaskGrad)"
          />
        </mask>
      </defs>
      <rect
        x={startX}
        y="0"
        width={width}
        height={height}
        fill="url(#kelostatsCoverDotPattern)"
        mask="url(#kelostatsCoverDotMask)"
      />
    </svg>
  );
}

// ------------------------------------------------------------------------------
// PositionedBlock: Places any component at exact (x, y, w, h)
// ------------------------------------------------------------------------------
export interface PositionedBlockProps {
  position: SlidePosition;
  alignment?: SlideAlignment;
  style?: React.CSSProperties;
  className?: string;
  children: React.ReactNode;
}

export function PositionedBlock({
  position,
  alignment,
  style,
  className = "",
  children,
}: PositionedBlockProps) {
  const align = alignment?.align ?? DEFAULT_PARAGRAPH.align;
  const verticalAlign = alignment?.verticalAlign ?? DEFAULT_PARAGRAPH.verticalAlign;

  return (
    <div
      className={`absolute flex flex-col overflow-hidden box-border ${className}`}
      style={{
        left: position.x,
        top: position.y,
        width: position.width,
        height: position.height,
        zIndex: position.zIndex ?? 1,
        alignItems: DEFAULT_PARAGRAPH.hAlignMap[align],
        justifyContent: DEFAULT_PARAGRAPH.vAlignMap[verticalAlign],
        textAlign: align,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ------------------------------------------------------------------------------
// SlideLayout: 1920×1080 16:9 Canvas with Automatic Responsive Scaling
// ------------------------------------------------------------------------------
export interface SlideLayoutProps {
  variant?: SlideVariant;
  showDotCluster?: boolean;
  background?: string;
  className?: string;
  onScaleChange?: (scale: number) => void;
  onCanvasClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  children: React.ReactNode;
}

export function SlideLayout({
  variant = "content",
  showDotCluster,
  background,
  className = "",
  onScaleChange,
  onCanvasClick,
  children,
}: SlideLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        const nextScale = rect.width / CANVAS_WIDTH;
        setScale(nextScale);
        onScaleChange?.(nextScale);
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [onScaleChange]);

  const isDark = variant === "dark";
  const bg =
    background ?? (isDark ? DEFAULT_COLORS.darkSurface : DEFAULT_COLORS.background);
  const shouldShowCluster =
    showDotCluster ?? (variant === "content" || variant === "dark");

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-video overflow-hidden select-text ${className}`}
      style={{
        backgroundColor: bg,
        fontFamily: DEFAULT_FONTS.families.sans,
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        onMouseDown={onCanvasClick}
        style={{
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
          transform: `scale(${scale})`,
          backgroundColor: bg,
          color: isDark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary,
        }}
      >
        {variant === "cover" && <CoverDotMatrix />}
        {shouldShowCluster && variant !== "cover" && (
          <TopRightDotCluster
            opacity={
              isDark
                ? DEFAULT_MEDIA.dotCluster.opacityDark
                : DEFAULT_MEDIA.dotCluster.opacityLight
            }
          />
        )}
        {children}
      </div>
    </div>
  );
}

export default SlideLayout;
