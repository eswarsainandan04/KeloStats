"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { API_BASE_URL } from "@/utils/config";
import { fetchWithAuth, getStoredUserId } from "@/services/apiClient";
import Logo from "@/components/common/Logo";
import { resolveUserId } from "@/utils/formatters";
import ChatInterface from "@/components/workspace/ChatInterface";
import DesigningTools from "@/components/workspace/DesigningTools";
import SlidesSidebar, { type SlideData } from "@/components/workspace/SlidesSidebar";
import { useAutoSave } from "@/hooks/workspace/useAutoSave";
import { useLiveSlideStream } from "@/hooks/workspace/useLiveSlideStream";
import { useSlideEditor } from "@/hooks/workspace/useSlideEditor";
import {
  getSlideEditorConfig,
  getSlidePptxExporter,
  getSlideRenderer,
  parseSlideSpec,
} from "@/slides/registry";
import type { SlidePosition, SlideSpec } from "@/slides/registry";
import { exportSlidesToPdf } from "@/utils/exportPdf";
import {
  countJsonLines,
  parsePartialJson,
  sanitizePartialSlideSpec,
} from "@/utils/partialSlideJson";





function WorkspaceContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const getEffectiveUserId = () => resolveUserId(searchParams.get("user_id") || searchParams.get("userid_id"), getStoredUserId());

  const userId = getEffectiveUserId();

  useEffect(() => {
    if (!userId) {
      router.push("/");
    }
  }, [userId, router]);
  const projectId = searchParams.get("project_id") || "project_default";
  const projectName = searchParams.get("project_name") || "Presentation Project";
  const templateId = searchParams.get("template_id") || "";
  const databaseId = searchParams.get("database_id") || searchParams.get("db_id") || "";
  const databaseDisplayName = searchParams.get("display_name") || searchParams.get("database_display_name") || searchParams.get("db_name") || "";
  const collectionId = searchParams.get("collection_id") || "";
  const collectionDisplayName = searchParams.get("collection_display_name") || searchParams.get("col_name") || "";
  const rawSource = searchParams.get("source");
  const source: "database" | "documents" | "research" | undefined =
    rawSource === "research"
      ? "research"
      : rawSource === "documents" || (!databaseId && collectionId)
      ? "documents"
      : databaseId
      ? "database"
      : undefined;

  // Dynamic slides loaded directly from Supabase S3 JSON files
  const [slides, setSlides] = useState<SlideData[]>([]);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  // Left sidebar open/collapsed state
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Right sidebar (Chatbot) open/collapsed & resizable state
  const [isChatOpen, setIsChatOpen] = useState(true);
  const [chatWidth, setChatWidth] = useState(380);
  const [isDraggingChat, setIsDraggingChat] = useState(false);
  const isDraggingRef = useRef(false);

  const handleMouseDownResize = (e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    setIsDraggingChat(true);

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      // When slides are closed, allow stretching up to 85% of screen width (like Antigravity / Cursor)!
      const maxW = isSidebarOpen ? window.innerWidth * 0.75 : window.innerWidth * 0.88;
      const minW = 320;
      const newWidth = window.innerWidth - moveEvent.clientX;
      if (newWidth >= minW && newWidth <= maxW) {
        setChatWidth(newWidth);
      }
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
      setIsDraggingChat(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const isChatExpanded = chatWidth > 540;
  const toggleExpandChat = () => {
    if (isChatExpanded) {
      setChatWidth(380);
    } else {
      const targetW = isSidebarOpen
        ? Math.min(620, Math.max(480, window.innerWidth - 360))
        : Math.min(840, Math.max(540, window.innerWidth - 120));
      setChatWidth(targetW);
    }
  };

  // State for slide generation/saving indicator
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isSlideRefreshing, setIsSlideRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isAddingSlide, setIsAddingSlide] = useState(false);
  const [deletingSlideNum, setDeletingSlideNum] = useState<number | null>(null);

  // Speaker notes
  const [showNotes, setShowNotes] = useState(false);
  const [notesMap, setNotesMap] = useState<Record<number, string>>({});

  // Export dropdown state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [pdfExportSpec, setPdfExportSpec] = useState<SlideSpec | null>(null);
  const pdfCaptureRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { liveStream, lastStreamedSlideRef } = useLiveSlideStream({
    userId,
    projectId,
    slides,
    setSlides,
    setActiveSlideIndex,
    setIsSlideRefreshing,
  });

  const loadSlidesFromS3 = async (
    selectSlideIndex?: number,
    targetSlideNumber?: number,
    silent = false
  ) => {
    if (!userId || !projectId) return;

    // Skip blur transition when syncing right after a live-streamed slide update
    const recentlyStreamed =
      silent ||
      Boolean(
        targetSlideNumber &&
          lastStreamedSlideRef.current &&
          lastStreamedSlideRef.current.slideNumber === targetSlideNumber &&
          Date.now() - lastStreamedSlideRef.current.at < 15000
      );

    // Only set full loading if we don't have slides yet
    // When slides exist, preserve them on the slide bar and smoothly blur the PPT canvas
    if (slides.length === 0) {
      setLoading(true);
    } else if (!recentlyStreamed) {
      setIsSlideRefreshing(true);
    }
    setLoadError(null);
    setRefreshing(true);
    try {
      // 1. Primary endpoint: /api/workspace/slides/load
      const res = await fetchWithAuth(
        `${API_BASE_URL}/api/workspace/slides/load?user_id=${userId}&project_id=${projectId}`
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Failed to fetch presentation slides (status ${res.status})`);
      }
      const data = await res.json();
      const loadedSlides: SlideData[] = data.slides || [];
      setSlides(loadedSlides);

      // Determine active slide index
      if (typeof targetSlideNumber === "number" && targetSlideNumber > 0) {
        const foundIdx = loadedSlides.findIndex((s) => s.slide_number === targetSlideNumber);
        if (foundIdx !== -1) {
          setActiveSlideIndex(foundIdx);
        } else if (typeof selectSlideIndex === "number" && selectSlideIndex >= 0 && selectSlideIndex < loadedSlides.length) {
          setActiveSlideIndex(selectSlideIndex);
        }
      } else if (typeof selectSlideIndex === "number" && selectSlideIndex >= 0 && selectSlideIndex < loadedSlides.length) {
        setActiveSlideIndex(selectSlideIndex);
      } else if (loadedSlides.length > 0 && activeSlideIndex >= loadedSlides.length) {
        setActiveSlideIndex(0);
      }
    } catch (err: any) {
      setLoadError(err.message || "An error occurred while loading presentation slides.");
    } finally {
      setLoading(false);
      setRefreshing(false);
      // Reveal the PPT widget smoothly from blur to crisp presentation
      if (!recentlyStreamed) {
        setTimeout(() => {
          setIsSlideRefreshing(false);
        }, 500);
      }
    }
  };

  // Add new pure blank white slide in Supabase S3 (optionally after a specific slide number)
  const handleAddNewSlide = async (afterSlideNumber?: number) => {
    if (!userId || !projectId || isAddingSlide) return;
    setIsAddingSlide(true);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/workspace/slides/new_slide`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: userId,
          project_id: projectId,
          after_slide: typeof afterSlideNumber === "number" ? afterSlideNumber : undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to create new blank slide.");
      }

      const data = await res.json();
      const newSlideNum = data.slide_number;

      // Re-fetch slides list from S3 and select the new blank slide
      const fetchRes = await fetchWithAuth(
        `${API_BASE_URL}/api/workspace/slides/load?user_id=${userId}&project_id=${projectId}`
      );
      if (fetchRes.ok) {
        const freshData = await fetchRes.json();
        const loaded: SlideData[] = freshData.slides || [];
        setSlides(loaded);
        const newIdx = loaded.findIndex((s) => s.slide_number === newSlideNum);
        if (newIdx !== -1) {
          setActiveSlideIndex(newIdx);
        } else if (loaded.length > 0) {
          setActiveSlideIndex(loaded.length - 1);
        }
      }
    } catch (err: any) {
      console.error("Error creating new blank slide:", err);
      alert(err.message || "Failed to create new slide.");
    } finally {
      setIsAddingSlide(false);
    }
  };

  // Delete slide via /api/workspace/slides/delete_slide
  const handleDeleteSlide = async (slideNumber: number) => {
    if (!userId || !projectId || deletingSlideNum !== null) return;
    if (slides.length <= 1) {
      alert("Cannot delete the only remaining slide in the presentation.");
      return;
    }

    setDeletingSlideNum(slideNumber);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/workspace/slides/delete_slide`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: userId,
          project_id: projectId,
          slide_number: slideNumber,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to delete slide.");
      }

      // Re-fetch updated slides list from S3
      const fetchRes = await fetchWithAuth(
        `${API_BASE_URL}/api/workspace/slides/load?user_id=${userId}&project_id=${projectId}`
      );
      if (fetchRes.ok) {
        const freshData = await fetchRes.json();
        const loaded: SlideData[] = freshData.slides || [];
        setSlides(loaded);

        // Safely adjust activeSlideIndex so it never points out of bounds
        setActiveSlideIndex((prevIdx) => {
          if (prevIdx >= loaded.length) {
            return Math.max(0, loaded.length - 1);
          }
          return prevIdx;
        });
      }
    } catch (err: any) {
      console.error("Error deleting slide:", err);
      alert(err.message || "Failed to delete slide.");
    } finally {
      setDeletingSlideNum(null);
    }
  };

  useEffect(() => {
    loadSlidesFromS3();
  }, [userId, projectId]);

  const currentSlide = slides[activeSlideIndex];


  const { saveStatus, setSaveStatus, flushPendingAutoSave, scheduleAutoSave } = useAutoSave(
    userId,
    projectId
  );

  const {
    isEditingSlide,
    saveSuccessMsg,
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
  } = useSlideEditor({
    currentSlide,
    activeSlideIndex,
    templateId,
    setSlides,
    scheduleAutoSave,
    flushPendingAutoSave,
    setSaveStatus,
  });

  const handleDownloadPptx = async () => {
    if (exportingPptx) return;
    setExportOpen(false);
    flushPendingAutoSave();

    const parsedSlides = slides
      .map((s) => {
        const spec = parseSlideSpec(s);
        return spec ? { slide_number: s.slide_number, spec } : null;
      })
      .filter((item): item is { slide_number: number; spec: SlideSpec } => item !== null);

    if (parsedSlides.length === 0) {
      alert("No rendered slides available to export yet.");
      return;
    }

    setExportingPptx(true);
    try {
      const exportPptx = getSlidePptxExporter(templateId);
      await exportPptx({
        slides: parsedSlides,
        fileName: projectName || "Kelostats_Presentation",
      });
    } catch (err: any) {
      console.error("PPTX export error:", err);
      alert(err?.message || "Failed to export presentation as PPTX.");
    } finally {
      setExportingPptx(false);
    }
  };

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportOpen(false);
    flushPendingAutoSave();

    const parsedSlides = slides
      .map((s) => {
        const spec = parseSlideSpec(s);
        return spec ? { slide_number: s.slide_number, spec } : null;
      })
      .filter((item): item is { slide_number: number; spec: SlideSpec } => item !== null);

    if (parsedSlides.length === 0) {
      alert("No rendered slides available to export yet.");
      return;
    }

    setExportingPdf(true);
    setPdfProgress({ current: 1, total: parsedSlides.length });
    try {
      await exportSlidesToPdf({
        slides: parsedSlides,
        fileName: projectName || "Kelostats_Presentation",
        renderSlide: (spec) => setPdfExportSpec(spec),
        getCaptureElement: () => pdfCaptureRef.current,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });
    } catch (err: any) {
      console.error("PDF export error:", err);
      alert(err?.message || "Failed to export presentation as PDF.");
    } finally {
      setPdfExportSpec(null);
      setPdfProgress(null);
      setExportingPdf(false);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#f0f2f5] text-slate-900 font-sans overflow-hidden select-none">
      {/* ========================================================================= */}
      {/* TOP COMPACT APPLICATION BAR */}
      {/* ========================================================================= */}
      <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between z-30 shrink-0">
        {/* Left: Brand & Breadcrumbs */}
        <div className="flex items-center gap-3">
          <Link href="/home" className="flex items-center shrink-0">
            <Logo className="h-7 sm:h-8 w-auto" />
          </Link>
          <span className="text-slate-300 hidden sm:inline">/</span>
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-slate-800 truncate max-w-xs">{projectName}</span>
          </div>
        </div>

        {/* Center: Slide Count & Refresh Status */}
        <div className="hidden md:flex items-center gap-3">
          {slides.length > 0 && (
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-lg">
              Slide {activeSlideIndex + 1} of {slides.length}
            </span>
          )}
          {(refreshing || isSlideRefreshing) && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-orange-600 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-lg animate-pulse shadow-2xs">
              <svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              <span>Syncing slides...</span>
            </span>
          )}
        </div>

        {/* Right: Panel Toggles (Slides & Copilot) + Export Menu */}
        <div className="flex items-center gap-2">
          {/* IDE-style Panel Toggle Icons: Slides Sidebar & Copilot */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              title={isSidebarOpen ? "Hide slides sidebar" : "Show slides sidebar"}
              aria-label="Toggle slides sidebar"
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                isSidebarOpen
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-500 hover:text-slate-800 hover:bg-slate-100/70"
              }`}
            >
              <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="16" rx="2.5" strokeWidth={1.8} />
                {isSidebarOpen ? (
                  <rect x="4" y="5" width="6" height="14" rx="1.5" fill="currentColor" stroke="none" />
                ) : (
                  <path strokeLinecap="round" strokeWidth={1.8} d="M9.5 4v16" />
                )}
              </svg>
            </button>

            <button
              type="button"
              onClick={() => setIsChatOpen((prev) => !prev)}
              title={isChatOpen ? "Hide Copilot" : "Show Copilot"}
              aria-label="Toggle Copilot"
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                isChatOpen
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-500 hover:text-slate-800 hover:bg-slate-100/70"
              }`}
            >
              <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="16" rx="2.5" strokeWidth={1.8} />
                {isChatOpen ? (
                  <rect x="14" y="5" width="6" height="14" rx="1.5" fill="currentColor" stroke="none" />
                ) : (
                  <path strokeLinecap="round" strokeWidth={1.8} d="M14.5 4v16" />
                )}
              </svg>
            </button>
          </div>

          {/* Export Dropdown Button */}
          <div className="relative" ref={exportRef}>
            <button
              type="button"
              onClick={() => setExportOpen((prev) => !prev)}
              title="Export"
              aria-label="Export presentation"
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                exportOpen
                  ? "bg-slate-100 border-slate-300 text-slate-900"
                  : "bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M12 3v12m0-12l-4 4m4-4l4 4M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3" />
              </svg>
            </button>

            {exportOpen && (
              <div className="absolute right-0 mt-1.5 w-32 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-50 animate-in fade-in duration-100">
                <button
                  type="button"
                  onClick={handleDownloadPptx}
                  disabled={exportingPptx}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 text-[#D24726] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <rect x="3" y="4" width="18" height="14" rx="2" strokeWidth={1.8} />
                    <path strokeLinecap="round" strokeWidth={1.8} d="M8 21h8M12 18v3M9 9h2.5a1.5 1.5 0 010 3H9V9zM9 12v2" />
                  </svg>
                  <span>{exportingPptx ? "Exporting..." : "PPTX"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={exportingPdf}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 3h7l5 5v12a1 1 0 01-1 1H7a2 2 0 01-2-2V5a2 2 0 012-2z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M14 3v5h5M8 14h2.5a1 1 0 010 2H8v-2zm0 2v2" />
                  </svg>
                  <span>{exportingPdf ? "Exporting..." : "PDF"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* MAIN BODY: (LEFT: PPT CANVA EDITOR) + (RIGHT: COPILOT CHATBOT) */}
      {/* ========================================================================= */}
      <div className="flex-1 flex overflow-hidden">
        {/* ======================================================================= */}
        {/* LEFT COLUMN: PPT EDITOR (THUMBNAILS + 16:9 CANVAS) */}
        {/* ======================================================================= */}
        <div className="flex-1 flex overflow-hidden">
          <SlidesSidebar
            slides={slides}
            activeSlideIndex={activeSlideIndex}
            setActiveSlideIndex={setActiveSlideIndex}
            isSidebarOpen={isSidebarOpen}
            setIsSidebarOpen={setIsSidebarOpen}
            templateId={templateId}
            liveStream={liveStream}
            loading={loading}
            isAddingSlide={isAddingSlide}
            deletingSlideNum={deletingSlideNum}
            isSlideRefreshing={isSlideRefreshing}
            isEditingSlide={isEditingSlide}
            disableSlideEditing={disableSlideEditing}
            handleAddNewSlide={handleAddNewSlide}
            handleDeleteSlide={handleDeleteSlide}
          />

          {/* ===================================================================== */}
          {/* CENTER CANVAS AREA (16:9 Presentation Canvas) */}
          {/* ===================================================================== */}
          <div className="flex-1 min-w-0 flex flex-col bg-[#e9ecef] overflow-y-auto relative">
            {/* Designing Tools Toolbar placed at top of PPT page */}
            {isEditingSlide && (
              <div className="sticky top-0 z-30 w-full shrink-0 shadow-xs">
                <DesigningTools
                  onApplyFormat={handleApplyFormat}
                  onClose={disableSlideEditing}
                  saveStatus={saveStatus}
                  activeSlideNumber={currentSlide?.slide_number ?? (activeSlideIndex + 1)}
                  activeFormat={activeFormat}
                  hasSelection={Boolean(selectedComponentId)}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onAddTextBox={handleAddTextBox}
                  onDuplicate={handleDuplicateComponent}
                  onBringForward={() => handleLayerChange(1)}
                  onSendBackward={() => handleLayerChange(-1)}
                  onDelete={handleDeleteComponent}
                />
              </div>
            )}

            {/* Floating Open Slides Button (when sidebar is closed) */}
            {!isSidebarOpen && (
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                title="Open slides sidebar"
                className="absolute top-4 left-4 z-20 flex items-center gap-2 px-3 py-2 bg-white/95 backdrop-blur-sm border border-slate-200/90 shadow-md hover:shadow-lg rounded-xl text-xs font-semibold text-slate-700 hover:text-[#FF5148] transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <div className="w-5 h-5 rounded-md bg-orange-50 text-[#FF5148] flex items-center justify-center">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" />
                  </svg>
                </div>
                <span>Show Slides</span>
                {slides.length > 0 && (
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full font-bold">
                    {slides.length}
                  </span>
                )}
                <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}

            {/* Top-Right Canvas Floating Actions (Edit Icon + Open Copilot) */}
            {(!isEditingSlide && currentSlide) || !isChatOpen ? (
              <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
                {!isEditingSlide && currentSlide && (
                  <button
                    type="button"
                    onClick={enableSlideEditing}
                    title="Edit slide design and text"
                    aria-label="Edit slide"
                    className="w-9 h-9 bg-white/95 backdrop-blur-sm border border-slate-200/90 shadow-md hover:shadow-lg rounded-xl text-slate-600 hover:text-[#FF5148] hover:border-orange-200 flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                )}

                {!isChatOpen && (
                  <button
                    type="button"
                    onClick={() => setIsChatOpen(true)}
                    title="Open Copilot chat"
                    className="flex items-center gap-2 px-3 py-2 bg-white/95 backdrop-blur-sm border border-slate-200/90 shadow-md hover:shadow-lg rounded-xl text-xs font-semibold text-slate-700 hover:text-[#FF5148] transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-[#FF5148] to-orange-400 text-white flex items-center justify-center shadow-2xs">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                    <span>Copilot</span>
                    <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                )}
              </div>
            ) : null}
            {/* Canvas Viewport Container */}
            <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
              {loading && slides.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 bg-white rounded-2xl shadow-sm border border-slate-200">
                  <svg className="animate-spin w-8 h-8 text-[#FF5148] mb-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                  <p className="text-sm font-semibold text-slate-700">Loading presentation...</p>
                </div>
              ) : loadError && slides.length === 0 ? (
                <div className="p-8 max-w-md bg-white rounded-2xl shadow-sm border border-red-200 text-center">
                  <p className="text-sm font-bold text-red-600 mb-2">Failed to load presentation</p>
                  <p className="text-xs text-slate-500 mb-4">{loadError}</p>
                  <button
                    onClick={() => { loadSlidesFromS3(); }}
                    className="px-4 py-2 bg-[#FF5148] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : currentSlide ? (
                /* 16:9 Presentation Canvas rendered with live streaming or saved SlideSpec */
                (() => {
                  const isCurrentSlideLive =
                    liveStream.isStreaming &&
                    liveStream.slideNumber === currentSlide.slide_number;
                  const effectiveSlideSpec =
                    isCurrentSlideLive && liveStream.partialSpec
                      ? liveStream.partialSpec
                      : parseSlideSpec(currentSlide);
                  const showBlur = isSlideRefreshing && !isCurrentSlideLive;

                  return (
                    <div
                      onDoubleClick={
                        showBlur || isCurrentSlideLive || isEditingSlide
                          ? undefined
                          : enableSlideEditing
                      }
                      className={`w-full max-w-4xl aspect-[16/9] rounded-xs shadow-2xl relative bg-white group ${
                        isEditingSlide
                          ? "overflow-visible ring-1 ring-slate-400"
                          : "overflow-hidden border border-slate-200 hover:border-slate-300 cursor-pointer"
                      }`}
                      title={
                        showBlur
                          ? "Updating slide..."
                          : isEditingSlide
                          ? "Click to select, drag to move/resize/rotate, double-click to edit text"
                          : "Double-click slide to open Designing Tools"
                      }
                    >
                      {/* PPT Content with smooth blur-to-crisp reveal transition */}
                      <div
                        className="w-full h-full relative"
                        style={{
                          filter: showBlur ? "blur(14px) brightness(0.97)" : "blur(0px) brightness(1)",
                          opacity: showBlur ? 0.88 : 1,
                          transform: showBlur ? "scale(0.992)" : "scale(1)",
                          transition:
                            "filter 0.8s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)",
                          willChange: "filter, opacity, transform",
                        }}
                      >
                        {(() => {
                          if (!effectiveSlideSpec) {
                            return (
                              <div className="w-full h-full flex items-center justify-center bg-white text-sm text-slate-400">
                                Blank slide — ask Copilot to design this slide.
                              </div>
                            );
                          }
                          const Renderer = getSlideRenderer(
                            templateId || effectiveSlideSpec.template_id
                          );
                          return (
                            <Renderer
                              spec={effectiveSlideSpec}
                              className="w-full h-full"
                              isEditing={isEditingSlide}
                              selectedComponentId={selectedComponentId}
                              selectedFieldKey={selectedFieldKey}
                              onSelectComponent={setSelectedComponentId}
                              onSelectField={(compId, fieldKey) => {
                                if (compId !== null) setSelectedComponentId(compId);
                                setSelectedFieldKey(fieldKey);
                              }}
                              onUpdatePosition={handleUpdatePosition}
                              onUpdateRotation={handleUpdateRotation}
                              onUpdateContent={handleUpdateContent}
                              onCommitHistory={pushUndoSnapshot}
                            />
                          );
                        })()}
                      </div>

                      {/* Elegant Floating Badge during S3 Refresh */}
                      {showBlur && (
                        <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none animate-in fade-in duration-300">
                          <div className="flex items-center gap-2.5 px-4 py-2 bg-white/90 backdrop-blur-md shadow-xl border border-slate-200/80 rounded-full text-xs font-semibold text-slate-700">
                            <svg className="animate-spin w-4 h-4 text-[#FF5148]" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                            </svg>
                            <span>Updating Slide...</span>
                          </div>
                        </div>
                      )}

                      {!isEditingSlide && !showBlur && !isCurrentSlideLive && (
                        <div className="absolute bottom-2.5 right-3 z-20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-slate-900/80 backdrop-blur-xs text-white px-2.5 py-1 rounded-md text-[10px] font-medium shadow-sm">
                          Double-click slide to edit design
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <div className="text-sm text-slate-400">No active slide found.</div>
              )}
            </div>

            {/* Bottom Bar: Click to add notes */}
            <div className="border-t border-slate-200 bg-white shrink-0">
              <button
                type="button"
                onClick={() => setShowNotes(!showNotes)}
                className="w-full px-6 py-2 text-left text-xs font-medium text-slate-500 hover:text-slate-800 flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  <span>Click to add notes</span>
                </div>
                <span className="text-[10px] text-slate-400">{showNotes ? "▲ Hide" : "▼ Show"}</span>
              </button>

              {showNotes && (
                <div className="px-6 pb-4 pt-1 bg-white">
                  <textarea
                    rows={2}
                    value={notesMap[activeSlideIndex] || ""}
                    onChange={(e) =>
                      setNotesMap({ ...notesMap, [activeSlideIndex]: e.target.value })
                    }
                    placeholder="Enter presenter notes for this slide..."
                    className="w-full p-2.5 text-xs text-slate-800 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#FF5148]"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ======================================================================= */}
        {/* RIGHT COLUMN: COPILOT CHATBOT (RESIZABLE & COLLAPSIBLE) */}
        {/* ======================================================================= */}
        <div
          style={{ width: isChatOpen ? `${chatWidth}px` : "0px" }}
          className={`shrink-0 h-full bg-white relative flex flex-col ${
            isDraggingChat ? "select-none transition-none" : "transition-[width] duration-300 ease-in-out"
          } ${isChatOpen ? "border-l border-slate-200" : "border-l-0 overflow-hidden"}`}
        >
          {/* Draggable Resize Divider on left border */}
          {isChatOpen && (
            <div
              onMouseDown={handleMouseDownResize}
              className="absolute -left-1.5 top-0 bottom-0 w-3 cursor-col-resize z-30 group flex items-center justify-center"
              title="Drag to resize chat panel"
            >
              <div
                className={`w-1 h-full transition-colors ${
                  isDraggingChat ? "bg-[#FF5148]" : "bg-transparent group-hover:bg-[#FF5148]/60"
                }`}
              />
            </div>
          )}

          {isChatOpen && (
            <div className="h-full w-full overflow-hidden flex flex-col min-w-[300px]">
              <ChatInterface
                projectId={projectId}
                userId={userId}
                databaseId={databaseId}
                databaseDisplayName={databaseDisplayName}
                collectionId={collectionId}
                collectionDisplayName={collectionDisplayName}
                source={source}
                slideNumber={currentSlide?.slide_number ?? (activeSlideIndex + 1)}
                totalSlides={slides.length}
                onSelectSlide={(slideNum) => {
                  const idx = slides.findIndex((s) => s.slide_number === slideNum);
                  if (idx !== -1) setActiveSlideIndex(idx);
                }}
                onSlideRefreshRequired={(targetSlideNum) => {
                  loadSlidesFromS3(undefined, targetSlideNum);
                }}
                onClose={() => setIsChatOpen(false)}
                isExpanded={isChatExpanded}
                onToggleExpand={toggleExpandChat}
              />
            </div>
          )}
        </div>
      </div>

      {/* Toast Notification for Error when slides are already loaded */}
      {loadError && slides.length > 0 && (
        <div className="fixed top-14 right-6 z-50 bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{loadError}</span>
          <button onClick={() => setLoadError(null)} className="ml-2 text-red-400 hover:text-red-700 font-bold cursor-pointer">&times;</button>
        </div>
      )}

      {/* Toast Notification for Success */}
      {saveSuccessMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 backdrop-blur-md text-white px-4 py-2.5 rounded-xl shadow-2xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 border border-slate-700">
          <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Subtle PDF Export Progress Pill */}
      {exportingPdf && pdfProgress && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white px-4 py-2 rounded-lg shadow-lg text-xs font-medium flex items-center gap-2.5 border border-slate-700">
          <svg className="animate-spin w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
          <span>Exporting PDF ({pdfProgress.current}/{pdfProgress.total})...</span>
        </div>
      )}

      {/* Off-screen Native 1920×1080 Stage for Client-side PDF Capture */}
      {pdfExportSpec && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: "-10000px",
            top: 0,
            width: "1920px",
            height: "1080px",
            overflow: "hidden",
            pointerEvents: "none",
            zIndex: -1,
          }}
        >
          <div ref={pdfCaptureRef} style={{ width: "1920px", height: "1080px" }}>
            {(() => {
              const ExportRenderer = getSlideRenderer(pdfExportSpec.template_id ?? templateId);
              return <ExportRenderer spec={pdfExportSpec} isEditing={false} />;
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen flex items-center justify-center bg-white text-slate-400 text-sm">
          Loading workspace editor...
        </div>
      }
    >
      <WorkspaceContent />
    </Suspense>
  );
}
