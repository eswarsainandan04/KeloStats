export const DEFAULT_COLORS = {
  background: "#FFFFFF",
  surface: "#F8F9FA",
  surfaceAlt: "#FFF5F4",
  darkSurface: "#141414",
  darkBorder: "#2A2A2A",
  darkDivider: "rgba(255,255,255,0.12)",
  darkBadgeSoft: "rgba(255,255,255,0.1)",
  tintedBorder: "#FFD1CE",
  white: "#FFFFFF",
  black: "#000000",
  border: "#E5E7EB",
  borderStrong: "#D1D5DB",
  grid: "#EFEFEF",
  tooltipBg: "#111111",
  accent: "#FF5148",
  accentHover: "#E64037",
  accentSoft: "#FFEAE9",
  textPrimary: "#000000",
  textSecondary: "#505050",
  textMuted: "#777777",
  textInverse: "#FFFFFF",
  textDarkMuted: "#9CA3AF",
  textDarkSecondary: "#D1D5DB",
  textDarkLight: "#E5E7EB",
  textDarkHighlight: "#F3F4F6",
  positive: "#16A34A",
  positiveBg: "#DCFCE7",
  negative: "#DC2626",
  negativeBg: "#FEE2E2",
  chartPalette: [
    "#FF5148", // Primary Coral Orange
    "#1A1A1A", // Executive Charcoal
    "#FF8A83", // Soft Coral
    "#6B7280", // Slate Gray
    "#FFB8B3", // Blush Coral
    "#374151", // Dark Gray
    "#D1D5DB", // Light Neutral
    "#991B1B", // Deep Crimson
  ],
} as const;

export type DefaultColors = typeof DEFAULT_COLORS;
