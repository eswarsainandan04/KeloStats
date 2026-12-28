import React from "react";
import {
  SlidePosition,
  SlideRenderer as OrangeMinimalRenderer,
  SlideSpec,
  TEMPLATE_ID as ORANGE_MINIMAL_TEMPLATE_ID,
} from "./temp_a48f92b1-5e23-4d7a-8c90-1b3e5f7a9d02";
import {
  exportSlidesToPptx as exportOrangeMinimalPptx,
  type ExportPptxInput,
} from "./temp_a48f92b1-5e23-4d7a-8c90-1b3e5f7a9d02/export/exportPptx";
import {
  TEMPLATE_EDITOR_CONFIG as ORANGE_MINIMAL_EDITOR_CONFIG,
  type SlideEditorConfig,
} from "./temp_a48f92b1-5e23-4d7a-8c90-1b3e5f7a9d02/editorConfig";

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

const TEMPLATE_RENDERERS: Record<
  string,
  React.ComponentType<SlideRendererProps>
> = {
  [ORANGE_MINIMAL_TEMPLATE_ID]: OrangeMinimalRenderer,
};

const DEFAULT_RENDERER = OrangeMinimalRenderer;

/**
 * Returns the React + Tailwind SlideRenderer for the given template_id.
 * Falls back to the default template renderer if no custom renderer exists.
 */
export function getSlideRenderer(
  templateId?: string | null
): React.ComponentType<SlideRendererProps> {
  if (!templateId) return DEFAULT_RENDERER;
  return TEMPLATE_RENDERERS[templateId.trim()] ?? DEFAULT_RENDERER;
}

export interface SlideLike {
  json?: unknown;
}

/**
 * Extracts a validated SlideSpec JSON object from a slide record.
 */
export function parseSlideSpec(slide?: SlideLike | null): SlideSpec | null {
  if (!slide?.json) return null;

  if (typeof slide.json === "string") {
    try {
      const parsed = JSON.parse(slide.json);
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.components)) {
        return parsed as SlideSpec;
      }
    } catch {
      return null;
    }
  }

  if (
    typeof slide.json === "object" &&
    Array.isArray((slide.json as SlideSpec).components)
  ) {
    return slide.json as SlideSpec;
  }

  return null;
}

const TEMPLATE_EXPORTERS: Record<
  string,
  (input: ExportPptxInput) => Promise<void>
> = {
  [ORANGE_MINIMAL_TEMPLATE_ID]: exportOrangeMinimalPptx,
};

const DEFAULT_EXPORTER = exportOrangeMinimalPptx;

/**
 * Returns the client-side PPTX exporter function for the given template_id.
 */
export function getSlidePptxExporter(
  templateId?: string | null
): (input: ExportPptxInput) => Promise<void> {
  if (!templateId) return DEFAULT_EXPORTER;
  return TEMPLATE_EXPORTERS[templateId.trim()] ?? DEFAULT_EXPORTER;
}

const TEMPLATE_EDITOR_CONFIGS: Record<string, SlideEditorConfig> = {
  [ORANGE_MINIMAL_TEMPLATE_ID]: ORANGE_MINIMAL_EDITOR_CONFIG,
};

const DEFAULT_EDITOR_CONFIG = ORANGE_MINIMAL_EDITOR_CONFIG;

/**
 * Returns the editor configuration (defaults, text box factory, list toggling)
 * for the given template_id.
 */
export function getSlideEditorConfig(
  templateId?: string | null
): SlideEditorConfig {
  if (!templateId) return DEFAULT_EDITOR_CONFIG;
  return TEMPLATE_EDITOR_CONFIGS[templateId.trim()] ?? DEFAULT_EDITOR_CONFIG;
}

export type { SlideSpec, SlidePosition, ExportPptxInput, SlideEditorConfig };
