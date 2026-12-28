import { DEFAULT_COLORS, DEFAULT_FONTS, DEFAULT_PARAGRAPH } from "./properties";
import type { SlideComponentSpec } from "./types";

export interface SlideEditorDefaults {
  fontFamily: string;
  fontSize: string;
  align: string;
  textColor: string;
  highlightColor: string;
}

export interface ToggleListOptions {
  isOrdered: boolean;
  selectedFieldKey: string | null;
  liveContentKey: string | null;
  liveText: string | null;
}

export interface SlideEditorConfig {
  defaults: SlideEditorDefaults;
  createTextBox: (id: string) => SlideComponentSpec;
  toggleList: (comp: SlideComponentSpec, options: ToggleListOptions) => SlideComponentSpec;
}

const TEXT_FIELD_PRIORITY = [
  "text",
  "body",
  "subtitle",
  "quote",
  "subtext",
  "description",
  "title",
];

function stripListPrefix(line: string): string {
  const trimmed = line.trim();
  if (trimmed.startsWith("- ") || trimmed.startsWith("* ") || trimmed.startsWith("• ")) {
    return trimmed.slice(2);
  }
  const dotIdx = trimmed.indexOf(". ");
  if (dotIdx > 0 && /^\d+$/.test(trimmed.slice(0, dotIdx))) {
    return trimmed.slice(dotIdx + 2);
  }
  return trimmed;
}

function isOrderedLine(line: string): boolean {
  const trimmed = line.trim();
  const dotIdx = trimmed.indexOf(". ");
  return dotIdx > 0 && /^\d+$/.test(trimmed.slice(0, dotIdx));
}

function isUnorderedLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("- ") || trimmed.startsWith("* ") || trimmed.startsWith("• ");
}

/**
 * Editor configuration for template `temp_a48f92b1-5e23-4d7a-8c90-1b3e5f7a9d02`.
 * All defaults come straight from `./properties` so `workspace/page.tsx` has zero
 * template-specific hardcoding.
 */
export const TEMPLATE_EDITOR_CONFIG: SlideEditorConfig = {
  defaults: {
    fontFamily: DEFAULT_FONTS.families.sans.split(",")[0].replace(/['"]/g, "").trim(),
    fontSize: String(DEFAULT_FONTS.sizes.text.body),
    align: DEFAULT_PARAGRAPH.align,
    textColor: DEFAULT_COLORS.textPrimary,
    highlightColor: DEFAULT_COLORS.accentSoft,
  },

  createTextBox: (id: string): SlideComponentSpec => ({
    id,
    type: "text",
    position: { x: 220, y: 260, width: 520, height: 120, zIndex: 10 },
    alignment: { align: DEFAULT_PARAGRAPH.align, verticalAlign: DEFAULT_PARAGRAPH.verticalAlign },
    content: { text: "Double-click to edit text", role: "body" },
  }),

  toggleList: (comp: SlideComponentSpec, options: ToggleListOptions): SlideComponentSpec => {
    const { isOrdered, selectedFieldKey, liveContentKey, liveText } = options;
    const content = { ...(comp.content ?? {}) };

    if (comp.type === "bullet_list") {
      const targetMarker = isOrdered ? "number" : "dot";
      return {
        ...comp,
        content: {
          ...content,
          marker: content.marker === targetMarker ? DEFAULT_PARAGRAPH.markers.bullet : targetMarker,
        },
      };
    }

    let targetKey: string | null = null;
    if (liveContentKey && typeof content[liveContentKey] === "string") {
      targetKey = liveContentKey;
    } else if (selectedFieldKey && typeof content[selectedFieldKey] === "string") {
      targetKey = selectedFieldKey;
    } else {
      targetKey =
        TEXT_FIELD_PRIORITY.find((k) => typeof content[k] === "string" && content[k].trim()) ??
        TEXT_FIELD_PRIORITY.find((k) => typeof content[k] === "string") ??
        Object.keys(content).find((k) => typeof content[k] === "string" && content[k].trim()) ??
        null;
    }

    if (!targetKey) return comp;

    const rawText = liveText !== null ? liveText : String(content[targetKey] ?? "");
    const lines = rawText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return comp;

    const supportsMarkdown =
      (comp.type === "text" && targetKey === "text") ||
      (comp.type === "panel" && targetKey === "body");

    const allUnordered = lines.every(isUnorderedLine);
    const allOrdered = lines.every(isOrderedLine);
    const stripped = lines.map(stripListPrefix);

    const formatted = isOrdered
      ? allOrdered
        ? stripped.join("\n")
        : stripped.map((l, i) => `${i + 1}. ${l}`).join("\n")
      : allUnordered
        ? stripped.join("\n")
        : stripped.map((l) => `${supportsMarkdown ? "- " : "• "}${l}`).join("\n");

    return {
      ...comp,
      content: {
        ...content,
        [targetKey]: formatted,
        ...(supportsMarkdown ? { markdown: true } : {}),
      },
    };
  },
};
