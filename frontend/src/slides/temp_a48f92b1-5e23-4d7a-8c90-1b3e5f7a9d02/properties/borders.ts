export const DEFAULT_BORDERS = {
  accentBar: {
    defaultWidth: 136,
    defaultHeight: 10,
    headerWidth: 137,
    headerHeight: 9,
    coverWidth: 137,
    coverHeight: 11,
    sectionUnderlineWidth: 56,
    sectionUnderlineHeight: 4,
    sectionTitleBarWidth: 6,
    sectionTitleBarHeight: 28,
    chartTitleBarWidth: 6,
    chartTitleBarHeight: 26,
    bulletBarWidth: 18,
    bulletBarHeight: 4,
  },
  card: {
    borderWidth: 1,
    outlineWidth: 2,
    accentTopWidth: 6,
    accentTopMinimalWidth: 5,
    accentLeftWidth: 8,
    radius: 0,
    shadow: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
  },
  divider: {
    accentThickness: 8,
    subtleThickness: 2,
  },
  image: {
    borderWidth: 1,
    accentBottomWidth: 6,
    borderRadius: 0,
  },
  timeline: {
    horizontalLineHeight: 3,
    horizontalLineTop: 26,
    verticalLineWidth: 2,
    verticalLineHeight: 36,
    verticalBorderWidth: 2,
    horizontalBorderWidth: 3,
  },
  progressBar: {
    height: 16,
    borderWidth: 1,
  },
  table: {
    borderWidth: 1,
    headerMinimalBottomWidth: 3,
  },
  chart: {
    barBorderRadius: 4,
    lineWidth: 4,
    pointRadius: 5,
    pointHoverRadius: 8,
    pointBorderWidth: 3,
    pieBorderWidth: 3,
  },
} as const;

export type DefaultBorders = typeof DEFAULT_BORDERS;
