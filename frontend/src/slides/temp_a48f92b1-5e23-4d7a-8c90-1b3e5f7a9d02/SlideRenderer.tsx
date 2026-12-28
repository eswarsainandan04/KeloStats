"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BarChart } from "./components/bar";
import { BulletList } from "./components/bullet_list";
import { ComparisonBlock } from "./components/comparison";
import { CoverBlock } from "./components/cover";
import { DividerLine } from "./components/divider";
import { SlideHeader } from "./components/header";
import { ImageBlock } from "./components/image";
import { KpiCard } from "./components/kpi_card";
import { PositionedBlock, SlideLayout } from "./components/layout";
import { LineChart } from "./components/line";
import { PanelCard } from "./components/panel";
import { PieChart } from "./components/pie";
import { ProgressBars } from "./components/progress";
import { QuoteBlock } from "./components/quote";
import { DataTable } from "./components/table";
import { TextBlock } from "./components/text";
import { Timeline } from "./components/timeline";
import { TableOfContents } from "./components/toc";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  ComponentOverride,
  SlideComponentSpec,
  SlideComponentType,
  SlidePosition,
  SlideSpec,
} from "./types";

// ------------------------------------------------------------------------------
// Component Registry: maps JSON `type` → pre-built React + Tailwind component
// ------------------------------------------------------------------------------
export const COMPONENT_REGISTRY: Record<
  SlideComponentType,
  React.ComponentType<any>
> = {
  cover: CoverBlock,
  header: SlideHeader,
  text: TextBlock,
  toc: TableOfContents,
  bullet_list: BulletList,
  panel: PanelCard,
  kpi_card: KpiCard,
  table: DataTable,
  bar_chart: BarChart,
  line_chart: LineChart,
  pie_chart: (props: any) => <PieChart {...props} doughnut={false} />,
  doughnut_chart: (props: any) => <PieChart {...props} doughnut={true} />,
  quote: QuoteBlock,
  timeline: Timeline,
  comparison: ComparisonBlock,
  image: ImageBlock,
  divider: DividerLine,
  progress_bars: ProgressBars,
};

export interface SlideRendererProps {
  spec: SlideSpec;
  className?: string;
  isEditing?: boolean;
  selectedComponentId?: string | null;
  selectedFieldKey?: string | null;
  onSelectComponent?: (id: string | null) => void;
  onSelectField?: (compId: string | null, fieldKey: string | null) => void;
  onUpdatePosition?: (id: string, position: SlidePosition) => void;
  onUpdateRotation?: (id: string, rotation: number) => void;
  onUpdateContent?: (id: string, contentPatch: Record<string, any>) => void;
  onCommitHistory?: () => void;
}

class SlideComponentErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { children: React.ReactNode }) {
    if (this.state.hasError && prevProps.children !== this.props.children) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

// ------------------------------------------------------------------------------
// Dynamic Override CSS Builder (zero extra styles emitted if no overrides exist)
// ------------------------------------------------------------------------------
const TEXT_DESCENDANT_CSS_MAP: Array<[keyof React.CSSProperties, string]> = [
  ["fontFamily", "font-family"],
  ["fontSize", "font-size"],
  ["fontWeight", "font-weight"],
  ["fontStyle", "font-style"],
  ["textDecoration", "text-decoration"],
  ["textTransform", "text-transform"],
  ["textAlign", "text-align"],
  ["letterSpacing", "letter-spacing"],
  ["lineHeight", "line-height"],
  ["color", "color"],
  ["textShadow", "text-shadow"],
  ["verticalAlign", "vertical-align"],
];

const LEAF_TEXT_SELECTOR =
  "h1, h2, h3, h4, p, span, li, td, th, blockquote, strong, div";

const INLINE_FORMATTING_TAGS = new Set([
  "STRONG",
  "EM",
  "B",
  "I",
  "U",
  "S",
  "SPAN",
  "A",
  "CODE",
  "SUB",
  "SUP",
  "SMALL",
  "MARK",
  "BR",
]);

const BLOCK_TEXT_TAGS = new Set([
  "P",
  "H1",
  "H2",
  "H3",
  "H4",
  "LI",
  "BLOCKQUOTE",
  "TD",
  "TH",
]);

function hasOnlyInlineChildren(el: HTMLElement): boolean {
  if (el.children.length === 0) return false;
  const descendants = el.querySelectorAll("*");
  for (const child of Array.from(descendants)) {
    if (!INLINE_FORMATTING_TAGS.has(child.tagName)) return false;
  }
  return true;
}

function extractEditableText(el: HTMLElement): string {
  // Preserve markdown list prefixes when inline-editing a rendered <ul>/<ol> block
  if (el.querySelector("ul, ol")) {
    const parts: string[] = [];
    for (const child of Array.from(el.children)) {
      const tag = child.tagName;
      if (tag === "UL") {
        for (const li of Array.from(child.querySelectorAll(":scope > li"))) {
          const t = (li.textContent || "").trim();
          if (t) parts.push(`- ${t}`);
        }
      } else if (tag === "OL") {
        let idx = 1;
        for (const li of Array.from(child.querySelectorAll(":scope > li"))) {
          const t = (li.textContent || "").trim();
          if (t) parts.push(`${idx++}. ${t}`);
        }
      } else {
        const t = ((child as HTMLElement).innerText ?? child.textContent ?? "")
          .replace(/\r\n/g, "\n")
          .trim();
        if (t) parts.push(t);
      }
    }
    if (parts.length > 0) return parts.join("\n");
  }
  return (el.innerText ?? el.textContent ?? "").replace(/\r\n/g, "\n").trim();
}

function sanitizeDomId(raw: string): string {
  return String(raw || "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

function sanitizeCssValue(raw: unknown): string {
  return String(raw ?? "").replace(/[{};<>]/g, "").trim();
}

function formatCssValue(key: keyof React.CSSProperties, val: unknown): string {
  if (typeof val === "number" && key === "fontSize") {
    return `${val}px`;
  }
  return sanitizeCssValue(val);
}

function buildStyleRuleList(
  style: React.CSSProperties | undefined,
  includeBoxProps: boolean
): string {
  if (!style || typeof style !== "object") return "";
  const rules: string[] = [];

  for (const [reactKey, cssProp] of TEXT_DESCENDANT_CSS_MAP) {
    const val = style[reactKey];
    if (val === undefined || val === null || val === "") continue;
    const cleanVal = formatCssValue(reactKey, val);
    if (cleanVal) rules.push(`${cssProp}: ${cleanVal} !important;`);
  }

  if (includeBoxProps) {
    if (style.backgroundColor && String(style.backgroundColor).trim()) {
      const bg = sanitizeCssValue(style.backgroundColor);
      if (bg) rules.push(`background-color: ${bg} !important;`);
    }
    if (style.paddingLeft && String(style.paddingLeft).trim()) {
      const pl = sanitizeCssValue(style.paddingLeft);
      if (pl) rules.push(`padding-left: ${pl} !important;`);
    }
  }

  return rules.join(" ");
}

function buildOverrideCss(safeId: string, override?: ComponentOverride, baseStyle?: React.CSSProperties): string {
  const parts: string[] = [];
  const selector = `[data-slide-comp="${safeId}"]`;

  // 1. Component-level style override (applies across whole block)
  const mergedCompStyle: React.CSSProperties = {
    ...(baseStyle ?? {}),
    ...(override?.style ?? {}),
  };
  const compRules = buildStyleRuleList(mergedCompStyle, false);
  if (compRules) {
    parts.push(
      `${selector} h1, ${selector} h2, ${selector} h3, ${selector} h4, ${selector} p, ${selector} span, ${selector} li, ${selector} td, ${selector} th, ${selector} blockquote, ${selector} strong, ${selector} div { ${compRules} }`
    );
    if (mergedCompStyle.backgroundColor && String(mergedCompStyle.backgroundColor).trim()) {
      const bg = sanitizeCssValue(mergedCompStyle.backgroundColor);
      if (bg) {
        parts.push(`${selector} [data-slide-content="1"] { background-color: ${bg}; }`);
      }
    }
  }

  // 2. Field-level style overrides (apply ONLY to that specific heading, text field, or list group!)
  if (override?.fields && typeof override.fields === "object") {
    for (const [fieldKey, fieldStyle] of Object.entries(override.fields)) {
      const safeField = sanitizeDomId(fieldKey);
      const boxOnlyRules = buildStyleRuleList(fieldStyle, true);
      const textCascadeRules = buildStyleRuleList(fieldStyle, false);
      if (boxOnlyRules) {
        parts.push(`${selector} [data-field-key="${safeField}"] { ${boxOnlyRules} }`);
      }
      if (textCascadeRules) {
        parts.push(
          `${selector} [data-field-key="${safeField}"] h1, ${selector} [data-field-key="${safeField}"] h2, ${selector} [data-field-key="${safeField}"] h3, ${selector} [data-field-key="${safeField}"] h4, ${selector} [data-field-key="${safeField}"] p, ${selector} [data-field-key="${safeField}"] span, ${selector} [data-field-key="${safeField}"] li, ${selector} [data-field-key="${safeField}"] td, ${selector} [data-field-key="${safeField}"] th, ${selector} [data-field-key="${safeField}"] blockquote, ${selector} [data-field-key="${safeField}"] strong { ${textCascadeRules} }`
        );
      }
    }
  }

  return parts.join("\n");
}

interface ContentEntry {
  path: string;
  value: string;
  kind?: "label_text" | "prefixed_value";
  prefix?: string;
  suffix?: string;
}

const NON_TEXT_CONTENT_KEYS = new Set([
  "type",
  "id",
  "color",
  "backgroundColor",
  "align",
  "variant",
  "headerVariant",
  "marker",
  "role",
  "dark",
  "markdown",
  "showAccentBar",
  "striped",
  "compact",
  "doughnut",
  "uppercase",
  "fontSize",
  "titleSize",
  "accentWidth",
  "padding",
  "width",
  "height",
  "src",
  "url",
]);

/**
 * Recursively collects all editable string/number content paths from `comp.content`
 * (top-level fields, array items, nested objects, table cells, label/text pairs, prefixed KPI values).
 * 100% dynamic — zero hardcoding per component type.
 */
function collectContentEntries(
  node: unknown,
  pathPrefix: string,
  out: ContentEntry[]
): void {
  if (node === null || node === undefined) return;

  if (typeof node === "string" || typeof node === "number") {
    const raw = String(node).trim();
    if (raw && pathPrefix) {
      out.push({ path: pathPrefix, value: raw.toLowerCase() });
    }
    return;
  }

  if (Array.isArray(node)) {
    node.forEach((item, idx) => {
      const nextPath = pathPrefix ? `${pathPrefix}.${idx}` : String(idx);
      collectContentEntries(item, nextPath, out);
    });
    return;
  }

  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;

    // Combined label + text object (e.g. bullet_list items rendered as "<strong>label:</strong> text")
    if (
      typeof obj.label === "string" &&
      typeof obj.text === "string" &&
      obj.label.trim() &&
      obj.text.trim() &&
      pathPrefix
    ) {
      const lbl = obj.label.trim().toLowerCase();
      const txt = obj.text.trim().toLowerCase();
      out.push({ path: pathPrefix, value: `${lbl}: ${txt}`, kind: "label_text" });
      out.push({ path: pathPrefix, value: `${lbl}:${txt}`, kind: "label_text" });
    }

    // Prefixed/suffixed KPI value (e.g. "$884.2K")
    if (
      (typeof obj.value === "string" || typeof obj.value === "number") &&
      (typeof obj.prefix === "string" || typeof obj.suffix === "string")
    ) {
      const pfx = typeof obj.prefix === "string" ? obj.prefix : "";
      const sfx = typeof obj.suffix === "string" ? obj.suffix : "";
      const valStr = String(obj.value).trim();
      if (valStr && (pfx || sfx)) {
        const keyPath = pathPrefix ? `${pathPrefix}.value` : "value";
        out.push({
          path: keyPath,
          value: `${pfx}${valStr}${sfx}`.trim().toLowerCase(),
          kind: "prefixed_value",
          prefix: pfx,
          suffix: sfx,
        });
      }
    }

    for (const [k, v] of Object.entries(obj)) {
      if (NON_TEXT_CONTENT_KEYS.has(k)) continue;
      const nextPath = pathPrefix ? `${pathPrefix}.${k}` : k;
      collectContentEntries(v, nextPath, out);
    }
  }
}

/**
 * Stamps `data-field-key` and `data-content-key` dynamically onto every leaf/inline text element
 * inside a component, matching rendered text back to ANY nested path in `comp.content`.
 */
function stampComponentFieldKeys(rootEl: HTMLElement, content?: Record<string, any>) {
  // Stamp stable group keys onto any <ul> / <ol> list containers so list-wide styling
  // (font, size, color) applies to all items in the list without touching headings.
  const listNodes = Array.from(rootEl.querySelectorAll<HTMLElement>("ul, ol"));
  listNodes.forEach((listEl, idx) => {
    if (listEl.getAttribute("data-inline-editing") === "1") return;
    listEl.setAttribute("data-field-key", idx === 0 ? "items" : `items_${idx}`);
  });

  const contentEntries: ContentEntry[] = [];
  if (content && typeof content === "object") {
    collectContentEntries(content, "", contentEntries);
  }

  const usedPaths = new Set<string>();
  const nodes = Array.from(rootEl.querySelectorAll<HTMLElement>(LEAF_TEXT_SELECTOR));
  const stampedBlocks = new Set<HTMLElement>();
  let fallbackIdx = 0;

  for (const el of nodes) {
    if (el.getAttribute("data-inline-editing") === "1") continue;
    // Skip inline descendants inside an already-stamped block text element
    if (Array.from(stampedBlocks).some((blk) => blk.contains(el))) continue;
    const isInlineOnlyBlock = BLOCK_TEXT_TAGS.has(el.tagName) && hasOnlyInlineChildren(el);
    if (el.children.length > 0 && !isInlineOnlyBlock) continue;
    const text = (el.textContent || "").trim();
    if (!text) continue;
    const lower = text.toLowerCase();

    const matched = contentEntries.find(
      (entry) => !usedPaths.has(`${entry.path}:${entry.kind ?? "raw"}`) && entry.value === lower
    );

    if (matched) {
      usedPaths.add(`${matched.path}:${matched.kind ?? "raw"}`);
      el.setAttribute("data-field-key", sanitizeDomId(matched.path));
      el.setAttribute("data-content-key", matched.path);
      if (matched.kind) {
        el.setAttribute("data-content-kind", matched.kind);
      } else {
        el.removeAttribute("data-content-kind");
      }
      if (matched.prefix) el.setAttribute("data-content-prefix", matched.prefix);
      else el.removeAttribute("data-content-prefix");
      if (matched.suffix) el.setAttribute("data-content-suffix", matched.suffix);
      else el.removeAttribute("data-content-suffix");
    } else {
      const nodeKey = `node_${fallbackIdx++}`;
      el.setAttribute("data-field-key", nodeKey);
      el.removeAttribute("data-content-key");
      el.removeAttribute("data-content-kind");
      el.removeAttribute("data-content-prefix");
      el.removeAttribute("data-content-suffix");
    }
    if (isInlineOnlyBlock) stampedBlocks.add(el);
  }
}

// ------------------------------------------------------------------------------
// PowerPoint Resize Handles (8 white circles + top rotate stem & handle)
// ------------------------------------------------------------------------------
type ResizeDir = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

const HANDLE_SPECS: Array<{
  dir: ResizeDir;
  cursor: string;
  style: React.CSSProperties;
}> = [
  { dir: "nw", cursor: "nwse-resize", style: { left: 0, top: 0 } },
  { dir: "n", cursor: "ns-resize", style: { left: "50%", top: 0 } },
  { dir: "ne", cursor: "nesw-resize", style: { left: "100%", top: 0 } },
  { dir: "e", cursor: "ew-resize", style: { left: "100%", top: "50%" } },
  { dir: "se", cursor: "nwse-resize", style: { left: "100%", top: "100%" } },
  { dir: "s", cursor: "ns-resize", style: { left: "50%", top: "100%" } },
  { dir: "sw", cursor: "nesw-resize", style: { left: 0, top: "100%" } },
  { dir: "w", cursor: "ew-resize", style: { left: 0, top: "50%" } },
];

type DragState =
  | {
      kind: "move";
      id: string;
      startX: number;
      startY: number;
      origPos: SlidePosition;
    }
  | {
      kind: "resize";
      id: string;
      dir: ResizeDir;
      startX: number;
      startY: number;
      origPos: SlidePosition;
    }
  | {
      kind: "rotate";
      id: string;
      centerX: number;
      centerY: number;
    };

/**
 * Renders a complete 16:9 (1920×1080) slide from a SlideSpec JSON + optional `overrides`.
 * In edit mode, supports authentic PowerPoint direct editing:
 * - Single click selects component (8 white resize circles + top rotate handle)
 * - Drag to move (with center snap guides) / resize / rotate
 * - Double-click ANY text directly on the slide to highlight it in blue (`contentEditable`),
 *   type inline, and apply toolbar styles to ONLY that selected text!
 */
export function SlideRenderer({
  spec,
  className = "",
  isEditing = false,
  selectedComponentId = null,
  selectedFieldKey = null,
  onSelectComponent,
  onSelectField,
  onUpdatePosition,
  onUpdateRotation,
  onUpdateContent,
  onCommitHistory,
}: SlideRendererProps) {
  const variant = spec.variant ?? "content";
  const scaleRef = useRef<number>(1);
  const compDomRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const activeInlineElRef = useRef<{
    el: HTMLElement;
    compId: string;
    contentKey: string | null;
    originalText: string;
    cleanup: () => void;
  } | null>(null);

  const activeBoxSelectRef = useRef<{
    el: HTMLElement;
    compId: string;
    cleanup: () => void;
  } | null>(null);

  const [canvasScale, setCanvasScale] = useState(1);
  const [snapGuideX, setSnapGuideX] = useState(false);
  const [snapGuideY, setSnapGuideY] = useState(false);
  const dragRef = useRef<DragState | null>(null);

  const handleScaleChange = useCallback((nextScale: number) => {
    scaleRef.current = nextScale;
    setCanvasScale(nextScale);
  }, []);

  // Dynamically stamp `data-field-key` on every leaf text element after each render
  useEffect(() => {
    for (const comp of spec.components ?? []) {
      const rootEl = compDomRefs.current[comp.id];
      if (rootEl) {
        stampComponentFieldKeys(rootEl, comp.content);
      }
    }
  }, [spec.components]);

  const clearBoxSelection = useCallback((clearDomSelection = false) => {
    const active = activeBoxSelectRef.current;
    if (!active) return;
    activeBoxSelectRef.current = null;
    active.cleanup();

    const { el } = active;
    el.removeAttribute("data-box-selected");
    el.removeAttribute("tabindex");
    el.style.outline = "";
    el.style.userSelect = "";

    if (clearDomSelection && typeof window !== "undefined") {
      window.getSelection()?.removeAllRanges();
    }
  }, []);

  const detachInlineEditing = useCallback(() => {
    clearBoxSelection(false);
    const active = activeInlineElRef.current;
    if (!active) return;
    activeInlineElRef.current = null;
    active.cleanup();

    const { el } = active;
    el.removeAttribute("contenteditable");
    el.removeAttribute("data-inline-editing");
    el.style.outline = "";
    el.style.cursor = "";
    el.style.userSelect = "";
  }, [clearBoxSelection]);

  const finishInlineEditing = useCallback((cancel = false) => {
    clearBoxSelection(false);
    const active = activeInlineElRef.current;
    if (!active) return;
    activeInlineElRef.current = null;
    active.cleanup();

    const { el, compId, contentKey, originalText } = active;
    el.removeAttribute("contenteditable");
    el.removeAttribute("data-inline-editing");
    el.style.outline = "";
    el.style.cursor = "";
    el.style.userSelect = "";

    const updatedText = extractEditableText(el);
    if (!cancel && contentKey && updatedText !== originalText) {
      const contentKind = el.getAttribute("data-content-kind");
      const contentPrefix = el.getAttribute("data-content-prefix") ?? "";
      const contentSuffix = el.getAttribute("data-content-suffix") ?? "";
      const patch: Record<string, any> = {};

      if (contentKind === "label_text") {
        const colonIdx = updatedText.indexOf(":");
        if (colonIdx !== -1) {
          patch[`${contentKey}.label`] = updatedText.slice(0, colonIdx).trim();
          patch[`${contentKey}.text`] = updatedText.slice(colonIdx + 1).trim();
        } else {
          patch[`${contentKey}.label`] = "";
          patch[`${contentKey}.text`] = updatedText;
        }
      } else if (contentKind === "prefixed_value") {
        let stripped = updatedText;
        if (contentPrefix && stripped.startsWith(contentPrefix)) {
          stripped = stripped.slice(contentPrefix.length);
        }
        if (contentSuffix && stripped.endsWith(contentSuffix)) {
          stripped = stripped.slice(0, stripped.length - contentSuffix.length);
        }
        patch[contentKey] = stripped.trim();
      } else {
        patch[contentKey] = updatedText;
      }

      onCommitHistory?.();
      onUpdateContent?.(compId, patch);
    } else if (cancel) {
      el.textContent = originalText;
    }
  }, [clearBoxSelection, onCommitHistory, onUpdateContent]);

  // Allow toolbar structural actions (Bullets / Numbering) to cleanly detach inline edit first
  useEffect(() => {
    const onDetach = () => detachInlineEditing();
    window.addEventListener("kelostats:detach-inline-edit", onDetach);
    return () => window.removeEventListener("kelostats:detach-inline-edit", onDetach);
  }, [detachInlineEditing]);

  // Clean up inline editing when leaving edit mode
  useEffect(() => {
    if (!isEditing) {
      finishInlineEditing(false);
      setSnapGuideX(false);
      setSnapGuideY(false);
    }
  }, [isEditing, finishInlineEditing]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const scale = Math.max(scaleRef.current, 0.1);

      if (drag.kind === "move") {
        const moveDist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
        if (moveDist > 4 && activeBoxSelectRef.current?.compId === drag.id) {
          clearBoxSelection(true);
        }
        const dx = (e.clientX - drag.startX) / scale;
        const dy = (e.clientY - drag.startY) / scale;
        let nextX = Math.round(drag.origPos.x + dx);
        let nextY = Math.round(drag.origPos.y + dy);

        const centerX = nextX + drag.origPos.width / 2;
        const centerY = nextY + drag.origPos.height / 2;
        const hitX = Math.abs(centerX - CANVAS_WIDTH / 2) <= 10;
        const hitY = Math.abs(centerY - CANVAS_HEIGHT / 2) <= 10;
        if (hitX) nextX = Math.round(CANVAS_WIDTH / 2 - drag.origPos.width / 2);
        if (hitY) nextY = Math.round(CANVAS_HEIGHT / 2 - drag.origPos.height / 2);
        setSnapGuideX(hitX);
        setSnapGuideY(hitY);

        onUpdatePosition?.(drag.id, {
          ...drag.origPos,
          x: nextX,
          y: nextY,
        });
      } else if (drag.kind === "resize") {
        const dx = (e.clientX - drag.startX) / scale;
        const dy = (e.clientY - drag.startY) / scale;
        let { x, y, width, height } = drag.origPos;
        const minW = 60;
        const minH = 36;

        if (drag.dir.includes("e")) {
          width = Math.max(minW, Math.round(drag.origPos.width + dx));
        }
        if (drag.dir.includes("s")) {
          height = Math.max(minH, Math.round(drag.origPos.height + dy));
        }
        if (drag.dir.includes("w")) {
          const proposedW = Math.round(drag.origPos.width - dx);
          if (proposedW >= minW) {
            x = Math.round(drag.origPos.x + dx);
            width = proposedW;
          }
        }
        if (drag.dir.includes("n")) {
          const proposedH = Math.round(drag.origPos.height - dy);
          if (proposedH >= minH) {
            y = Math.round(drag.origPos.y + dy);
            height = proposedH;
          }
        }

        onUpdatePosition?.(drag.id, {
          ...drag.origPos,
          x,
          y,
          width,
          height,
        });
      } else if (drag.kind === "rotate") {
        const rad = Math.atan2(e.clientY - drag.centerY, e.clientX - drag.centerX);
        let deg = Math.round((rad * 180) / Math.PI + 90);
        if (e.shiftKey) {
          deg = Math.round(deg / 15) * 15;
        }
        onUpdateRotation?.(drag.id, deg);
      }
    };

    const onPointerUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setSnapGuideX(false);
        setSnapGuideY(false);
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [clearBoxSelection, onUpdatePosition, onUpdateRotation]);

  const startMove = (e: React.PointerEvent, comp: SlideComponentSpec) => {
    if (!isEditing || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    // Allow native mouse text selection while inline editing
    if (target?.closest("[data-inline-editing='1']")) {
      e.stopPropagation();
      return;
    }

    e.stopPropagation();
    if (activeInlineElRef.current) {
      finishInlineEditing(false);
    }
    const isInsideActiveGroup =
      activeBoxSelectRef.current &&
      activeBoxSelectRef.current.compId === comp.id &&
      target &&
      activeBoxSelectRef.current.el.contains(target);
    if (activeBoxSelectRef.current && !isInsideActiveGroup) {
      clearBoxSelection(true);
    }

    if (selectedComponentId !== comp.id || (selectedFieldKey && !isInsideActiveGroup)) {
      onSelectComponent?.(comp.id);
      onSelectField?.(comp.id, null);
    }

    onCommitHistory?.();
    dragRef.current = {
      kind: "move",
      id: comp.id,
      startX: e.clientX,
      startY: e.clientY,
      origPos: { ...comp.position },
    };
  };

  const startResize = (
    e: React.PointerEvent,
    comp: SlideComponentSpec,
    dir: ResizeDir
  ) => {
    e.stopPropagation();
    e.preventDefault();
    finishInlineEditing(false);
    onCommitHistory?.();
    dragRef.current = {
      kind: "resize",
      id: comp.id,
      dir,
      startX: e.clientX,
      startY: e.clientY,
      origPos: { ...comp.position },
    };
  };

  const startRotate = (e: React.PointerEvent, comp: SlideComponentSpec) => {
    e.stopPropagation();
    e.preventDefault();
    finishInlineEditing(false);
    const wrapper = (e.currentTarget as HTMLElement).closest("[data-edit-wrapper='1']") as HTMLElement | null;
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    onCommitHistory?.();
    dragRef.current = {
      kind: "rotate",
      id: comp.id,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
    };
  };

  const handleComponentDoubleClick = (
    e: React.MouseEvent,
    comp: SlideComponentSpec
  ) => {
    if (!isEditing) return;
    e.stopPropagation();
    e.preventDefault();

    const rootEl = compDomRefs.current[comp.id];
    if (!rootEl) return;

    // Ensure field keys are stamped cleanly before lookup
    stampComponentFieldKeys(rootEl, comp.content);

    const boxEl = rootEl.querySelector<HTMLElement>('[data-slide-content="1"] > div');
    const clickedEl = e.target as HTMLElement | null;
    const listEl =
      comp.type !== "text" ? clickedEl?.closest<HTMLElement>("ul, ol") ?? null : null;
    const isInsideList = Boolean(listEl && rootEl.contains(listEl));
    const isAlreadyListSelected = Boolean(
      isInsideList && activeBoxSelectRef.current?.el === listEl
    );

    // If the user double-clicks inside a list (<ul>/<ol> in bullet_list, panel, toc, etc.):
    // - 1st double-click highlights ALL items in that list in blue (never the heading!)
    //   and scopes toolbar styles strictly to that list group (`fields.items`).
    // - 2nd double-click on a specific item enters inline editing for that single item.
    //
    // Double-clicking a HEADING, subtitle, eyebrow, KPI value/label, quote, caption, or table cell
    // goes directly to inline editing + scoped styling of ONLY that single element!
    if (isInsideList && listEl && !isAlreadyListSelected) {
      if (activeInlineElRef.current) {
        finishInlineEditing(false);
      }
      clearBoxSelection(false);

      const listFieldKey = listEl.getAttribute("data-field-key") || "items";
      listEl.setAttribute("data-field-key", listFieldKey);

      onSelectComponent?.(comp.id);
      onSelectField?.(comp.id, listFieldKey);

      listEl.setAttribute("data-box-selected", "1");
      listEl.setAttribute("tabindex", "-1");
      listEl.style.userSelect = "text";
      listEl.style.outline = "none";

      const onBoxKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === "Escape") {
          ev.stopPropagation();
          ev.preventDefault();
          clearBoxSelection(true);
        }
      };
      listEl.addEventListener("keydown", onBoxKeyDown);

      activeBoxSelectRef.current = {
        el: listEl,
        compId: comp.id,
        cleanup: () => {
          listEl.removeEventListener("keydown", onBoxKeyDown);
        },
      };

      requestAnimationFrame(() => {
        if (activeBoxSelectRef.current?.el !== listEl || !listEl.isConnected) return;
        listEl.focus({ preventScroll: true });
        const range = document.createRange();
        range.selectNodeContents(listEl);
        const selection = window.getSelection();
        if (selection) {
          selection.removeAllRanges();
          selection.addRange(range);
        }
      });
      return;
    }

    if (activeBoxSelectRef.current) {
      clearBoxSelection(false);
    }

    let targetEl: HTMLElement | null = null;
    let contentKey: string | null = null;
    let fieldKey: string | null = null;

    // For TextBlock components, always edit & select the FULL block (all lines / paragraphs / lists)
    if (comp.type === "text" && boxEl) {
      targetEl = boxEl;
      fieldKey = "text";
      contentKey = "text";
      boxEl.setAttribute("data-field-key", "text");
      boxEl.setAttribute("data-content-key", "text");
    }

    if (!targetEl) {
      let candidate = e.target as HTMLElement | null;
      // Promote inline tags (<strong>, <em>, <span>, etc.) to their enclosing text block
      while (
        candidate &&
        candidate !== rootEl &&
        INLINE_FORMATTING_TAGS.has(candidate.tagName) &&
        candidate.parentElement &&
        candidate.parentElement !== rootEl
      ) {
        if (BLOCK_TEXT_TAGS.has(candidate.parentElement.tagName)) {
          candidate = candidate.parentElement;
          break;
        }
        candidate = candidate.parentElement;
      }

      while (candidate && candidate !== rootEl && !candidate.hasAttribute("data-field-key")) {
        candidate = candidate.parentElement;
      }

      if (!candidate || candidate === rootEl) {
        candidate = rootEl.querySelector<HTMLElement>("[data-field-key]");
      }
      if (!candidate) return;

      targetEl = candidate;
      fieldKey = targetEl.getAttribute("data-field-key");
      contentKey = targetEl.getAttribute("data-content-key");
    }

    if (!targetEl || !fieldKey) return;

    // Close any previous inline edit cleanly
    if (activeInlineElRef.current && activeInlineElRef.current.el !== targetEl) {
      finishInlineEditing(false);
    }

    onSelectComponent?.(comp.id);
    onSelectField?.(comp.id, fieldKey);

    const el = targetEl;
    const originalText = extractEditableText(el);

    el.setAttribute("contenteditable", "true");
    el.setAttribute("data-inline-editing", "1");
    el.style.outline = "none";
    el.style.cursor = "text";
    el.style.userSelect = "text";

    const selectAllText = () => {
      if (activeInlineElRef.current?.el !== el) return;
      el.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(el);
      const selection = window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
    };

    // Defer selection to next frame so browser default double-click word selection never shrinks it
    requestAnimationFrame(selectAllText);

    const onBlur = () => {
      finishInlineEditing(false);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      ev.stopPropagation();
      if (ev.key === "Escape") {
        ev.preventDefault();
        finishInlineEditing(true);
      } else if (
        ev.key === "Enter" &&
        !ev.shiftKey &&
        comp.type !== "text" &&
        el.tagName !== "P" &&
        el.tagName !== "BLOCKQUOTE" &&
        contentKey !== "body" &&
        contentKey !== "text"
      ) {
        ev.preventDefault();
        el.blur();
      }
    };

    el.addEventListener("blur", onBlur);
    el.addEventListener("keydown", onKeyDown);

    activeInlineElRef.current = {
      el,
      compId: comp.id,
      contentKey,
      originalText,
      cleanup: () => {
        el.removeEventListener("blur", onBlur);
        el.removeEventListener("keydown", onKeyDown);
      },
    };
  };

  const handleCanvasBackgroundMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isEditing) return;
    if (e.target === e.currentTarget) {
      clearBoxSelection(true);
      finishInlineEditing(false);
      onSelectComponent?.(null);
      onSelectField?.(null, null);
    }
  };

  // Scale handles inversely so they stay crisp and compact like Microsoft PowerPoint
  const inv = 1 / Math.max(canvasScale, 0.25);
  const handleSize = Math.round(9 * inv);
  const borderWidth = Math.max(1, 1.25 * inv);
  const stemHeight = Math.round(20 * inv);
  const rotateSize = Math.round(18 * inv);

  const overridesMap = spec.overrides ?? {};
  const dynamicCssBlocks: string[] = [];

  for (const comp of spec.components ?? []) {
    const safeId = sanitizeDomId(comp.id);
    const css = buildOverrideCss(safeId, overridesMap[comp.id], comp.style);
    if (css) dynamicCssBlocks.push(css);
  }

  return (
    <SlideLayout
      variant={variant}
      showDotCluster={spec.showDotCluster}
      background={spec.background}
      className={className}
      onScaleChange={handleScaleChange}
      onCanvasClick={handleCanvasBackgroundMouseDown}
    >
      {dynamicCssBlocks.length > 0 && (
        <style>{dynamicCssBlocks.join("\n")}</style>
      )}

      {/* Subtle Center Snap Guides during drag */}
      {isEditing && snapGuideX && (
        <div
          className="pointer-events-none absolute top-0 bottom-0"
          style={{
            left: CANVAS_WIDTH / 2,
            borderLeft: `${Math.max(1, 1.5 * inv)}px dashed #FF5148`,
            zIndex: 9998,
          }}
        />
      )}
      {isEditing && snapGuideY && (
        <div
          className="pointer-events-none absolute left-0 right-0"
          style={{
            top: CANVAS_HEIGHT / 2,
            borderTop: `${Math.max(1, 1.5 * inv)}px dashed #FF5148`,
            zIndex: 9998,
          }}
        />
      )}

      {(spec.components ?? []).map((comp) => {
        const Component = COMPONENT_REGISTRY[comp.type];
        if (!Component) return null;

        const safeId = sanitizeDomId(comp.id);
        const compOverride = overridesMap[comp.id];
        const mergedStyle: React.CSSProperties = {
          ...(comp.style ?? {}),
          ...(compOverride?.style ?? {}),
        };
        const rotation = compOverride?.rotation ?? 0;
        const isSelected = isEditing && selectedComponentId === comp.id;

        return (
          <div
            key={comp.id}
            data-edit-wrapper="1"
            onPointerDown={(e) => startMove(e, comp)}
            onDoubleClick={(e) => handleComponentDoubleClick(e, comp)}
            style={{
              position: "absolute",
              left: comp.position.x,
              top: comp.position.y,
              width: comp.position.width,
              height: comp.position.height,
              zIndex: isSelected
                ? Math.max(comp.position.zIndex ?? 1, 50)
                : comp.position.zIndex ?? 1,
              transform: rotation ? `rotate(${rotation}deg)` : undefined,
              transformOrigin: "center center",
              cursor: isEditing ? (isSelected ? "move" : "pointer") : "default",
            }}
          >
            {/* Inner Positioned Content Block (box styles + dynamic field keys) */}
            <div
              data-slide-comp={safeId}
              ref={(node) => {
                compDomRefs.current[comp.id] = node;
              }}
              className="w-full h-full"
            >
              <PositionedBlock
                position={{
                  x: 0,
                  y: 0,
                  width: comp.position.width,
                  height: comp.position.height,
                  zIndex: 1,
                }}
                alignment={comp.alignment}
                style={mergedStyle}
              >
                <div data-slide-content="1" className="w-full h-full">
                  <SlideComponentErrorBoundary>
                    <Component
                      {...(comp.content ?? {})}
                      {...(compOverride?.chart ?? {})}
                      {...(compOverride?.table ?? {})}
                      align={
                        mergedStyle.textAlign === "left" ||
                        mergedStyle.textAlign === "center" ||
                        mergedStyle.textAlign === "right"
                          ? mergedStyle.textAlign
                          : comp.content?.align ?? comp.alignment?.align
                      }
                    />
                  </SlideComponentErrorBoundary>
                </div>
              </PositionedBlock>
            </div>

            {/* Subtle Hover Outline in Edit Mode */}
            {isEditing && !isSelected && (
              <div
                className="pointer-events-none absolute inset-0 opacity-0 hover:opacity-100 transition-opacity"
                style={{
                  border: `${borderWidth}px dashed rgba(100,116,139,0.5)`,
                }}
              />
            )}

            {/* PowerPoint-style Selection Bounding Box: 8 white circles + top rotate handle */}
            {isSelected && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  border: `${borderWidth}px solid #94A3B8`,
                  zIndex: 100,
                }}
              >
                {/* Top-center rotate stem + circular rotate handle */}
                <div
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2"
                  style={{
                    bottom: "100%",
                    height: stemHeight,
                    borderLeft: `${borderWidth}px solid #94A3B8`,
                  }}
                />
                <button
                  type="button"
                  onPointerDown={(e) => startRotate(e, comp)}
                  title="Drag to rotate (hold Shift to snap 15°)"
                  aria-label="Rotate component"
                  className="pointer-events-auto absolute left-1/2 -translate-x-1/2 rounded-full bg-slate-500 hover:bg-slate-700 text-white shadow-sm flex items-center justify-center cursor-grab active:cursor-grabbing"
                  style={{
                    bottom: `calc(100% + ${stemHeight}px)`,
                    width: rotateSize,
                    height: rotateSize,
                    border: `${borderWidth}px solid #FFFFFF`,
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ width: rotateSize * 0.56, height: rotateSize * 0.56 }}
                  >
                    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                    <path d="M21 3v5h-5" />
                  </svg>
                </button>

                {/* 8 Circular White Resize Handles */}
                {HANDLE_SPECS.map(({ dir, cursor, style }) => (
                  <div
                    key={dir}
                    onPointerDown={(e) => startResize(e, comp, dir)}
                    className="pointer-events-auto absolute rounded-full bg-white hover:bg-slate-100 shadow-xs"
                    style={{
                      ...style,
                      width: handleSize,
                      height: handleSize,
                      transform: "translate(-50%, -50%)",
                      border: `${borderWidth}px solid #64748B`,
                      cursor,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </SlideLayout>
  );
}

export default SlideRenderer;
