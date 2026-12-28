"use client";

import React from "react";
import { parseSlideSpec, getSlideRenderer } from "@/slides/registry";
import type { SlideSpec } from "@/slides/registry";

export interface SlideData {
  slide_number: number;
  filename: string;
  s3_key?: string;
  name?: string;
  url?: string;
  json?: SlideSpec | Record<string, unknown> | null;
  slide_code?: string;
  slide_json?: SlideSpec | Record<string, unknown>;
}

export interface LiveStreamState {
  isStreaming: boolean;
  slideNumber: number | null;
  partialSpec: SlideSpec | null;
  rawChars: number;
  rawLines: number;
  componentCount: number;
  justCompleted: boolean;
}

function SlideThumbnail({
  slide,
  templateId,
  overrideSpec,
}: {
  slide: SlideData;
  templateId?: string;
  overrideSpec?: SlideSpec | null;
}) {
  const slideSpec = overrideSpec ?? parseSlideSpec(slide);

  if (!slideSpec) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-white text-[10px] text-slate-300 select-none">
        Blank Slide
      </div>
    );
  }

  const Renderer = getSlideRenderer(templateId || slideSpec.template_id);
  return (
    <div className="w-full h-full relative overflow-hidden bg-white pointer-events-none select-none">
      <Renderer spec={slideSpec} className="w-full h-full" />
    </div>
  );
}


interface SlidesSidebarProps {
  slides: SlideData[];
  activeSlideIndex: number;
  setActiveSlideIndex: (index: number) => void;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
  templateId: string;
  liveStream: LiveStreamState;
  loading: boolean;
  isAddingSlide: boolean;
  deletingSlideNum: number | null;
  isSlideRefreshing: boolean;
  isEditingSlide: boolean;
  disableSlideEditing: () => void;
  handleAddNewSlide: (afterSlideNumber?: number) => void;
  handleDeleteSlide: (slideNumber: number) => void;
}

export default function SlidesSidebar({
  slides,
  activeSlideIndex,
  setActiveSlideIndex,
  isSidebarOpen,
  setIsSidebarOpen,
  templateId,
  liveStream,
  loading,
  isAddingSlide,
  deletingSlideNum,
  isSlideRefreshing,
  isEditingSlide,
  disableSlideEditing,
  handleAddNewSlide,
  handleDeleteSlide,
}: SlidesSidebarProps) {
  return (
          <div
            className={`${
              isSidebarOpen ? "w-60 border-r" : "w-0 border-r-0"
            } shrink-0 bg-white border-slate-200 flex flex-col transition-all duration-300 ease-in-out overflow-hidden`}
          >
            {/* Sidebar Header: Slides Title + Count + Collapse Button */}
            <div className="h-11 border-b border-slate-200 flex items-center justify-between px-3.5 shrink-0 bg-white min-w-[240px]">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-orange-50 text-[#FF5148] flex items-center justify-center shadow-2xs">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" />
                  </svg>
                </div>
                <span className="text-xs font-bold text-slate-800 tracking-tight">Slides</span>
                {slides.length > 0 && (
                  <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    {slides.length}
                  </span>
                )}
              </div>

              {/* Close / Collapse Slide Bar Button */}
              <button
                type="button"
                onClick={() => setIsSidebarOpen(false)}
                title="Close slides sidebar"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                </svg>
              </button>
            </div>

            {/* Subtle Slim Progress Bar on sidebar during refresh (non-disruptive) */}
            {isSlideRefreshing && (
              <div className="h-0.5 w-full bg-orange-100 overflow-hidden shrink-0">
                <div className="h-full bg-gradient-to-r from-orange-400 to-[#FF5148] animate-pulse w-full" />
              </div>
            )}

            {/* Thumbnails Scrollable List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3 min-w-[240px] custom-chat-scrollbar">
              {loading && slides.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading slides...
                </div>
              ) : slides.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 px-2">
                  No slides found in workspace.
                </div>
              ) : (
                slides.map((slide, idx) => {
                  const isActive = activeSlideIndex === idx;
                  return (
                    <div
                      key={slide.s3_key ? `${slide.s3_key}-${idx}` : `slide-${slide.slide_number}-${idx}`}
                      className="relative flex items-start gap-2 group"
                    >
                      {/* Slide Number */}
                      <span className="text-[11px] font-bold text-slate-400 w-3 pt-1 text-right shrink-0 group-hover:text-slate-600 transition-colors">
                        {idx + 1}
                      </span>

                      {/* Thumbnail Preview Card Wrapper */}
                      <div className="relative flex-1">
                        <div
                          onClick={() => {
                            if (isEditingSlide) disableSlideEditing();
                            setActiveSlideIndex(idx);
                          }}
                          className={`w-full aspect-[16/9] rounded-md cursor-pointer transition-all border overflow-hidden shadow-xs relative bg-white ${
                            isActive
                              ? "border-2 border-[#FF5148] ring-2 ring-[#FF5148]/20 shadow-sm"
                              : "border-slate-200 hover:border-slate-400 hover:bg-slate-50"
                          }`}
                        >
                          <div className="absolute inset-0 z-10 cursor-pointer" />
                          <SlideThumbnail
                            slide={slide}
                            templateId={templateId}
                            overrideSpec={
                              liveStream.isStreaming &&
                              liveStream.slideNumber === slide.slide_number &&
                              liveStream.partialSpec
                                ? liveStream.partialSpec
                                : null
                            }
                          />
                        </div>

                        {/* Action Buttons: Add Slide After (+) & Delete Slide, placed side-by-side at bottom */}
                        <div
                          className={`absolute -bottom-2.5 -right-1.5 items-center gap-1.5 z-20 ${
                            isActive ? "flex" : "hidden group-hover:flex"
                          }`}
                        >
                          {/* Insert Slide After Button (+) */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddNewSlide(slide.slide_number);
                            }}
                            disabled={isAddingSlide}
                            title={`Insert new slide after Slide ${slide.slide_number}`}
                            className="w-7 h-7 rounded-full bg-slate-800 hover:bg-[#FF5148] text-white shadow-md flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer border-2 border-white disabled:opacity-50"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                            </svg>
                          </button>

                          {/* Delete Slide Dustbin Icon Button */}
                          {slides.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSlide(slide.slide_number);
                              }}
                              disabled={deletingSlideNum === slide.slide_number}
                              title="Delete slide"
                              className="w-7 h-7 rounded-full bg-[#E06D3E] hover:bg-red-600 text-white shadow-md flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer border-2 border-white disabled:opacity-50"
                            >
                              {deletingSlideNum === slide.slide_number ? (
                                <svg className="animate-spin w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                </svg>
                              ) : (
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                  />
                                </svg>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Quick Add Slide Button at bottom of thumbnail strip */}
              {!loading && slides.length > 0 && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => handleAddNewSlide()}
                    disabled={isAddingSlide}
                    className="w-full py-2.5 px-3 border border-dashed border-slate-300 hover:border-[#FF5148] hover:text-[#FF5148] hover:bg-orange-50/60 rounded-xl text-xs font-semibold text-slate-600 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs hover:shadow-xs disabled:opacity-50"
                  >
                    {isAddingSlide ? (
                      <svg className="animate-spin w-3.5 h-3.5 text-[#FF5148]" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                    ) : (
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    )}
                    <span>Add Blank Slide</span>
                  </button>
                </div>
              )}
            </div>
          </div>
  );
}
