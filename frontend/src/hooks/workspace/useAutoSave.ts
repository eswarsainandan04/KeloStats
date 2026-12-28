"use client";

import { useRef, useState } from "react";
import { saveSlideEditorTools } from "@/services/workspaceService";
import type { SlideSpec } from "@/slides/registry";

export function useAutoSave(userId: string, projectId: string) {
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{ slideNumber: number; spec: SlideSpec } | null>(null);

  const persistSlideSpec = async (slideNumber: number, specToSave: SlideSpec) => {
    if (!userId || !projectId) return;
    setSaveStatus("saving");
    try {
      const updatedJson = JSON.stringify(specToSave, null, 2);
      const res = await saveSlideEditorTools({
        user_id: userId,
        project_id: projectId,
        slide_number: slideNumber,
        slide_code: updatedJson,
        slide_json: specToSave,
        action: "update_slide",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to auto-save slide.");
      }
      setSaveStatus("saved");
    } catch (err) {
      console.error("Auto-save error:", err);
      setSaveStatus("error");
    }
  };

  const flushPendingAutoSave = () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    void persistSlideSpec(pending.slideNumber, pending.spec);
  };

  const scheduleAutoSave = (slideNumber: number, specToSave: SlideSpec) => {
    pendingSaveRef.current = { slideNumber, spec: specToSave };
    setSaveStatus("saving");
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      const pending = pendingSaveRef.current;
      if (!pending) return;
      pendingSaveRef.current = null;
      void persistSlideSpec(pending.slideNumber, pending.spec);
    }, 700);
  };

  return {
    saveStatus,
    setSaveStatus,
    persistSlideSpec,
    flushPendingAutoSave,
    scheduleAutoSave,
  };
}
