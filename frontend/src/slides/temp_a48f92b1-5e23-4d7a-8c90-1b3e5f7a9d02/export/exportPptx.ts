"use client";

import type PptxGenJS from "pptxgenjs";
import {
  DEFAULT_BORDERS,
  DEFAULT_CHART,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_MEDIA,
  DEFAULT_PARAGRAPH,
  DEFAULT_TABLE,
} from "../properties";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  ComponentOverride,
  SlideComponentSpec,
  SlideSpec,
} from "../types";

// ------------------------------------------------------------------------------
// Canvas → PowerPoint 16:9 Widescreen Exact Conversion
// 1920px × 1080px === 13.3333in × 7.5in === 960pt × 540pt (exact 1px = 0.5pt)
// ------------------------------------------------------------------------------
const SLIDE_W_IN = 13.3333333;
const SLIDE_H_IN = 7.5;

const pxToIn = (px: number): number => (px / CANVAS_WIDTH) * SLIDE_W_IN;
const pxToPt = (px: number): number => Math.max(6, Math.round(px * 0.5 * 10) / 10);

function toHex(input: unknown, fallback: string = DEFAULT_COLORS.textPrimary): string {
  const raw = String(input ?? "").trim();
  if (!raw) return toHex(fallback, "000000");

  if (raw.startsWith("#")) {
    const h = raw.slice(1).trim();
    if (h.length === 3) {
      return `${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`.toUpperCase();
    }
    if (h.length >= 6) {
      return h.slice(0, 6).toUpperCase();
    }
  }

  const rgbMatch = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    const r = Math.min(255, Math.max(0, Number(rgbMatch[1]))).toString(16).padStart(2, "0");
    const g = Math.min(255, Math.max(0, Number(rgbMatch[2]))).toString(16).padStart(2, "0");
    const b = Math.min(255, Math.max(0, Number(rgbMatch[3]))).toString(16).padStart(2, "0");
    return `${r}${g}${b}`.toUpperCase();
  }

  if (fallback !== raw) return toHex(fallback, "000000");
  return "000000";
}

function parsePx(val: unknown, fallback: number): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const num = parseFloat(val);
    if (Number.isFinite(num)) return num;
  }
  return fallback;
}

function extractFontFace(fontFamily: unknown, fallback: string = DEFAULT_FONTS.families.sans): string {
  const raw = String(fontFamily ?? fallback);
  return raw.split(",")[0].replace(/['"]/g, "").trim() || "Arial";
}

function isBoldWeight(weight: unknown, defaultBold = false): boolean {
  if (weight === undefined || weight === null || weight === "") return defaultBold;
  if (weight === "bold" || weight === "bolder") return true;
  if (weight === "normal" || weight === "lighter") return false;
  const num = Number(weight);
  return Number.isFinite(num) ? num >= 600 : defaultBold;
}

function toPptAlign(align: unknown, fallback: "left" | "center" | "right" = "left"): "left" | "center" | "right" | "justify" {
  const a = String(align ?? fallback).toLowerCase();
  if (a === "center" || a === "right" || a === "justify" || a === "left") return a;
  return fallback;
}

function mergeStyle(
  comp: SlideComponentSpec,
  override?: ComponentOverride,
  fieldKey?: string
): React.CSSProperties {
  return {
    ...(comp.style ?? {}),
    ...(override?.style ?? {}),
    ...(fieldKey && override?.fields?.[fieldKey] ? override.fields[fieldKey] : {}),
  };
}

function baseTextProps(
  style: React.CSSProperties,
  defaults: {
    fontSizePx: number;
    color: string;
    bold?: boolean;
    align?: "left" | "center" | "right";
    fontFamily?: string;
  }
): Partial<PptxGenJS.TextPropsOptions> {
  const sizePx = style.fontSize ? parsePx(style.fontSize, defaults.fontSizePx) : defaults.fontSizePx;
  const textDec = String(style.textDecoration ?? "");
  const out: Partial<PptxGenJS.TextPropsOptions> = {
    fontFace: extractFontFace(style.fontFamily, defaults.fontFamily ?? DEFAULT_FONTS.families.sans),
    fontSize: pxToPt(sizePx),
    color: toHex(style.color ?? defaults.color, defaults.color),
    bold: isBoldWeight(style.fontWeight, Boolean(defaults.bold)),
    italic: style.fontStyle === "italic",
    underline: textDec.includes("underline") ? { style: "sng" } : undefined,
    strike: textDec.includes("line-through") ? "sngStrike" : undefined,
    align: toPptAlign(style.textAlign, defaults.align ?? "left"),
    margin: 0,
  };
  if (style.backgroundColor && String(style.backgroundColor).trim() && style.backgroundColor !== "transparent") {
    out.highlight = toHex(style.backgroundColor, DEFAULT_COLORS.background);
  }
  return out;
}

/**
 * Parses lightweight inline markdown (**bold**) into PptxGenJS rich text runs.
 */
function parseInlineMarkdownRuns(
  line: string,
  baseOpts: Partial<PptxGenJS.TextPropsOptions>,
  pptx: PptxGenJS
): PptxGenJS.TextProps[] {
  void pptx;
  const runs: PptxGenJS.TextProps[] = [];
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      runs.push({
        text: part.slice(2, -2),
        options: { ...baseOpts, bold: true },
      });
    } else {
      runs.push({
        text: part,
        options: { ...baseOpts },
      });
    }
  }
  return runs.length > 0 ? runs : [{ text: line, options: { ...baseOpts } }];
}

function buildMarkdownTextRuns(
  rawText: string,
  baseOpts: Partial<PptxGenJS.TextPropsOptions>,
  isMarkdown: boolean,
  pptx: PptxGenJS
): PptxGenJS.TextProps[] {
  const lines = String(rawText ?? "").replace(/\r\n/g, "\n").split("\n");
  if (!isMarkdown) {
    return lines.map((line, i) => ({
      text: line,
      options: { ...baseOpts, breakLine: i < lines.length - 1 },
    }));
  }

  const runs: PptxGenJS.TextProps[] = [];
  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const isLast = idx === lines.length - 1;
    if (!trimmed) {
      if (!isLast) runs.push({ text: "", options: { ...baseOpts, breakLine: true } });
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);

    if (bulletMatch) {
      const lineRuns = parseInlineMarkdownRuns(bulletMatch[1], { ...baseOpts, bullet: true }, pptx);
      lineRuns[lineRuns.length - 1].options = {
        ...lineRuns[lineRuns.length - 1].options,
        breakLine: !isLast,
      };
      runs.push(...lineRuns);
    } else if (orderedMatch) {
      const lineRuns = parseInlineMarkdownRuns(
        orderedMatch[2],
        { ...baseOpts, bullet: { type: "number" } },
        pptx
      );
      lineRuns[lineRuns.length - 1].options = {
        ...lineRuns[lineRuns.length - 1].options,
        breakLine: !isLast,
      };
      runs.push(...lineRuns);
    } else {
      const lineRuns = parseInlineMarkdownRuns(trimmed, baseOpts, pptx);
      lineRuns[lineRuns.length - 1].options = {
        ...lineRuns[lineRuns.length - 1].options,
        breakLine: !isLast,
      };
      runs.push(...lineRuns);
    }
  });

  return runs.length > 0 ? runs : [{ text: "", options: { ...baseOpts } }];
}

function getBoxIn(comp: SlideComponentSpec) {
  return {
    x: pxToIn(comp.position.x),
    y: pxToIn(comp.position.y),
    w: Math.max(0.05, pxToIn(comp.position.width)),
    h: Math.max(0.05, pxToIn(comp.position.height)),
  };
}

function getChartSeries(content: Record<string, any>) {
  const labels: string[] = Array.isArray(content.labels)
    ? content.labels.map(String)
    : Array.isArray(content.data) && content.xKey
      ? content.data.map((r: any) => String(r?.[content.xKey] ?? ""))
      : [];

  let datasets: Array<{ label: string; data: number[]; color?: string }> = [];
  if (Array.isArray(content.datasets) && content.datasets.length > 0) {
    datasets = content.datasets.map((ds: any) => ({
      label: String(ds?.label ?? ""),
      data: Array.isArray(ds?.data) ? ds.data.map((n: any) => Number(n) || 0) : [],
      color: ds?.color,
    }));
  } else if (Array.isArray(content.data) && content.yKey) {
    datasets = [
      {
        label: String(content.yKey),
        data: content.data.map((r: any) => Number(r?.[content.yKey]) || 0),
      },
    ];
  }

  return { labels, datasets };
}

function getPieSeries(content: Record<string, any>) {
  const labels: string[] = Array.isArray(content.labels)
    ? content.labels.map(String)
    : Array.isArray(content.data) && content.nameKey
      ? content.data.map((r: any) => String(r?.[content.nameKey] ?? ""))
      : [];

  const values: number[] = Array.isArray(content.values)
    ? content.values.map((v: any) => Number(v) || 0)
    : Array.isArray(content.data) && content.valueKey
      ? content.data.map((r: any) => Number(r?.[content.valueKey]) || 0)
      : [];

  return { labels, values };
}

function renderComponent(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  comp: SlideComponentSpec,
  override?: ComponentOverride
) {
  const content = comp.content ?? {};
  const { x, y, w, h } = getBoxIn(comp);
  const rotate = override?.rotation ?? 0;
  const compStyle = mergeStyle(comp, override);
  const defaultAlign = toPptAlign(
    compStyle.textAlign ?? content.align ?? comp.alignment?.align,
    DEFAULT_PARAGRAPH.align
  ) as "left" | "center" | "right";

  // Optional component-level background fill
  if (
    compStyle.backgroundColor &&
    String(compStyle.backgroundColor).trim() &&
    compStyle.backgroundColor !== "transparent" &&
    !["kpi_card", "panel", "comparison", "quote", "divider", "progress_bars"].includes(comp.type)
  ) {
    slide.addShape(pptx.ShapeType.rect, {
      x,
      y,
      w,
      h,
      fill: { color: toHex(compStyle.backgroundColor, DEFAULT_COLORS.background) },
      line: { type: "none" },
      rotate,
    });
  }

  switch (comp.type) {
    case "cover": {
      const titleStyle = mergeStyle(comp, override, "title");
      const titleOpts = baseTextProps(titleStyle, {
        fontSizePx: DEFAULT_FONTS.sizes.cover.title,
        color: DEFAULT_COLORS.textPrimary,
        bold: true,
        align: defaultAlign,
      });
      const barW = pxToIn(content.accentWidth ?? DEFAULT_BORDERS.accentBar.coverWidth);
      const barH = pxToIn(DEFAULT_BORDERS.accentBar.coverHeight);
      const barX =
        defaultAlign === "center" ? x + (w - barW) / 2 : defaultAlign === "right" ? x + w - barW : x;

      let cy = y + h * 0.14;
      const titleH = Math.min(h * 0.45, pxToIn(DEFAULT_FONTS.sizes.cover.title * 2.2));
      slide.addText(String(content.title ?? ""), {
        ...titleOpts,
        x,
        y: cy,
        w,
        h: titleH,
        valign: "bottom",
        rotate,
      });
      cy += titleH + pxToIn(28);

      slide.addShape(pptx.ShapeType.rect, {
        x: barX,
        y: cy,
        w: barW,
        h: barH,
        fill: { color: toHex(DEFAULT_COLORS.accent) },
        line: { type: "none" },
      });
      cy += barH + pxToIn(30);

      if (content.companyName) {
        const opts = baseTextProps(mergeStyle(comp, override, "companyName"), {
          fontSizePx: DEFAULT_FONTS.sizes.cover.companyName,
          color: DEFAULT_COLORS.textPrimary,
          bold: true,
          align: defaultAlign,
        });
        slide.addText(String(content.companyName), {
          ...opts,
          x,
          y: cy,
          w,
          h: pxToIn(52),
        });
        cy += pxToIn(56);
      }
      if (content.author) {
        const opts = baseTextProps(mergeStyle(comp, override, "author"), {
          fontSizePx: DEFAULT_FONTS.sizes.cover.author,
          color: DEFAULT_COLORS.textSecondary,
          align: defaultAlign,
        });
        slide.addText(String(content.author).toUpperCase(), {
          ...opts,
          x,
          y: cy,
          w,
          h: pxToIn(34),
        });
        cy += pxToIn(38);
      }
      if (content.subtitle) {
        const opts = baseTextProps(mergeStyle(comp, override, "subtitle"), {
          fontSizePx: DEFAULT_FONTS.sizes.cover.subtitle,
          color: DEFAULT_COLORS.textMuted,
          align: defaultAlign,
        });
        slide.addText(String(content.subtitle).toUpperCase(), {
          ...opts,
          x,
          y: cy,
          w,
          h: pxToIn(32),
        });
      }
      break;
    }

    case "header": {
      const dark = Boolean(content.dark);
      let cy = y;
      if (content.eyebrow) {
        const opts = baseTextProps(mergeStyle(comp, override, "eyebrow"), {
          fontSizePx: DEFAULT_FONTS.sizes.header.eyebrow,
          color: DEFAULT_COLORS.accent,
          bold: true,
          align: defaultAlign,
        });
        slide.addText(String(content.eyebrow).toUpperCase(), {
          ...opts,
          x,
          y: cy,
          w,
          h: pxToIn(28),
        });
        cy += pxToIn(30);
      }

      const titleSizePx = content.titleSize ?? DEFAULT_FONTS.sizes.header.title;
      const titleOpts = baseTextProps(mergeStyle(comp, override, "title"), {
        fontSizePx: titleSizePx,
        color: dark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary,
        bold: true,
        align: defaultAlign,
      });
      const titleH = pxToIn(titleSizePx * 1.35);
      slide.addText(String(content.title ?? ""), {
        ...titleOpts,
        x,
        y: cy,
        w,
        h: titleH,
        rotate,
      });
      cy += titleH + pxToIn(12);

      if (content.showAccentBar !== false) {
        const barW = pxToIn(content.accentWidth ?? DEFAULT_BORDERS.accentBar.headerWidth);
        const barH = pxToIn(DEFAULT_BORDERS.accentBar.headerHeight);
        const barX =
          defaultAlign === "center" ? x + (w - barW) / 2 : defaultAlign === "right" ? x + w - barW : x;
        slide.addShape(pptx.ShapeType.rect, {
          x: barX,
          y: cy,
          w: barW,
          h: barH,
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
        cy += barH + pxToIn(16);
      }

      if (content.subtitle) {
        const opts = baseTextProps(mergeStyle(comp, override, "subtitle"), {
          fontSizePx: DEFAULT_FONTS.sizes.header.subtitle,
          color: dark ? DEFAULT_COLORS.textDarkSecondary : DEFAULT_COLORS.textSecondary,
          align: defaultAlign,
        });
        slide.addText(String(content.subtitle), {
          ...opts,
          x,
          y: cy,
          w,
          h: Math.max(pxToIn(36), y + h - cy),
          valign: "top",
        });
      }
      break;
    }

    case "text": {
      const role = String(content.role ?? "body") as keyof typeof DEFAULT_FONTS.sizes.text;
      const roleSize = DEFAULT_FONTS.sizes.text[role] ?? DEFAULT_FONTS.sizes.text.body;
      const isBoldRole = role === "title" || role === "heading" || role === "eyebrow";
      const textStyle = mergeStyle(comp, override, "text");
      const rawText = content.uppercase || role === "eyebrow"
        ? String(content.text ?? "").toUpperCase()
        : String(content.text ?? "");
      const opts = baseTextProps(textStyle, {
        fontSizePx: content.fontSize ?? roleSize,
        color:
          content.color ??
          (role === "eyebrow"
            ? DEFAULT_COLORS.accent
            : content.dark
              ? DEFAULT_COLORS.textInverse
              : DEFAULT_COLORS.textSecondary),
        bold: content.bold ?? isBoldRole,
        align: defaultAlign,
      });
      const runs = buildMarkdownTextRuns(rawText, opts, Boolean(content.markdown), pptx);
      slide.addText(runs, {
        x,
        y,
        w,
        h,
        valign: comp.alignment?.verticalAlign === "center" ? "middle" : comp.alignment?.verticalAlign === "bottom" ? "bottom" : "top",
        align: opts.align,
        rotate,
        margin: 0,
      });
      break;
    }

    case "bullet_list": {
      const dark = Boolean(content.dark);
      const bodySizePx = content.fontSize ?? DEFAULT_FONTS.sizes.bullet_list.body;
      const marker = content.marker ?? DEFAULT_PARAGRAPH.markers.bullet;
      let cy = y;

      if (content.title) {
        const titleSizePx = Math.round(bodySizePx * DEFAULT_FONTS.sizes.bullet_list.titleRatio);
        const titleOpts = baseTextProps(mergeStyle(comp, override, "title"), {
          fontSizePx: titleSizePx,
          color: dark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary,
          bold: true,
          align: "left",
        });
        slide.addText(String(content.title), {
          ...titleOpts,
          x,
          y: cy,
          w,
          h: pxToIn(titleSizePx * 1.4),
        });
        cy += pxToIn(titleSizePx * 1.45);
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y: cy,
          w: pxToIn(DEFAULT_BORDERS.accentBar.sectionUnderlineWidth),
          h: pxToIn(DEFAULT_BORDERS.accentBar.sectionUnderlineHeight),
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
        cy += pxToIn(20);
      }

      const items: Array<any> = Array.isArray(content.items) ? content.items : [];
      const listStyle = mergeStyle(comp, override, "items");
      const listBaseOpts = baseTextProps(listStyle, {
        fontSizePx: bodySizePx,
        color: dark ? DEFAULT_COLORS.textDarkLight : DEFAULT_COLORS.textSecondary,
        align: "left",
      });

      const runs: PptxGenJS.TextProps[] = [];
      items.forEach((raw, idx) => {
        const item = typeof raw === "string" ? { text: raw } : raw ?? {};
        const itemStyle = override?.fields?.[`items_${idx}`]
          ? { ...listStyle, ...override.fields[`items_${idx}`] }
          : listStyle;
        const itemOpts = baseTextProps(itemStyle, {
          fontSizePx: bodySizePx,
          color: dark ? DEFAULT_COLORS.textDarkLight : DEFAULT_COLORS.textSecondary,
          align: listBaseOpts.align as "left" | "center" | "right",
        });
        const prefix =
          marker === "number"
            ? `${String(idx + 1).padStart(2, "0")}. `
            : marker === "dot"
              ? "• "
              : marker === "bar"
                ? "— "
                : "▪ ";

        runs.push({
          text: prefix,
          options: { ...itemOpts, color: toHex(DEFAULT_COLORS.accent), bold: true },
        });
        if (item.label) {
          runs.push({
            text: `${item.label}: `,
            options: {
              ...itemOpts,
              bold: true,
              color: toHex(dark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary),
            },
          });
        }
        runs.push({
          text: String(item.text ?? ""),
          options: {
            ...itemOpts,
            breakLine: idx < items.length - 1,
          },
        });
      });

      if (runs.length > 0) {
        slide.addText(runs, {
          x,
          y: cy,
          w,
          h: Math.max(0.2, y + h - cy),
          valign: "top",
          paraSpaceAfter: pxToPt(DEFAULT_PARAGRAPH.gap.bulletItems),
          margin: 0,
        });
      }
      break;
    }

    case "toc": {
      const dark = Boolean(content.dark);
      const items: Array<any> = Array.isArray(content.items) ? content.items : [];
      const rowH = items.length > 0 ? h / items.length : h;
      const baseSize = content.fontSize ?? DEFAULT_FONTS.sizes.toc.item;

      items.forEach((item, idx) => {
        const ry = y + idx * rowH;
        const num = String(item?.number ?? `${String(idx + 1).padStart(2, "0")}.`);
        slide.addText(num, {
          x,
          y: ry,
          w: pxToIn(96),
          h: rowH * 0.75,
          fontFace: extractFontFace(compStyle.fontFamily),
          fontSize: pxToPt(baseSize),
          bold: true,
          color: toHex(DEFAULT_COLORS.accent),
          margin: 0,
        });
        slide.addText(String(item?.title ?? ""), {
          x: x + pxToIn(106),
          y: ry,
          w: w - pxToIn(110),
          h: rowH * 0.5,
          fontFace: extractFontFace(compStyle.fontFamily),
          fontSize: pxToPt(baseSize),
          bold: true,
          color: toHex(dark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary),
          margin: 0,
        });
        if (item?.description) {
          slide.addText(String(item.description), {
            x: x + pxToIn(106),
            y: ry + rowH * 0.45,
            w: w - pxToIn(110),
            h: rowH * 0.42,
            fontFace: extractFontFace(compStyle.fontFamily),
            fontSize: pxToPt(Math.max(DEFAULT_FONTS.sizes.toc.minDescription, baseSize * DEFAULT_FONTS.sizes.toc.descriptionRatio)),
            color: toHex(dark ? DEFAULT_COLORS.textDarkMuted : DEFAULT_COLORS.textSecondary),
            margin: 0,
          });
        }
        if (content.showDividers && idx < items.length - 1) {
          slide.addShape(pptx.ShapeType.line, {
            x,
            y: ry + rowH * 0.92,
            w,
            h: 0,
            line: { color: toHex(dark ? DEFAULT_COLORS.darkBorder : DEFAULT_COLORS.border), width: 1 },
          });
        }
      });
      break;
    }

    case "panel": {
      const variant = String(content.variant ?? "default");
      const isDark = variant === "dark";
      const fill =
        compStyle.backgroundColor
          ? toHex(compStyle.backgroundColor)
          : variant === "dark"
            ? toHex(DEFAULT_COLORS.darkSurface)
            : variant === "tinted"
              ? toHex(DEFAULT_COLORS.surfaceAlt)
              : variant === "muted"
                ? toHex(DEFAULT_COLORS.surface)
                : toHex(DEFAULT_COLORS.background);

      slide.addShape(pptx.ShapeType.rect, {
        x,
        y,
        w,
        h,
        fill: { color: fill },
        line: {
          color: toHex(isDark ? DEFAULT_COLORS.darkBorder : variant === "tinted" ? DEFAULT_COLORS.tintedBorder : DEFAULT_COLORS.border),
          width: DEFAULT_BORDERS.card.borderWidth,
        },
        rotate,
      });

      if (variant === "accent_top") {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w,
          h: pxToIn(DEFAULT_BORDERS.card.accentTopWidth),
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
      } else if (variant === "accent_left") {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w: pxToIn(DEFAULT_BORDERS.card.accentLeftWidth),
          h,
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
      }

      const pad = pxToIn(content.padding ?? DEFAULT_PARAGRAPH.padding.panel);
      const ix = x + pad;
      const iw = Math.max(0.2, w - pad * 2);
      let cy = y + pad;

      if (content.eyebrow) {
        slide.addText(String(content.eyebrow).toUpperCase(), {
          ...baseTextProps(mergeStyle(comp, override, "eyebrow"), {
            fontSizePx: DEFAULT_FONTS.sizes.panel.eyebrow,
            color: DEFAULT_COLORS.accent,
            bold: true,
          }),
          x: ix,
          y: cy,
          w: iw,
          h: pxToIn(24),
        });
        cy += pxToIn(28);
      }

      if (content.title) {
        slide.addText(String(content.title), {
          ...baseTextProps(mergeStyle(comp, override, "title"), {
            fontSizePx: DEFAULT_FONTS.sizes.panel.title,
            color: isDark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary,
            bold: true,
          }),
          x: ix,
          y: cy,
          w: iw,
          h: pxToIn(42),
        });
        cy += pxToIn(48);
      }

      const footerReserve = content.footer ? pxToIn(38) : 0;
      const remainingH = Math.max(0.15, y + h - pad - footerReserve - cy);

      if (content.body) {
        const opts = baseTextProps(mergeStyle(comp, override, "body"), {
          fontSizePx: DEFAULT_FONTS.sizes.panel.body,
          color: isDark ? DEFAULT_COLORS.textDarkSecondary : DEFAULT_COLORS.textSecondary,
        });
        const runs = buildMarkdownTextRuns(String(content.body), opts, Boolean(content.markdown), pptx);
        const bodyH = Array.isArray(content.items) && content.items.length > 0 ? remainingH * 0.45 : remainingH;
        slide.addText(runs, { x: ix, y: cy, w: iw, h: bodyH, valign: "top", margin: 0 });
        cy += bodyH + pxToIn(12);
      }

      if (Array.isArray(content.items) && content.items.length > 0) {
        const itemOpts = baseTextProps(mergeStyle(comp, override, "items"), {
          fontSizePx: DEFAULT_FONTS.sizes.panel.item,
          color: isDark ? DEFAULT_COLORS.textDarkLight : DEFAULT_COLORS.textSecondary,
        });
        const runs: PptxGenJS.TextProps[] = [];
        content.items.forEach((txt: any, idx: number) => {
          runs.push({ text: "▪ ", options: { ...itemOpts, color: toHex(DEFAULT_COLORS.accent), bold: true } });
          runs.push({ text: String(txt ?? ""), options: { ...itemOpts, breakLine: idx < content.items.length - 1 } });
        });
        slide.addText(runs, {
          x: ix,
          y: cy,
          w: iw,
          h: Math.max(0.15, y + h - pad - footerReserve - cy),
          valign: "top",
          paraSpaceAfter: 6,
          margin: 0,
        });
      }

      if (content.footer) {
        slide.addText(String(content.footer), {
          ...baseTextProps(mergeStyle(comp, override, "footer"), {
            fontSizePx: DEFAULT_FONTS.sizes.panel.footer,
            color: isDark ? DEFAULT_COLORS.textDarkMuted : DEFAULT_COLORS.textMuted,
          }),
          x: ix,
          y: y + h - pad - pxToIn(26),
          w: iw,
          h: pxToIn(26),
        });
      }
      break;
    }

    case "kpi_card": {
      const variant = String(content.variant ?? "accent_top");
      const isDark = variant === "dark";
      const bg = compStyle.backgroundColor
        ? toHex(compStyle.backgroundColor)
        : isDark
          ? toHex(DEFAULT_COLORS.darkSurface)
          : variant === "tinted"
            ? toHex(DEFAULT_COLORS.surfaceAlt)
            : toHex(DEFAULT_COLORS.background);

      slide.addShape(pptx.ShapeType.rect, {
        x,
        y,
        w,
        h,
        fill: { color: bg },
        line: {
          color: toHex(isDark ? DEFAULT_COLORS.darkBorder : variant === "tinted" ? DEFAULT_COLORS.tintedBorder : DEFAULT_COLORS.border),
          width: DEFAULT_BORDERS.card.borderWidth,
        },
        rotate,
      });

      if (variant === "accent_top" || variant === "minimal") {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w,
          h: pxToIn(variant === "minimal" ? DEFAULT_BORDERS.card.accentTopMinimalWidth : DEFAULT_BORDERS.card.accentTopWidth),
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
      } else if (variant === "accent_left") {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w: pxToIn(DEFAULT_BORDERS.card.accentLeftWidth),
          h,
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
      }

      const pad = pxToIn(DEFAULT_PARAGRAPH.padding.kpiCard);
      const ix = x + pad;
      const iw = Math.max(0.2, w - pad * 2);

      slide.addText(String(content.label ?? "").toUpperCase(), {
        ...baseTextProps(mergeStyle(comp, override, "label"), {
          fontSizePx: DEFAULT_FONTS.sizes.kpi_card.label,
          color: isDark ? DEFAULT_COLORS.textDarkMuted : DEFAULT_COLORS.textMuted,
          bold: true,
        }),
        x: ix,
        y: y + pad,
        w: content.trend ? iw * 0.65 : iw,
        h: pxToIn(28),
      });

      if (content.trend) {
        const trendColor =
          content.trendDirection === "up"
            ? DEFAULT_COLORS.positive
            : content.trendDirection === "down"
              ? DEFAULT_COLORS.negative
              : DEFAULT_COLORS.textMuted;
        const arrow = content.trendDirection === "up" ? "▲ " : content.trendDirection === "down" ? "▼ " : "";
        slide.addText(`${arrow}${content.trend}`, {
          x: ix + iw * 0.62,
          y: y + pad,
          w: iw * 0.38,
          h: pxToIn(28),
          fontFace: extractFontFace(compStyle.fontFamily),
          fontSize: pxToPt(DEFAULT_FONTS.sizes.kpi_card.trend),
          bold: true,
          color: toHex(trendColor),
          align: "right",
          margin: 0,
        });
      }

      const valText = `${content.prefix ?? ""}${content.value ?? ""}${content.suffix ?? ""}`;
      slide.addText(valText, {
        ...baseTextProps(mergeStyle(comp, override, "value"), {
          fontSizePx: DEFAULT_FONTS.sizes.kpi_card.value,
          color: isDark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary,
          bold: true,
        }),
        x: ix,
        y: y + pad + pxToIn(38),
        w: iw,
        h: Math.max(pxToIn(56), h - pad * 2 - pxToIn(content.subtext ? 72 : 40)),
        valign: "middle",
      });

      if (content.subtext) {
        slide.addText(String(content.subtext), {
          ...baseTextProps(mergeStyle(comp, override, "subtext"), {
            fontSizePx: DEFAULT_FONTS.sizes.kpi_card.subtext,
            color: isDark ? DEFAULT_COLORS.textDarkSecondary : DEFAULT_COLORS.textSecondary,
          }),
          x: ix,
          y: y + h - pad - pxToIn(28),
          w: iw,
          h: pxToIn(28),
        });
      }
      break;
    }

    case "table": {
      const headerVariant = (content.headerVariant ?? DEFAULT_TABLE.headerVariant) as "dark" | "accent" | "minimal";
      const striped = content.striped ?? DEFAULT_TABLE.striped;
      const compact = content.compact ?? DEFAULT_TABLE.compact;
      const cols = (Array.isArray(content.columns) ? content.columns : []).map((col: any) =>
        typeof col === "string"
          ? { key: col, label: col, align: DEFAULT_PARAGRAPH.align }
          : { key: col?.key ?? col?.label ?? "", label: col?.label ?? col?.key ?? "", align: col?.align ?? DEFAULT_PARAGRAPH.align }
      );
      const rows: Array<any> = Array.isArray(content.rows) ? content.rows : [];
      let cy = y;

      if (content.title) {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y: cy + pxToIn(3),
          w: pxToIn(DEFAULT_TABLE.titleBarWidth),
          h: pxToIn(DEFAULT_TABLE.titleBarHeight),
          fill: { color: toHex(DEFAULT_TABLE.titleBarColor) },
          line: { type: "none" },
        });
        slide.addText(String(content.title), {
          ...baseTextProps(mergeStyle(comp, override, "title"), {
            fontSizePx: DEFAULT_TABLE.sizes.title,
            color: DEFAULT_TABLE.rows.primaryCellColor,
            bold: true,
          }),
          x: x + pxToIn(16),
          y: cy,
          w: w - pxToIn(16),
          h: pxToIn(36),
        });
        cy += pxToIn(46);
      }

      const headerColors = DEFAULT_TABLE.headers[headerVariant];
      const headerSizePx = compact ? DEFAULT_TABLE.sizes.headerCompact : DEFAULT_TABLE.sizes.headerRegular;
      const bodySizePx = compact ? DEFAULT_TABLE.sizes.bodyCompact : DEFAULT_TABLE.sizes.bodyRegular;
      const captionH = content.caption ? pxToIn(30) : 0;

      const tableRows: PptxGenJS.TableRow[] = [];
      if (cols.length > 0) {
        tableRows.push(
          cols.map((col) => ({
            text: String(col.label).toUpperCase(),
            options: {
              fill: {
                color: headerColors.backgroundColor === "transparent"
                  ? toHex(DEFAULT_COLORS.background)
                  : toHex(headerColors.backgroundColor),
              },
              color: toHex(headerColors.color),
              bold: true,
              fontSize: pxToPt(headerSizePx),
              fontFace: extractFontFace(compStyle.fontFamily),
              align: toPptAlign(col.align, "left"),
              valign: "middle",
            },
          }))
        );
      }

      rows.forEach((row, rIdx) => {
        const isArr = Array.isArray(row);
        const bg = striped && rIdx % 2 === 1 ? DEFAULT_TABLE.rows.stripedBg : DEFAULT_TABLE.rows.defaultBg;
        tableRows.push(
          cols.map((col, cIdx) => {
            const rawVal = isArr ? row[cIdx] : row?.[col.key];
            return {
              text: rawVal === null || rawVal === undefined ? "" : String(rawVal),
              options: {
                fill: { color: toHex(bg) },
                color: toHex(cIdx === 0 ? DEFAULT_TABLE.rows.primaryCellColor : DEFAULT_TABLE.rows.secondaryCellColor),
                bold: cIdx === 0,
                fontSize: pxToPt(bodySizePx),
                fontFace: extractFontFace(compStyle.fontFamily),
                align: toPptAlign(col.align, "left"),
                valign: "middle",
              },
            };
          })
        );
      });

      if (tableRows.length > 0) {
        slide.addTable(tableRows, {
          x,
          y: cy,
          w,
          h: Math.max(0.4, y + h - captionH - cy),
          border: { pt: 0.75, color: toHex(DEFAULT_TABLE.borderColor) },
          fontFace: extractFontFace(compStyle.fontFamily),
          margin: compact ? 3 : 5,
        });
      }

      if (content.caption) {
        slide.addText(String(content.caption), {
          ...baseTextProps(mergeStyle(comp, override, "caption"), {
            fontSizePx: DEFAULT_TABLE.sizes.caption,
            color: DEFAULT_COLORS.textMuted,
          }),
          x,
          y: y + h - pxToIn(26),
          w,
          h: pxToIn(26),
        });
      }
      break;
    }

    case "bar_chart":
    case "line_chart": {
      const isLine = comp.type === "line_chart";
      const bordered = content.bordered !== false;
      const pad = bordered ? pxToIn(DEFAULT_PARAGRAPH.padding.chartCard) : 0;

      if (bordered) {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w,
          h,
          fill: { color: toHex(DEFAULT_COLORS.background) },
          line: { color: toHex(DEFAULT_COLORS.border), width: DEFAULT_BORDERS.card.borderWidth },
        });
      }

      let cy = y + pad;
      const ix = x + pad;
      const iw = Math.max(0.5, w - pad * 2);

      if (content.title) {
        slide.addShape(pptx.ShapeType.rect, {
          x: ix,
          y: cy + pxToIn(3),
          w: pxToIn(DEFAULT_BORDERS.accentBar.chartTitleBarWidth),
          h: pxToIn(DEFAULT_BORDERS.accentBar.chartTitleBarHeight),
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
        slide.addText(String(content.title), {
          ...baseTextProps(mergeStyle(comp, override, "title"), {
            fontSizePx: DEFAULT_FONTS.sizes.chart.title,
            color: DEFAULT_COLORS.textPrimary,
            bold: true,
          }),
          x: ix + pxToIn(14),
          y: cy,
          w: iw - pxToIn(14),
          h: pxToIn(32),
        });
        cy += pxToIn(34);
      }

      if (content.subtitle) {
        slide.addText(String(content.subtitle), {
          ...baseTextProps(mergeStyle(comp, override, "subtitle"), {
            fontSizePx: DEFAULT_FONTS.sizes.chart.subtitle,
            color: DEFAULT_COLORS.textMuted,
          }),
          x: ix + pxToIn(14),
          y: cy,
          w: iw - pxToIn(14),
          h: pxToIn(24),
        });
        cy += pxToIn(28);
      }

      const { labels, datasets } = getChartSeries(content);
      const palette: string[] =
        Array.isArray(content.colors) && content.colors.length > 0
          ? content.colors
          : [...DEFAULT_COLORS.chartPalette];

      if (labels.length > 0 && datasets.length > 0) {
        const chartData = datasets.map((ds) => ({
          name: ds.label || "Series",
          labels,
          values: ds.data,
        }));
        const chartType = isLine
          ? content.area
            ? pptx.ChartType.area
            : pptx.ChartType.line
          : pptx.ChartType.bar;

        slide.addChart(chartType, chartData, {
          x: ix,
          y: cy,
          w: iw,
          h: Math.max(0.6, y + h - pad - cy),
          chartColors: datasets.map((ds, i) => toHex(ds.color ?? palette[i % palette.length])),
          barDir: !isLine && content.horizontal ? "bar" : "col",
          barGrouping: !isLine && content.stacked ? "stacked" : "clustered",
          showLegend: content.showLegend ?? datasets.length > 1,
          legendPos: "b",
          legendFontSize: pxToPt(DEFAULT_FONTS.sizes.chart.legend),
          showValue: Boolean(content.showValues),
          dataLabelFontSize: pxToPt(DEFAULT_FONTS.sizes.chart.datalabel),
          catAxisLabelFontSize: pxToPt(DEFAULT_FONTS.sizes.chart.axisTick),
          valAxisLabelFontSize: pxToPt(DEFAULT_FONTS.sizes.chart.axisTick),
          lineSmooth: Boolean(content.smooth),
          valGridLine: { color: toHex(DEFAULT_CHART.common.gridColor), size: 0.5 },
          catGridLine: { style: "none" },
          lineSize: isLine ? 2.5 : undefined,
        });
      }
      break;
    }

    case "pie_chart":
    case "doughnut_chart": {
      const isDoughnut = comp.type === "doughnut_chart" || Boolean(content.doughnut);
      const bordered = content.bordered !== false;
      const pad = bordered ? pxToIn(DEFAULT_PARAGRAPH.padding.chartCard) : 0;

      if (bordered) {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w,
          h,
          fill: { color: toHex(DEFAULT_COLORS.background) },
          line: { color: toHex(DEFAULT_COLORS.border), width: DEFAULT_BORDERS.card.borderWidth },
        });
      }

      let cy = y + pad;
      const ix = x + pad;
      const iw = Math.max(0.5, w - pad * 2);

      if (content.title) {
        slide.addShape(pptx.ShapeType.rect, {
          x: ix,
          y: cy + pxToIn(3),
          w: pxToIn(DEFAULT_BORDERS.accentBar.chartTitleBarWidth),
          h: pxToIn(DEFAULT_BORDERS.accentBar.chartTitleBarHeight),
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
        slide.addText(String(content.title), {
          ...baseTextProps(mergeStyle(comp, override, "title"), {
            fontSizePx: DEFAULT_FONTS.sizes.chart.title,
            color: DEFAULT_COLORS.textPrimary,
            bold: true,
          }),
          x: ix + pxToIn(14),
          y: cy,
          w: iw - pxToIn(14),
          h: pxToIn(32),
        });
        cy += pxToIn(34);
      }

      if (content.subtitle) {
        slide.addText(String(content.subtitle), {
          ...baseTextProps(mergeStyle(comp, override, "subtitle"), {
            fontSizePx: DEFAULT_FONTS.sizes.chart.subtitle,
            color: DEFAULT_COLORS.textMuted,
          }),
          x: ix + pxToIn(14),
          y: cy,
          w: iw - pxToIn(14),
          h: pxToIn(24),
        });
        cy += pxToIn(28);
      }

      const { labels, values } = getPieSeries(content);
      const palette: string[] =
        Array.isArray(content.colors) && content.colors.length > 0
          ? content.colors
          : [...DEFAULT_COLORS.chartPalette];

      if (labels.length > 0 && values.length > 0) {
        slide.addChart(isDoughnut ? pptx.ChartType.doughnut : pptx.ChartType.pie, [
          {
            name: String(content.title ?? "Series"),
            labels,
            values,
          },
        ], {
          x: ix,
          y: cy,
          w: iw,
          h: Math.max(0.6, y + h - pad - cy),
          chartColors: labels.map((_, i) => toHex(palette[i % palette.length])),
          holeSize: isDoughnut ? 58 : undefined,
          showLegend: true,
          legendPos: "r",
          legendFontSize: pxToPt(DEFAULT_FONTS.sizes.chart.pieLegend),
          showPercent: content.showPercentages !== false,
          showValue: content.showPercentages === false,
          dataLabelColor: "FFFFFF",
          dataLabelFontSize: pxToPt(DEFAULT_FONTS.sizes.chart.datalabel),
        });
      }
      break;
    }

    case "quote": {
      const variant = String(content.variant ?? "accent_left");
      const isDark = variant === "dark";
      const isCentered = variant === "centered";

      if (isDark) {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w,
          h,
          fill: { color: toHex(DEFAULT_COLORS.darkSurface) },
          line: { type: "none" },
        });
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w,
          h: pxToIn(DEFAULT_BORDERS.card.accentTopWidth),
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
      } else if (!isCentered) {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w: pxToIn(DEFAULT_BORDERS.card.accentLeftWidth),
          h,
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
      }

      const padX = pxToIn(isDark ? DEFAULT_PARAGRAPH.padding.quoteDark : DEFAULT_PARAGRAPH.padding.quoteLeftPad);
      const quoteAlign = isCentered ? "center" : defaultAlign;
      slide.addText(`“${content.quote ?? ""}”`, {
        ...baseTextProps(mergeStyle(comp, override, "quote"), {
          fontSizePx: DEFAULT_FONTS.sizes.quote.text,
          color: isDark ? DEFAULT_COLORS.textInverse : DEFAULT_COLORS.textPrimary,
          fontFamily: DEFAULT_FONTS.families.serif,
          align: quoteAlign,
        }),
        italic: true,
        x: x + padX,
        y: y + pxToIn(24),
        w: Math.max(0.3, w - padX * (isCentered || isDark ? 2 : 1.3)),
        h: Math.max(0.4, h - pxToIn(content.author ? 88 : 40)),
        valign: "middle",
      });

      if (content.author) {
        const meta = content.role ? `${content.author} — ${content.role}` : String(content.author);
        slide.addText(meta, {
          ...baseTextProps(mergeStyle(comp, override, "author"), {
            fontSizePx: DEFAULT_FONTS.sizes.quote.author,
            color: isDark ? DEFAULT_COLORS.textDarkSecondary : DEFAULT_COLORS.accent,
            bold: true,
            align: quoteAlign,
          }),
          x: x + padX,
          y: y + h - pxToIn(52),
          w: Math.max(0.3, w - padX * (isCentered || isDark ? 2 : 1.3)),
          h: pxToIn(32),
        });
      }
      break;
    }

    case "timeline": {
      const steps: Array<any> = Array.isArray(content.steps) ? content.steps : [];
      if (steps.length === 0) break;
      const vertical = content.orientation === "vertical";

      if (vertical) {
        const rowH = h / steps.length;
        const nodeSz = pxToIn(48);
        steps.forEach((step, idx) => {
          const sy = y + idx * rowH;
          const upcoming = step?.status === "upcoming";
          slide.addShape(pptx.ShapeType.rect, {
            x,
            y: sy,
            w: nodeSz,
            h: nodeSz,
            fill: { color: toHex(upcoming ? DEFAULT_COLORS.surface : DEFAULT_COLORS.accent) },
            line: { color: toHex(upcoming ? DEFAULT_COLORS.borderStrong : DEFAULT_COLORS.accent), width: 1.5 },
          });
          slide.addText(String(idx + 1).padStart(2, "0"), {
            x,
            y: sy,
            w: nodeSz,
            h: nodeSz,
            align: "center",
            valign: "middle",
            bold: true,
            fontSize: pxToPt(DEFAULT_FONTS.sizes.timeline.verticalNode),
            color: toHex(upcoming ? DEFAULT_COLORS.textMuted : DEFAULT_COLORS.textInverse),
            margin: 0,
          });
          slide.addText(String(step?.title ?? ""), {
            x: x + nodeSz + pxToIn(20),
            y: sy,
            w: Math.max(0.3, w - nodeSz - pxToIn(20)),
            h: pxToIn(34),
            bold: true,
            fontSize: pxToPt(DEFAULT_FONTS.sizes.timeline.verticalTitle),
            color: toHex(DEFAULT_COLORS.textPrimary),
            margin: 0,
          });
          if (step?.description) {
            slide.addText(String(step.description), {
              x: x + nodeSz + pxToIn(20),
              y: sy + pxToIn(34),
              w: Math.max(0.3, w - nodeSz - pxToIn(20)),
              h: Math.max(0.15, rowH - pxToIn(40)),
              fontSize: pxToPt(DEFAULT_FONTS.sizes.timeline.verticalDescription),
              color: toHex(DEFAULT_COLORS.textSecondary),
              margin: 0,
            });
          }
        });
      } else {
        const colW = w / steps.length;
        const nodeSz = pxToIn(52);
        slide.addShape(pptx.ShapeType.line, {
          x: x + nodeSz / 2,
          y: y + nodeSz / 2,
          w: Math.max(0.1, w - nodeSz),
          h: 0,
          line: { color: toHex(DEFAULT_COLORS.borderStrong), width: 2 },
        });
        steps.forEach((step, idx) => {
          const sx = x + idx * colW;
          const upcoming = step?.status === "upcoming";
          slide.addShape(pptx.ShapeType.rect, {
            x: sx,
            y,
            w: nodeSz,
            h: nodeSz,
            fill: { color: toHex(upcoming ? DEFAULT_COLORS.surface : DEFAULT_COLORS.accent) },
            line: { color: toHex(upcoming ? DEFAULT_COLORS.borderStrong : DEFAULT_COLORS.accent), width: 1.5 },
          });
          slide.addText(String(idx + 1).padStart(2, "0"), {
            x: sx,
            y,
            w: nodeSz,
            h: nodeSz,
            align: "center",
            valign: "middle",
            bold: true,
            fontSize: pxToPt(DEFAULT_FONTS.sizes.timeline.horizontalNode),
            color: toHex(upcoming ? DEFAULT_COLORS.textMuted : DEFAULT_COLORS.textInverse),
            margin: 0,
          });
          let ty = y + nodeSz + pxToIn(16);
          if (step?.label) {
            slide.addText(String(step.label).toUpperCase(), {
              x: sx,
              y: ty,
              w: colW - pxToIn(14),
              h: pxToIn(22),
              bold: true,
              fontSize: pxToPt(DEFAULT_FONTS.sizes.timeline.label),
              color: toHex(DEFAULT_COLORS.accent),
              margin: 0,
            });
            ty += pxToIn(24);
          }
          slide.addText(String(step?.title ?? ""), {
            x: sx,
            y: ty,
            w: colW - pxToIn(14),
            h: pxToIn(36),
            bold: true,
            fontSize: pxToPt(DEFAULT_FONTS.sizes.timeline.horizontalTitle),
            color: toHex(DEFAULT_COLORS.textPrimary),
            margin: 0,
          });
          if (step?.description) {
            slide.addText(String(step.description), {
              x: sx,
              y: ty + pxToIn(38),
              w: colW - pxToIn(14),
              h: Math.max(0.2, y + h - (ty + pxToIn(38))),
              fontSize: pxToPt(DEFAULT_FONTS.sizes.timeline.horizontalDescription),
              color: toHex(DEFAULT_COLORS.textSecondary),
              margin: 0,
            });
          }
        });
      }
      break;
    }

    case "comparison": {
      const cols: Array<any> = Array.isArray(content.columns) ? content.columns : [];
      if (cols.length === 0) break;
      const gap = pxToIn(content.gap ?? DEFAULT_PARAGRAPH.gap.comparisonColumns);
      const colW = (w - gap * (cols.length - 1)) / cols.length;
      const pad = pxToIn(DEFAULT_PARAGRAPH.padding.comparison);

      cols.forEach((col, idx) => {
        const cx = x + idx * (colW + gap);
        const featured = Boolean(col?.highlighted);
        slide.addShape(pptx.ShapeType.rect, {
          x: cx,
          y,
          w: colW,
          h,
          fill: { color: toHex(featured ? DEFAULT_COLORS.surfaceAlt : DEFAULT_COLORS.background) },
          line: {
            color: toHex(featured ? DEFAULT_COLORS.accent : DEFAULT_COLORS.border),
            width: featured ? 2 : DEFAULT_BORDERS.card.borderWidth,
          },
        });
        let cy = y + pad;
        if (col?.badge) {
          slide.addText(String(col.badge).toUpperCase(), {
            x: cx + pad,
            y: cy,
            w: colW - pad * 2,
            h: pxToIn(22),
            bold: true,
            fontSize: pxToPt(DEFAULT_FONTS.sizes.comparison.badge),
            color: toHex(DEFAULT_COLORS.accent),
            margin: 0,
          });
          cy += pxToIn(24);
        }
        slide.addText(String(col?.title ?? ""), {
          x: cx + pad,
          y: cy,
          w: colW - pad * 2,
          h: pxToIn(38),
          bold: true,
          fontSize: pxToPt(DEFAULT_FONTS.sizes.comparison.title),
          color: toHex(DEFAULT_COLORS.textPrimary),
          margin: 0,
        });
        cy += pxToIn(40);
        if (col?.subtitle) {
          slide.addText(String(col.subtitle), {
            x: cx + pad,
            y: cy,
            w: colW - pad * 2,
            h: pxToIn(28),
            fontSize: pxToPt(DEFAULT_FONTS.sizes.comparison.subtitle),
            color: toHex(DEFAULT_COLORS.textMuted),
            margin: 0,
          });
          cy += pxToIn(34);
        }
        const items: Array<any> = Array.isArray(col?.items) ? col.items : [];
        if (items.length > 0) {
          const runs: PptxGenJS.TextProps[] = [];
          items.forEach((it, i) => {
            runs.push({
              text: "▪ ",
              options: {
                fontSize: pxToPt(DEFAULT_FONTS.sizes.comparison.item),
                color: toHex(DEFAULT_COLORS.accent),
                bold: true,
              },
            });
            runs.push({
              text: String(it ?? ""),
              options: {
                fontSize: pxToPt(DEFAULT_FONTS.sizes.comparison.item),
                color: toHex(DEFAULT_COLORS.textSecondary),
                breakLine: i < items.length - 1,
              },
            });
          });
          slide.addText(runs, {
            x: cx + pad,
            y: cy,
            w: colW - pad * 2,
            h: Math.max(0.2, y + h - pad - cy),
            valign: "top",
            paraSpaceAfter: 6,
            margin: 0,
          });
        }
      });
      break;
    }

    case "progress_bars": {
      const bordered = content.bordered !== false;
      const pad = bordered ? pxToIn(DEFAULT_PARAGRAPH.padding.progressCard) : 0;
      if (bordered) {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w,
          h,
          fill: { color: toHex(DEFAULT_COLORS.background) },
          line: { color: toHex(DEFAULT_COLORS.border), width: DEFAULT_BORDERS.card.borderWidth },
        });
      }

      const ix = x + pad;
      const iw = Math.max(0.5, w - pad * 2);
      let cy = y + pad;
      if (content.title) {
        slide.addShape(pptx.ShapeType.rect, {
          x: ix,
          y: cy + pxToIn(3),
          w: pxToIn(DEFAULT_BORDERS.accentBar.sectionTitleBarWidth),
          h: pxToIn(DEFAULT_BORDERS.accentBar.sectionTitleBarHeight),
          fill: { color: toHex(DEFAULT_COLORS.accent) },
          line: { type: "none" },
        });
        slide.addText(String(content.title), {
          x: ix + pxToIn(14),
          y: cy,
          w: iw - pxToIn(14),
          h: pxToIn(32),
          bold: true,
          fontSize: pxToPt(DEFAULT_FONTS.sizes.progress_bars.title),
          color: toHex(DEFAULT_COLORS.textPrimary),
          margin: 0,
        });
        cy += pxToIn(46);
      }

      const items: Array<any> = Array.isArray(content.items) ? content.items : [];
      const rowH = items.length > 0 ? Math.max(pxToIn(42), (y + h - pad - cy) / items.length) : 0;
      const trackH = pxToIn(DEFAULT_BORDERS.progressBar.height);

      items.forEach((item, idx) => {
        const ry = cy + idx * rowH;
        const val = Number(item?.value) || 0;
        const max = Math.max(1, Number(item?.max) || 100);
        const pct = Math.min(1, Math.max(0, val / max));

        slide.addText(String(item?.label ?? ""), {
          x: ix,
          y: ry,
          w: iw * 0.72,
          h: pxToIn(26),
          fontSize: pxToPt(DEFAULT_FONTS.sizes.progress_bars.label),
          color: toHex(DEFAULT_COLORS.textPrimary),
          bold: true,
          margin: 0,
        });
        slide.addText(String(item?.displayValue ?? `${Math.round(pct * 100)}%`), {
          x: ix + iw * 0.72,
          y: ry,
          w: iw * 0.28,
          h: pxToIn(26),
          fontSize: pxToPt(DEFAULT_FONTS.sizes.progress_bars.value),
          color: toHex(DEFAULT_COLORS.textSecondary),
          align: "right",
          margin: 0,
        });
        slide.addShape(pptx.ShapeType.rect, {
          x: ix,
          y: ry + pxToIn(28),
          w: iw,
          h: trackH,
          fill: { color: toHex(DEFAULT_COLORS.surface) },
          line: { color: toHex(DEFAULT_COLORS.border), width: 0.5 },
        });
        if (pct > 0) {
          slide.addShape(pptx.ShapeType.rect, {
            x: ix,
            y: ry + pxToIn(28),
            w: Math.max(0.03, iw * pct),
            h: trackH,
            fill: { color: toHex(item?.color ?? DEFAULT_COLORS.accent) },
            line: { type: "none" },
          });
        }
      });
      break;
    }

    case "image": {
      const src = typeof content.src === "string" ? content.src.trim() : "";
      const capH = content.caption ? pxToIn(30) : 0;
      const imgH = Math.max(0.2, h - capH);

      if (src) {
        try {
          if (src.startsWith("data:")) {
            slide.addImage({ data: src, x, y, w, h: imgH, rotate });
          } else {
            slide.addImage({ path: src, x, y, w, h: imgH, rotate });
          }
        } catch {
          slide.addShape(pptx.ShapeType.rect, {
            x,
            y,
            w,
            h: imgH,
            fill: { color: toHex(DEFAULT_MEDIA.image.backgroundColor) },
            line: { color: toHex(DEFAULT_MEDIA.image.borderColor), width: 1 },
          });
        }
      } else {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w,
          h: imgH,
          fill: { color: toHex(DEFAULT_MEDIA.image.backgroundColor) },
          line: { color: toHex(DEFAULT_MEDIA.image.borderColor), width: 1 },
        });
        slide.addText(String(content.alt ?? DEFAULT_MEDIA.image.defaultAlt), {
          x,
          y,
          w,
          h: imgH,
          align: "center",
          valign: "middle",
          fontSize: pxToPt(DEFAULT_FONTS.sizes.image.placeholderLabel),
          color: toHex(DEFAULT_COLORS.textMuted),
          margin: 0,
        });
      }

      if (content.caption) {
        slide.addText(String(content.caption), {
          x,
          y: y + imgH + pxToIn(4),
          w,
          h: pxToIn(24),
          align: "center",
          fontSize: pxToPt(DEFAULT_FONTS.sizes.image.caption),
          color: toHex(DEFAULT_COLORS.textMuted),
          margin: 0,
        });
      }
      break;
    }

    case "divider": {
      const variant = String(content.variant ?? DEFAULT_MEDIA.divider.variant);
      const color =
        variant === "accent"
          ? DEFAULT_COLORS.accent
          : variant === "dark"
            ? DEFAULT_COLORS.textPrimary
            : DEFAULT_COLORS.borderStrong;
      const thickness =
        content.thickness ??
        (variant === "accent"
          ? DEFAULT_MEDIA.divider.accentThickness
          : DEFAULT_MEDIA.divider.subtleThickness);
      const tIn = pxToIn(thickness);

      if (content.orientation === "vertical") {
        slide.addShape(pptx.ShapeType.rect, {
          x: x + (w - tIn) / 2,
          y,
          w: tIn,
          h,
          fill: { color: toHex(color) },
          line: { type: "none" },
          rotate,
        });
      } else {
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y: y + (h - tIn) / 2,
          w,
          h: tIn,
          fill: { color: toHex(color) },
          line: { type: "none" },
          rotate,
        });
      }
      break;
    }

    default:
      break;
  }
}

export interface ExportPptxInput {
  slides: Array<{ slide_number: number; spec: SlideSpec }>;
  fileName?: string;
}

/**
 * Generates and downloads a real, fully editable 16:9 `.pptx` file client-side
 * directly from SlideSpec JSON + `properites/` defaults + manual `overrides`.
 */
export async function exportSlidesToPptx({
  slides,
  fileName = "Kelostats_Presentation",
}: ExportPptxInput): Promise<void> {
  if (!slides || slides.length === 0) {
    throw new Error("No slides available to export.");
  }

  const pptxModule = await import("pptxgenjs");
  const PptxGenCtor = (pptxModule.default ?? pptxModule) as unknown as new () => PptxGenJS;
  const pptx = new PptxGenCtor();

  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Kelostats";
  pptx.subject = "Presentation Export";
  pptx.title = fileName;

  const sortedSlides = [...slides].sort((a, b) => a.slide_number - b.slide_number);

  for (const { spec } of sortedSlides) {
    const slide = pptx.addSlide();
    const isDark = spec.variant === "dark";
    const bgColor = spec.background
      ? spec.background
      : isDark
        ? DEFAULT_COLORS.darkSurface
        : DEFAULT_COLORS.background;

    slide.background = { color: toHex(bgColor, DEFAULT_COLORS.background) };

    const overrides = spec.overrides ?? {};
    const orderedComponents = [...(spec.components ?? [])].sort(
      (a, b) => (a.position?.zIndex ?? 1) - (b.position?.zIndex ?? 1)
    );

    for (const comp of orderedComponents) {
      if (!comp || !comp.position) continue;
      renderComponent(pptx, slide, comp, overrides[comp.id]);
    }
  }

  const safeName =
    String(fileName || "Kelostats_Presentation")
      .trim()
      .replace(/[<>:"/\\|?*]+/g, "_") || "Kelostats_Presentation";
  const outputFile = safeName.toLowerCase().endsWith(".pptx") ? safeName : `${safeName}.pptx`;

  await pptx.writeFile({ fileName: outputFile });
}
