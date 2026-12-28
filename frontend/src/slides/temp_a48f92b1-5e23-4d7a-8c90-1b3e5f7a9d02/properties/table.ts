import { DEFAULT_BORDERS } from "./borders";
import { DEFAULT_COLORS } from "./color";
import { DEFAULT_FONTS } from "./font";
import { DEFAULT_PARAGRAPH } from "./paragraph";

export const DEFAULT_TABLE = {
  headerVariant: "dark" as const,
  striped: true,
  compact: false,
  borderColor: DEFAULT_COLORS.border,
  borderWidth: DEFAULT_BORDERS.table.borderWidth,
  titleBarWidth: DEFAULT_BORDERS.accentBar.sectionTitleBarWidth,
  titleBarHeight: DEFAULT_BORDERS.accentBar.sectionTitleBarHeight,
  titleBarColor: DEFAULT_COLORS.accent,
  sizes: DEFAULT_FONTS.sizes.table,
  padding: {
    compact: {
      x: DEFAULT_PARAGRAPH.padding.tableCompactX,
      y: DEFAULT_PARAGRAPH.padding.tableCompactY,
    },
    regular: {
      x: DEFAULT_PARAGRAPH.padding.tableRegularX,
      y: DEFAULT_PARAGRAPH.padding.tableRegularY,
    },
  },
  headers: {
    accent: {
      backgroundColor: DEFAULT_COLORS.accent,
      color: DEFAULT_COLORS.textInverse,
    },
    minimal: {
      backgroundColor: "transparent",
      color: DEFAULT_COLORS.textPrimary,
      borderBottom: `${DEFAULT_BORDERS.table.headerMinimalBottomWidth}px solid ${DEFAULT_COLORS.accent}`,
    },
    dark: {
      backgroundColor: DEFAULT_COLORS.textPrimary,
      color: DEFAULT_COLORS.textInverse,
    },
  },
  rows: {
    defaultBg: DEFAULT_COLORS.background,
    stripedBg: DEFAULT_COLORS.surface,
    primaryCellColor: DEFAULT_COLORS.textPrimary,
    secondaryCellColor: DEFAULT_COLORS.textSecondary,
    primaryCellWeight: DEFAULT_FONTS.weights.semibold,
    secondaryCellWeight: DEFAULT_FONTS.weights.normal,
  },
} as const;

export type DefaultTable = typeof DEFAULT_TABLE;
