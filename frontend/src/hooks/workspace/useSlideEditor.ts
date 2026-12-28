"use client";

import { useEffect, useState } from "react";
import type { ActiveFormatInfo } from "@/components/workspace/DesigningTools";
import { getSlideEditorConfig, parseSlideSpec } from "@/slides/registry";
import type { SlidePosition, SlideSpec } from "@/slides/registry";
import type { SlideData } from "@/components/workspace/SlidesSidebar";

interface UseSlideEditorParams {
  currentSlide: SlideData | undefined;
  activeSlideIndex: number;
  templateId: string;
  setSlides: React.Dispatch<React.SetStateAction<SlideData[]>>;
  scheduleAutoSave: (slideNumber: number, specToSave: SlideSpec) => void;
  flushPendingAutoSave: () => void;
  setSaveStatus: React.Dispatch<React.SetStateAction<"idle" | "saving" | "saved" | "error">>;
}

export function useSlideEditor({
  currentSlide,
  activeSlideIndex,
  templateId,
  setSlides,
  scheduleAutoSave,
  flushPendingAutoSave,
  setSaveStatus,
}: UseSlideEditorParams) {
  const [isEditingSlide, setIsEditingSlide] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [selectedFieldKey, setSelectedFieldKey] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<SlideSpec[]>([]);
  const [redoStack, setRedoStack] = useState<SlideSpec[]>([]);
  const [activeFormat, setActiveFormat] = useState<ActiveFormatInfo | undefined>(undefined);
  const getCurrentSpec = (): SlideSpec | null => parseSlideSpec(currentSlide);

  const cloneSpec = (spec: SlideSpec): SlideSpec => JSON.parse(JSON.stringify(spec));

  const pushUndoSnapshot = () => {
    const spec = getCurrentSpec();
    if (!spec) return;
    setUndoStack((prev) => [...prev.slice(-29), cloneSpec(spec)]);
    setRedoStack([]);
  };

  const mutateCurrentSpec = (updater: (spec: SlideSpec) => SlideSpec, recordUndo = false) => {
    const spec = getCurrentSpec();
    if (!spec || !currentSlide) return;
    if (recordUndo) pushUndoSnapshot();
    const nextSpec = updater(cloneSpec(spec));

    // Prune empty overrides / fields cleanly so unedited slides stay clean
    if (nextSpec.overrides && typeof nextSpec.overrides === "object") {
      for (const [k, v] of Object.entries(nextSpec.overrides)) {
        if (v?.style && Object.keys(v.style).length === 0) {
          delete v.style;
        }
        if (v?.fields && typeof v.fields === "object") {
          for (const [fk, fv] of Object.entries(v.fields)) {
            if (!fv || Object.keys(fv).length === 0) {
              delete v.fields[fk];
            }
          }
          if (Object.keys(v.fields).length === 0) {
            delete v.fields;
          }
        }
        if (!v || Object.keys(v).length === 0) {
          delete nextSpec.overrides[k];
        }
      }
      if (Object.keys(nextSpec.overrides).length === 0) {
        delete nextSpec.overrides;
      }
    }

    setSlides((prev) =>
      prev.map((slide, idx) => (idx === activeSlideIndex ? { ...slide, json: nextSpec } : slide))
    );
    scheduleAutoSave(currentSlide.slide_number, nextSpec);
  };

  // Sync DesigningTools toolbar values with currently selected component overrides
  useEffect(() => {
    const spec = parseSlideSpec(currentSlide);
    if (!spec || !selectedComponentId) {
      setActiveFormat(undefined);
      return;
    }
    const comp = (spec.components ?? []).find((c) => c.id === selectedComponentId);
    if (!comp) {
      setActiveFormat(undefined);
      return;
    }
    const compOverride = spec.overrides?.[comp.id];
    const ovStyle =
      selectedFieldKey && compOverride?.fields?.[selectedFieldKey]
        ? compOverride.fields[selectedFieldKey]
        : compOverride?.style ?? {};
    const merged: React.CSSProperties = { ...(comp.style ?? {}), ...ovStyle };
    const editorDefaults = getSlideEditorConfig(spec.template_id ?? templateId).defaults;
    const rawSize = merged.fontSize ? String(merged.fontSize).replace(/px$/i, "") : "";
    const fontWeightVal = String(merged.fontWeight ?? "");
    const textDecVal = String(merged.textDecoration ?? "");

    const nextFormat = {
      fontFamily: merged.fontFamily
        ? String(merged.fontFamily).split(",")[0].replace(/['"]/g, "").trim()
        : editorDefaults.fontFamily,
      fontSize: rawSize || editorDefaults.fontSize,
      bold: fontWeightVal === "bold" || Number(fontWeightVal) >= 600,
      italic: merged.fontStyle === "italic",
      underline: textDecVal.includes("underline"),
      strikethrough: textDecVal.includes("line-through"),
      superscript: merged.verticalAlign === "super",
      align: String(merged.textAlign ?? comp.alignment?.align ?? editorDefaults.align),
      textColor: merged.color ? String(merged.color) : editorDefaults.textColor,
      highlightColor: merged.backgroundColor
        ? String(merged.backgroundColor)
        : editorDefaults.highlightColor,
    };

    setActiveFormat((prev) => {
      if (
        prev &&
        prev.fontFamily === nextFormat.fontFamily &&
        prev.fontSize === nextFormat.fontSize &&
        prev.bold === nextFormat.bold &&
        prev.italic === nextFormat.italic &&
        prev.underline === nextFormat.underline &&
        prev.strikethrough === nextFormat.strikethrough &&
        prev.superscript === nextFormat.superscript &&
        prev.align === nextFormat.align &&
        prev.textColor === nextFormat.textColor &&
        prev.highlightColor === nextFormat.highlightColor
      ) {
        return prev;
      }
      return nextFormat;
    });
  }, [selectedComponentId, selectedFieldKey, currentSlide]);

  // Flush pending auto-save and clear selection when switching active slide
  useEffect(() => {
    flushPendingAutoSave();
    setSelectedComponentId(null);
    setSelectedFieldKey(null);
    setUndoStack([]);
    setRedoStack([]);
    setSaveStatus("idle");
  }, [activeSlideIndex]);

  // Flush pending auto-save on component unmount
  useEffect(() => {
    return () => {
      flushPendingAutoSave();
    };
  }, []);

  const enableSlideEditing = () => {
    setIsEditingSlide(true);
  };

  const disableSlideEditing = () => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable) {
      document.activeElement.blur();
    }
    flushPendingAutoSave();
    setIsEditingSlide(false);
    setSelectedComponentId(null);
    setSelectedFieldKey(null);
  };

  const handleUpdatePosition = (id: string, position: SlidePosition) => {
    mutateCurrentSpec((spec) => ({
      ...spec,
      components: (spec.components ?? []).map((comp) =>
        comp.id === id ? { ...comp, position: { ...comp.position, ...position } } : comp
      ),
    }));
  };

  const handleUpdateRotation = (id: string, rotation: number) => {
    mutateCurrentSpec((spec) => {
      const prevOverrides = spec.overrides ?? {};
      const prevComp = prevOverrides[id] ?? {};
      return {
        ...spec,
        overrides: {
          ...prevOverrides,
          [id]: { ...prevComp, rotation },
        },
      };
    });
  };

  const setContentAtPath = (
    root: Record<string, any>,
    path: string,
    value: any
  ): Record<string, any> => {
    const segments = path.split(".").filter(Boolean);
    if (segments.length === 0) return root;
    const cloned: Record<string, any> = { ...root };
    let cursor: any = cloned;

    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i];
      const nextSeg = segments[i + 1];
      const isNextIndex = /^\d+$/.test(nextSeg);
      const currVal = cursor[seg];

      if (Array.isArray(currVal)) {
        cursor[seg] = [...currVal];
      } else if (currVal && typeof currVal === "object") {
        cursor[seg] = { ...currVal };
      } else {
        cursor[seg] = isNextIndex ? [] : {};
      }
      cursor = cursor[seg];
    }

    const lastSeg = segments[segments.length - 1];
    cursor[Array.isArray(cursor) && /^\d+$/.test(lastSeg) ? Number(lastSeg) : lastSeg] = value;
    return cloned;
  };

  const handleUpdateContent = (id: string, contentPatch: Record<string, any>) => {
    mutateCurrentSpec(
      (spec) => ({
        ...spec,
        components: (spec.components ?? []).map((comp) => {
          if (comp.id !== id) return comp;
          let nextContent: Record<string, any> = { ...(comp.content ?? {}) };
          for (const [patchKey, patchVal] of Object.entries(contentPatch)) {
            if (patchKey.includes(".")) {
              nextContent = setContentAtPath(nextContent, patchKey, patchVal);
            } else {
              nextContent[patchKey] = patchVal;
            }
          }
          return { ...comp, content: nextContent };
        }),
      }),
      true
    );
  };

  const handleApplyFormat = (command: string, value?: string) => {
    if (!selectedComponentId) return;

    const patchOverrideStyle = (
      styleUpdater: (curr: React.CSSProperties) => React.CSSProperties,
      alignPatch?: "left" | "center" | "right"
    ) => {
      mutateCurrentSpec((spec) => {
        const prevOverrides = spec.overrides ?? {};
        const prevComp = prevOverrides[selectedComponentId] ?? {};

        // If user double-clicked a specific text element (blue highlight),
        // scope formatting strictly to `overrides[compId].fields[fieldKey]`!
        if (selectedFieldKey) {
          const prevFields = prevComp.fields ?? {};
          const nextFieldStyle = styleUpdater({ ...(prevFields[selectedFieldKey] ?? {}) });
          return {
            ...spec,
            overrides: {
              ...prevOverrides,
              [selectedComponentId]: {
                ...prevComp,
                fields: {
                  ...prevFields,
                  [selectedFieldKey]: nextFieldStyle,
                },
              },
            },
          };
        }

        const prevStyle = { ...(prevComp.style ?? {}) };
        const nextStyle = styleUpdater({ ...prevStyle });

        // When applying a style to the entire box (selectedFieldKey is null),
        // clear the same style keys from any prior single-field overrides so
        // 100% of lines in the box update together.
        const changedKeys = Object.keys(nextStyle).filter(
          (k) =>
            (prevStyle as Record<string, unknown>)[k] !==
            (nextStyle as Record<string, unknown>)[k]
        );
        let nextFields = prevComp.fields;
        if (changedKeys.length > 0 && prevComp.fields) {
          const cleaned: Record<string, React.CSSProperties> = {};
          for (const [fk, fv] of Object.entries(prevComp.fields)) {
            if (!fv) continue;
            const copy: Record<string, unknown> = { ...fv };
            for (const ck of changedKeys) {
              delete copy[ck];
            }
            if (Object.keys(copy).length > 0) {
              cleaned[fk] = copy as React.CSSProperties;
            }
          }
          nextFields = Object.keys(cleaned).length > 0 ? cleaned : undefined;
        }

        const nextComponents = alignPatch
          ? (spec.components ?? []).map((c) =>
              c.id === selectedComponentId
                ? { ...c, alignment: { ...(c.alignment ?? {}), align: alignPatch } }
                : c
            )
          : spec.components;

        const nextCompOverride = {
          ...prevComp,
          style: nextStyle,
        };
        if (nextFields) {
          nextCompOverride.fields = nextFields;
        } else {
          delete nextCompOverride.fields;
        }

        return {
          ...spec,
          components: nextComponents,
          overrides: {
            ...prevOverrides,
            [selectedComponentId]: nextCompOverride,
          },
        };
      }, true);
    };

    switch (command) {
      case "fontName":
        if (value) patchOverrideStyle((s) => ({ ...s, fontFamily: value }));
        break;
      case "fontSizeCustom":
        if (value) patchOverrideStyle((s) => ({ ...s, fontSize: value }));
        break;
      case "bold":
        patchOverrideStyle((s) => {
          const isBold = s.fontWeight === "bold" || Number(s.fontWeight) >= 600;
          return { ...s, fontWeight: isBold ? "normal" : "bold" };
        });
        break;
      case "italic":
        patchOverrideStyle((s) => ({
          ...s,
          fontStyle: s.fontStyle === "italic" ? "normal" : "italic",
        }));
        break;
      case "underline":
        patchOverrideStyle((s) => {
          const curr = String(s.textDecoration ?? "");
          return { ...s, textDecoration: curr.includes("underline") ? "none" : "underline" };
        });
        break;
      case "strikethrough":
        patchOverrideStyle((s) => {
          const curr = String(s.textDecoration ?? "");
          return { ...s, textDecoration: curr.includes("line-through") ? "none" : "line-through" };
        });
        break;
      case "superscript":
        patchOverrideStyle((s) => ({
          ...s,
          verticalAlign: s.verticalAlign === "super" ? "baseline" : "super",
        }));
        break;
      case "subscript":
        patchOverrideStyle((s) => ({
          ...s,
          verticalAlign: s.verticalAlign === "sub" ? "baseline" : "sub",
        }));
        break;
      case "foreColor":
        if (value) patchOverrideStyle((s) => ({ ...s, color: value }));
        break;
      case "hiliteColor":
        if (value) patchOverrideStyle((s) => ({ ...s, backgroundColor: value }));
        break;
      case "justifyLeft":
        patchOverrideStyle((s) => ({ ...s, textAlign: "left" }), "left");
        break;
      case "justifyCenter":
        patchOverrideStyle((s) => ({ ...s, textAlign: "center" }), "center");
        break;
      case "justifyRight":
        patchOverrideStyle((s) => ({ ...s, textAlign: "right" }), "right");
        break;
      case "justifyFull":
        patchOverrideStyle((s) => ({ ...s, textAlign: "justify" }));
        break;
      case "indent":
        patchOverrideStyle((s) => {
          const curr = parseInt(String(s.paddingLeft ?? "0"), 10) || 0;
          return { ...s, paddingLeft: `${curr + 24}px` };
        });
        break;
      case "outdent":
        patchOverrideStyle((s) => {
          const curr = parseInt(String(s.paddingLeft ?? "0"), 10) || 0;
          return { ...s, paddingLeft: `${Math.max(0, curr - 24)}px` };
        });
        break;
      case "removeFormat":
        mutateCurrentSpec((spec) => {
          if (!spec.overrides) return spec;
          const nextOverrides = { ...spec.overrides };
          if (selectedFieldKey && nextOverrides[selectedComponentId]?.fields) {
            const nextFields = { ...nextOverrides[selectedComponentId].fields };
            delete nextFields[selectedFieldKey];
            nextOverrides[selectedComponentId] = {
              ...nextOverrides[selectedComponentId],
              fields: nextFields,
            };
          } else {
            delete nextOverrides[selectedComponentId];
          }
          return { ...spec, overrides: nextOverrides };
        }, true);
        break;
      case "insertUnorderedList":
      case "insertOrderedList": {
        const isOrdered = command === "insertOrderedList";
        const safeId = String(selectedComponentId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
        const activeInlineEl =
          typeof document !== "undefined"
            ? document.querySelector<HTMLElement>(
                `[data-slide-comp="${safeId}"] [data-inline-editing="1"]`
              )
            : null;
        const extractLiveText = (el: HTMLElement): string => {
          if (el.querySelector("ul, ol")) {
            const parts: string[] = [];
            for (const child of Array.from(el.children)) {
              if (child.tagName === "UL") {
                for (const li of Array.from(child.querySelectorAll(":scope > li"))) {
                  const t = (li.textContent || "").trim();
                  if (t) parts.push(`- ${t}`);
                }
              } else if (child.tagName === "OL") {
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
          return (el.innerText ?? "").replace(/\r\n/g, "\n");
        };
        const liveText = activeInlineEl ? extractLiveText(activeInlineEl) : null;
        const liveContentKey = activeInlineEl?.getAttribute("data-content-key") ?? null;

        if (activeInlineEl && typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("kelostats:detach-inline-edit"));
        }

        mutateCurrentSpec((spec) => {
          const editorCfg = getSlideEditorConfig(spec.template_id ?? templateId);
          return {
            ...spec,
            components: (spec.components ?? []).map((c) =>
              c.id === selectedComponentId
                ? editorCfg.toggleList(c, {
                    isOrdered,
                    selectedFieldKey,
                    liveContentKey,
                    liveText,
                  })
                : c
            ),
          };
        }, true);
        break;
      }
      default:
        break;
    }
  };

  const handleUndo = () => {
    const current = getCurrentSpec();
    if (!undoStack.length || !current || !currentSlide) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-29), cloneSpec(current)]);
    setSlides((prev) =>
      prev.map((slide, idx) => (idx === activeSlideIndex ? { ...slide, json: previous } : slide))
    );
    scheduleAutoSave(currentSlide.slide_number, previous);
  };

  const handleRedo = () => {
    const current = getCurrentSpec();
    if (!redoStack.length || !current || !currentSlide) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-29), cloneSpec(current)]);
    setSlides((prev) =>
      prev.map((slide, idx) => (idx === activeSlideIndex ? { ...slide, json: next } : slide))
    );
    scheduleAutoSave(currentSlide.slide_number, next);
  };

  const handleDeleteComponent = () => {
    if (!selectedComponentId) return;
    const targetId = selectedComponentId;
    mutateCurrentSpec((spec) => {
      const nextOverrides = spec.overrides ? { ...spec.overrides } : undefined;
      if (nextOverrides) delete nextOverrides[targetId];
      return {
        ...spec,
        components: (spec.components ?? []).filter((c) => c.id !== targetId),
        ...(nextOverrides ? { overrides: nextOverrides } : {}),
      };
    }, true);
    setSelectedComponentId(null);
  };

  const handleDuplicateComponent = () => {
    if (!selectedComponentId) return;
    let createdId = "";
    mutateCurrentSpec((spec) => {
      const orig = (spec.components ?? []).find((c) => c.id === selectedComponentId);
      if (!orig) return spec;
      createdId = `${orig.type}_${Date.now().toString(36).slice(-5)}`;
      const cloned = {
        ...cloneSpec({ components: [orig] }).components[0],
        id: createdId,
        position: {
          ...orig.position,
          x: Math.round(orig.position.x + 32),
          y: Math.round(orig.position.y + 32),
          zIndex: (orig.position.zIndex ?? 1) + 1,
        },
      };
      const prevOverrides = spec.overrides ?? {};
      const nextOverrides =
        prevOverrides[orig.id]
          ? { ...prevOverrides, [createdId]: JSON.parse(JSON.stringify(prevOverrides[orig.id])) }
          : prevOverrides;
      return {
        ...spec,
        components: [...(spec.components ?? []), cloned],
        ...(Object.keys(nextOverrides).length > 0 ? { overrides: nextOverrides } : {}),
      };
    }, true);
    if (createdId) setSelectedComponentId(createdId);
  };

  const handleLayerChange = (delta: number) => {
    if (!selectedComponentId) return;
    mutateCurrentSpec((spec) => ({
      ...spec,
      components: (spec.components ?? []).map((c) =>
        c.id === selectedComponentId
          ? {
              ...c,
              position: {
                ...c.position,
                zIndex: Math.max(1, (c.position.zIndex ?? 1) + delta),
              },
            }
          : c
      ),
    }), true);
  };

  const handleAddTextBox = () => {
    const newId = `text_${Date.now().toString(36).slice(-5)}`;
    mutateCurrentSpec((spec) => {
      const editorCfg = getSlideEditorConfig(spec.template_id ?? templateId);
      return {
        ...spec,
        components: [...(spec.components ?? []), editorCfg.createTextBox(newId)],
      };
    }, true);
    setSelectedComponentId(newId);
  };

  // Keyboard shortcuts for PowerPoint-style canvas editing
  useEffect(() => {
    if (!isEditingSlide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.hasAttribute("data-box-selected"));
      if (isTypingField) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && selectedComponentId) {
        e.preventDefault();
        handleDuplicateComponent();
        return;
      }
      if (e.key === "Escape") {
        if (selectedComponentId) setSelectedComponentId(null);
        else disableSlideEditing();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedComponentId) {
        e.preventDefault();
        handleDeleteComponent();
        return;
      }
      if (selectedComponentId && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 20 : 4;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        mutateCurrentSpec((spec) => ({
          ...spec,
          components: (spec.components ?? []).map((c) =>
            c.id === selectedComponentId
              ? { ...c, position: { ...c.position, x: c.position.x + dx, y: c.position.y + dy } }
              : c
          ),
        }), true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleSaveSlideChanges = async () => {
    flushPendingAutoSave();
  };

  return {
    isEditingSlide,
    setIsEditingSlide,
    saveSuccessMsg,
    setSaveSuccessMsg,
    selectedComponentId,
    setSelectedComponentId,
    selectedFieldKey,
    setSelectedFieldKey,
    undoStack,
    redoStack,
    activeFormat,
    enableSlideEditing,
    disableSlideEditing,
    handleUpdatePosition,
    handleUpdateRotation,
    handleUpdateContent,
    handleApplyFormat,
    handleUndo,
    handleRedo,
    handleDeleteComponent,
    handleDuplicateComponent,
    handleLayerChange,
    handleAddTextBox,
    handleSaveSlideChanges,
    pushUndoSnapshot,
  };
}
