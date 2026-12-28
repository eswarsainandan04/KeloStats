import type {
  SlideComponentSpec,
  SlideComponentType,
  SlideSpec,
  SlideVariant,
} from "@/slides/temp_a48f92b1-5e23-4d7a-8c90-1b3e5f7a9d02/types";

const VALID_COMPONENT_TYPES = new Set<SlideComponentType>([
  "cover",
  "header",
  "text",
  "toc",
  "bullet_list",
  "panel",
  "kpi_card",
  "table",
  "bar_chart",
  "line_chart",
  "pie_chart",
  "doughnut_chart",
  "quote",
  "timeline",
  "comparison",
  "image",
  "divider",
  "progress_bars",
]);

const VALID_VARIANTS = new Set<SlideVariant>(["cover", "content", "minimal", "dark"]);

/**
 * Counts how many newline-separated JSON lines have been streamed so far.
 */
export function countJsonLines(raw: string): number {
  if (!raw) return 0;
  let count = 1;
  for (let i = 0; i < raw.length; i++) {
    if (raw.charCodeAt(i) === 10) count++;
  }
  return count;
}

/**
 * Removes <think>...</think> blocks, markdown code fences, and any prose before
 * the first opening `{` so the partial JSON parser only sees JSON content.
 */
export function extractJsonBody(raw: string): string {
  if (!raw) return "";
  let text = raw.replace(/<think>[\s\S]*?<\/think>/gi, "");

  // If a reasoning block is still open and unclosed, wait until it closes
  const openThinkIdx = text.toLowerCase().indexOf("<think>");
  if (openThinkIdx !== -1) {
    text = text.slice(0, openThinkIdx);
  }

  // Strip leading markdown fence (```json or ```)
  text = text.replace(/^\s*```(?:json)?\s*/i, "");
  // Strip trailing complete markdown fence if present
  text = text.replace(/\s*```\s*$/, "");

  const firstBrace = text.indexOf("{");
  if (firstBrace === -1) return "";
  return text.slice(firstBrace);
}

/**
 * Strips trailing incomplete escape sequences inside an unclosed JSON string
 * (e.g. trailing `\` or `\u12`) so closing `"` always yields valid JSON.
 */
function stripTrailingIncompleteEscape(s: string): string {
  // Handle odd count of trailing backslashes
  let backslashes = 0;
  for (let i = s.length - 1; i >= 0 && s[i] === "\\"; i--) {
    backslashes++;
  }
  if (backslashes % 2 === 1) {
    s = s.slice(0, -1);
  }
  // Handle incomplete \uXXXX escape at end of string
  const unicodeMatch = s.match(/(?:^|[^\\])(?:\\\\)*(\\u[0-9a-fA-F]{0,3})$/);
  if (unicodeMatch && unicodeMatch[1]) {
    s = s.slice(0, s.length - unicodeMatch[1].length);
  }
  return s;
}

/**
 * Fast single-pass recursive-descent partial JSON repairer.
 * - Keeps in-progress string values intact (closing quote) for Gamma-style live typing.
 * - Drops incomplete object keys, trailing commas, and half-typed literals/numbers.
 * - Closes all remaining open `{` and `[` containers cleanly.
 */
function repairPartialJson(input: string): string {
  const len = input.length;
  let i = 0;
  let hitIncomplete = false;

  const isWs = (ch: string) =>
    ch === " " || ch === "\t" || ch === "\n" || ch === "\r";

  const skipWs = () => {
    while (i < len && isWs(input[i])) i++;
  };

  const readString = (allowPartialClose: boolean): string | null => {
    if (i >= len || input[i] !== '"') return null;
    const start = i;
    i++; // skip opening quote
    while (i < len) {
      const ch = input[i];
      if (ch === "\\") {
        if (i + 1 >= len) {
          // EOF right after backslash
          i = len;
          break;
        }
        i += 2;
        continue;
      }
      if (ch === '"') {
        i++;
        return input.slice(start, i);
      }
      // Raw unescaped control chars break JSON.parse
      if (ch.charCodeAt(0) < 0x20) {
        break;
      }
      i++;
    }
    if (!allowPartialClose) {
      hitIncomplete = true;
      return null;
    }
    hitIncomplete = true;
    const content = stripTrailingIncompleteEscape(input.slice(start + 1, i)).replace(
      /[\u0000-\u001f]/g,
      ""
    );
    return `"${content}"`;
  };

  const readNumber = (): string | null => {
    const start = i;
    if (input[i] === "-") i++;
    const digitsStart = i;
    while (i < len && input[i] >= "0" && input[i] <= "9") i++;
    if (i === digitsStart) {
      hitIncomplete = true;
      return null;
    }
    if (i < len && input[i] === ".") {
      i++;
      const fracStart = i;
      while (i < len && input[i] >= "0" && input[i] <= "9") i++;
      if (i === fracStart) {
        // Trailing decimal point like "12."
        hitIncomplete = true;
        return input.slice(start, fracStart - 1);
      }
    }
    if (i < len && (input[i] === "e" || input[i] === "E")) {
      const expMark = i;
      i++;
      if (i < len && (input[i] === "+" || input[i] === "-")) i++;
      const expStart = i;
      while (i < len && input[i] >= "0" && input[i] <= "9") i++;
      if (i === expStart) {
        hitIncomplete = true;
        return input.slice(start, expMark);
      }
    }
    if (i >= len) {
      hitIncomplete = true;
    }
    return input.slice(start, i);
  };

  const readLiteral = (): string | null => {
    const literals = ["true", "false", "null"];
    for (const lit of literals) {
      if (input.startsWith(lit, i)) {
        i += lit.length;
        return lit;
      }
    }
    // Partial literal at EOF (e.g. "tr", "fal", "nu")
    hitIncomplete = true;
    return null;
  };

  const readObject = (): string | null => {
    if (i >= len || input[i] !== "{") return null;
    i++; // skip '{'
    const pairs: string[] = [];

    while (i < len && !hitIncomplete) {
      skipWs();
      if (i >= len) {
        hitIncomplete = true;
        break;
      }
      if (input[i] === "}") {
        i++;
        return `{${pairs.join(",")}}`;
      }
      const key = readString(false);
      if (key === null) break;

      skipWs();
      if (i >= len || input[i] !== ":") {
        hitIncomplete = true;
        break;
      }
      i++; // skip ':'

      skipWs();
      if (i >= len) {
        hitIncomplete = true;
        break;
      }

      const val = readValue(true);
      if (val === null) break;
      pairs.push(`${key}:${val}`);

      if (hitIncomplete) break;

      skipWs();
      if (i >= len) {
        hitIncomplete = true;
        break;
      }
      if (input[i] === ",") {
        i++;
        continue;
      }
      if (input[i] === "}") {
        i++;
        return `{${pairs.join(",")}}`;
      }
      // Unexpected token -> stop gracefully
      hitIncomplete = true;
      break;
    }

    return `{${pairs.join(",")}}`;
  };

  const readArray = (): string | null => {
    if (i >= len || input[i] !== "[") return null;
    i++; // skip '['
    const items: string[] = [];

    while (i < len && !hitIncomplete) {
      skipWs();
      if (i >= len) {
        hitIncomplete = true;
        break;
      }
      if (input[i] === "]") {
        i++;
        return `[${items.join(",")}]`;
      }

      const val = readValue(true);
      if (val === null) break;
      items.push(val);

      if (hitIncomplete) break;

      skipWs();
      if (i >= len) {
        hitIncomplete = true;
        break;
      }
      if (input[i] === ",") {
        i++;
        continue;
      }
      if (input[i] === "]") {
        i++;
        return `[${items.join(",")}]`;
      }
      hitIncomplete = true;
      break;
    }

    return `[${items.join(",")}]`;
  };

  const readValue = (allowPartialString: boolean): string | null => {
    skipWs();
    if (i >= len) {
      hitIncomplete = true;
      return null;
    }
    const ch = input[i];
    if (ch === "{") return readObject();
    if (ch === "[") return readArray();
    if (ch === '"') return readString(allowPartialString);
    if (ch === "-" || (ch >= "0" && ch <= "9")) return readNumber();
    if (ch === "t" || ch === "f" || ch === "n") return readLiteral();
    hitIncomplete = true;
    return null;
  };

  skipWs();
  return readObject() ?? "{}";
}

/**
 * Parses potentially incomplete streamed JSON text into a JS object.
 * Uses native `JSON.parse` fast-path for complete payloads.
 */
export function parsePartialJson<T = any>(raw: string): T | null {
  const jsonBody = extractJsonBody(raw);
  if (!jsonBody) return null;

  try {
    return JSON.parse(jsonBody) as T;
  } catch {
    // Fall through to partial JSON repair
  }

  try {
    const repaired = repairPartialJson(jsonBody);
    return JSON.parse(repaired) as T;
  } catch {
    return null;
  }
}

function isPlainObject(v: unknown): v is Record<string, any> {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function sanitizeComponentContent(type: SlideComponentType, rawContent: unknown): Record<string, any> {
  const content = isPlainObject(rawContent) ? { ...rawContent } : {};

  switch (type) {
    case "table": {
      content.columns = Array.isArray(content.columns)
        ? content.columns.filter(
            (col) =>
              typeof col === "string" ||
              (isPlainObject(col) && (typeof col.key === "string" || typeof col.label === "string"))
          ).map((col) =>
            typeof col === "string"
              ? col
              : {
                  ...col,
                  key: typeof col.key === "string" ? col.key : String(col.label ?? ""),
                  label: typeof col.label === "string" ? col.label : String(col.key ?? ""),
                }
          )
        : [];
      content.rows = Array.isArray(content.rows)
        ? content.rows.filter((row) => Array.isArray(row) || isPlainObject(row))
        : [];
      break;
    }
    case "bar_chart":
    case "line_chart": {
      content.labels = Array.isArray(content.labels)
        ? content.labels.map((l) => String(l ?? ""))
        : undefined;
      if (Array.isArray(content.datasets)) {
        content.datasets = content.datasets
          .filter((ds) => isPlainObject(ds) && Array.isArray(ds.data))
          .map((ds) => ({
            ...ds,
            label: typeof ds.label === "string" ? ds.label : "",
            data: ds.data.map((n: any) => (isFiniteNum(Number(n)) ? Number(n) : 0)),
          }));
      } else {
        content.datasets = undefined;
      }
      if (Array.isArray(content.data)) {
        content.data = content.data.filter(isPlainObject);
      }
      break;
    }
    case "pie_chart":
    case "doughnut_chart": {
      content.labels = Array.isArray(content.labels)
        ? content.labels.map((l) => String(l ?? ""))
        : undefined;
      content.values = Array.isArray(content.values)
        ? content.values.map((n: any) => (isFiniteNum(Number(n)) ? Number(n) : 0))
        : undefined;
      if (Array.isArray(content.data)) {
        content.data = content.data.filter(isPlainObject);
      }
      break;
    }
    case "comparison": {
      content.columns = Array.isArray(content.columns)
        ? content.columns.filter(isPlainObject).map((col) => ({
            ...col,
            title: typeof col.title === "string" ? col.title : "",
            items: Array.isArray(col.items)
              ? col.items.filter((item: any) => item !== null && item !== undefined).map(String)
              : [],
          }))
        : [];
      break;
    }
    case "bullet_list":
    case "toc":
    case "panel":
    case "progress_bars": {
      if ("items" in content) {
        content.items = Array.isArray(content.items)
          ? content.items.filter((item) => item !== null && item !== undefined)
          : [];
      }
      break;
    }
    case "timeline": {
      content.steps = Array.isArray(content.steps)
        ? content.steps.filter(isPlainObject)
        : [];
      break;
    }
    default:
      break;
  }

  return content;
}

/**
 * Validates and sanitizes a partially parsed SlideSpec so every React slide
 * component renders cleanly mid-stream without crashing on missing fields.
 */
export function sanitizePartialSlideSpec(
  rawObj: unknown,
  fallbackSlideNumber?: number
): SlideSpec | null {
  if (!isPlainObject(rawObj)) return null;

  const variant: SlideVariant =
    typeof rawObj.variant === "string" && VALID_VARIANTS.has(rawObj.variant as SlideVariant)
      ? (rawObj.variant as SlideVariant)
      : "content";

  const rawComponents = Array.isArray(rawObj.components) ? rawObj.components : [];
  const safeComponents: SlideComponentSpec[] = [];

  for (let idx = 0; idx < rawComponents.length; idx++) {
    const comp = rawComponents[idx];
    if (!isPlainObject(comp)) continue;

    const compType = comp.type as SlideComponentType;
    if (typeof compType !== "string" || !VALID_COMPONENT_TYPES.has(compType)) continue;

    const pos = comp.position;
    if (
      !isPlainObject(pos) ||
      !isFiniteNum(pos.x) ||
      !isFiniteNum(pos.y) ||
      !isFiniteNum(pos.width) ||
      !isFiniteNum(pos.height) ||
      pos.width <= 0 ||
      pos.height <= 0
    ) {
      // Wait until bounding box coordinates are complete before placing on canvas
      continue;
    }

    safeComponents.push({
      id: typeof comp.id === "string" && comp.id.trim() ? comp.id : `stream_comp_${idx}`,
      type: compType,
      position: {
        x: pos.x,
        y: pos.y,
        width: pos.width,
        height: pos.height,
        zIndex: isFiniteNum(pos.zIndex) ? pos.zIndex : idx + 1,
      },
      alignment: isPlainObject(comp.alignment) ? comp.alignment : undefined,
      style: isPlainObject(comp.style) ? comp.style : undefined,
      content: sanitizeComponentContent(compType, comp.content),
    });
  }

  return {
    slide_id: typeof rawObj.slide_id === "string" ? rawObj.slide_id : undefined,
    slide_number: isFiniteNum(rawObj.slide_number)
      ? rawObj.slide_number
      : fallbackSlideNumber,
    template_id: typeof rawObj.template_id === "string" ? rawObj.template_id : undefined,
    variant,
    showDotCluster:
      typeof rawObj.showDotCluster === "boolean" ? rawObj.showDotCluster : undefined,
    background: typeof rawObj.background === "string" ? rawObj.background : undefined,
    canvas:
      isPlainObject(rawObj.canvas) &&
      isFiniteNum(rawObj.canvas.width) &&
      isFiniteNum(rawObj.canvas.height)
        ? { width: rawObj.canvas.width, height: rawObj.canvas.height }
        : { width: 1920, height: 1080 },
    components: safeComponents,
  };
}
