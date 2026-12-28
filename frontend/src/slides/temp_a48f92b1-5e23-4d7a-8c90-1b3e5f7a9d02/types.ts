import { DEFAULT_COLORS, DEFAULT_FONTS } from "./properties";

// ==============================================================================
// Template: Orange Simple Professional Minimalist Pitch Deck
// Template ID: temp_a48f92b1-5e23-4d7a-8c90-1b3e5f7a9d02
// Canvas: 1920 × 1080 (16:9)
// Derived directly from ./properties default token modules
// ==============================================================================

export const TEMPLATE_ID = "temp_a48f92b1-5e23-4d7a-8c90-1b3e5f7a9d02";

export const CANVAS_WIDTH = 1920;
export const CANVAS_HEIGHT = 1080;

export const TEMPLATE_THEME = {
  background: DEFAULT_COLORS.background,
  surface: DEFAULT_COLORS.surface,
  surfaceAlt: DEFAULT_COLORS.surfaceAlt,
  darkSurface: DEFAULT_COLORS.darkSurface,
  border: DEFAULT_COLORS.border,
  borderStrong: DEFAULT_COLORS.borderStrong,
  accent: DEFAULT_COLORS.accent,
  accentHover: DEFAULT_COLORS.accentHover,
  accentSoft: DEFAULT_COLORS.accentSoft,
  textPrimary: DEFAULT_COLORS.textPrimary,
  textSecondary: DEFAULT_COLORS.textSecondary,
  textMuted: DEFAULT_COLORS.textMuted,
  textInverse: DEFAULT_COLORS.textInverse,
  positive: DEFAULT_COLORS.positive,
  positiveBg: DEFAULT_COLORS.positiveBg,
  negative: DEFAULT_COLORS.negative,
  negativeBg: DEFAULT_COLORS.negativeBg,
  fontSans: DEFAULT_FONTS.families.sans,
  fontSerif: DEFAULT_FONTS.families.serif,
  chartPalette: DEFAULT_COLORS.chartPalette,
} as const;

export type SlideVariant = "cover" | "content" | "minimal" | "dark";
export type HorizontalAlign = "left" | "center" | "right";
export type VerticalAlign = "top" | "center" | "bottom";

/**
 * Bounding box returned by the LLM on the 1920×1080 canvas.
 */
export interface SlidePosition {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex?: number;
}

export interface SlideAlignment {
  align?: HorizontalAlign;
  verticalAlign?: VerticalAlign;
}

export type SlideComponentType =
  | "cover"
  | "header"
  | "text"
  | "toc"
  | "bullet_list"
  | "panel"
  | "kpi_card"
  | "table"
  | "bar_chart"
  | "line_chart"
  | "pie_chart"
  | "doughnut_chart"
  | "quote"
  | "timeline"
  | "comparison"
  | "image"
  | "divider"
  | "progress_bars";

export interface SlideComponentSpec<T = Record<string, any>> {
  id: string;
  type: SlideComponentType;
  position: SlidePosition;
  alignment?: SlideAlignment;
  style?: React.CSSProperties;
  content: T;
}

export interface ComponentOverride {
  style?: React.CSSProperties;
  fields?: Record<string, React.CSSProperties>;
  rotation?: number;
  chart?: Record<string, any>;
  table?: Record<string, any>;
}

export interface SlideSpec {
  slide_id?: string;
  slide_number?: number;
  template_id?: string;
  variant?: SlideVariant;
  showDotCluster?: boolean;
  background?: string;
  canvas?: {
    width: number;
    height: number;
  };
  components: SlideComponentSpec[];
  overrides?: Record<string, ComponentOverride>;
}
