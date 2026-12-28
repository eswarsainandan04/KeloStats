export const DEFAULT_PARAGRAPH = {
  align: "left" as const,
  verticalAlign: "top" as const,
  hAlignMap: {
    left: "flex-start",
    center: "center",
    right: "flex-end",
  } as const,
  vAlignMap: {
    top: "flex-start",
    center: "center",
    bottom: "flex-end",
  } as const,
  padding: {
    panel: 36,
    kpiCard: 32,
    comparison: 32,
    chartCard: 28,
    progressCard: 28,
    quoteDark: 48,
    quoteCenteredX: 40,
    quoteLeftPad: 40,
    quoteRightPad: 24,
    tableCompactX: 16,
    tableCompactY: 10,
    tableRegularX: 24,
    tableRegularY: 16,
  },
  gap: {
    tocRow: 48,
    tocMinNumberWidth: 72,
    comparisonColumns: 28,
    bulletItems: 16,
    bulletMinNumberWidth: 42,
    timelineVertical: 28,
    timelineHorizontal: 24,
    progressItems: 20,
  },
  markers: {
    bullet: "square" as const,
    squareSize: 10,
    dotSize: 10,
    panelBulletSize: 8,
    comparisonBulletSize: 8,
  },
} as const;

export type DefaultParagraph = typeof DEFAULT_PARAGRAPH;
