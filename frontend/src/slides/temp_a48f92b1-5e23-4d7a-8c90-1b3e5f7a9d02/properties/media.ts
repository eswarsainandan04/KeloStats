import { DEFAULT_BORDERS } from "./borders";
import { DEFAULT_COLORS } from "./color";

export const DEFAULT_MEDIA = {
  image: {
    defaultAlt: "Slide visual",
    fit: "cover" as const,
    accentFrame: false,
    borderRadius: DEFAULT_BORDERS.image.borderRadius,
    backgroundColor: DEFAULT_COLORS.surface,
    borderColor: DEFAULT_COLORS.border,
    accentBorderColor: DEFAULT_COLORS.accent,
    placeholderBg: DEFAULT_COLORS.accentSoft,
    placeholderColor: DEFAULT_COLORS.accent,
  },
  divider: {
    orientation: "horizontal" as const,
    variant: "accent" as const,
    accentThickness: DEFAULT_BORDERS.divider.accentThickness,
    subtleThickness: DEFAULT_BORDERS.divider.subtleThickness,
  },
  dotCluster: {
    x: 1707,
    y: 94,
    width: 127,
    height: 95,
    cellSize: 22,
    radius: 2.5,
    color: DEFAULT_COLORS.accent,
    opacityLight: 0.35,
    opacityDark: 0.5,
  },
  coverDotMatrix: {
    startX: 1114,
    width: 806,
    height: 1080,
    cellSize: 24,
    radius: 2.5,
    color: DEFAULT_COLORS.accent,
    opacity: 0.45,
  },
} as const;

export type DefaultMedia = typeof DEFAULT_MEDIA;
