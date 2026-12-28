"use client";

import React from "react";
import { FaHeart, FaPlus, FaRegHeart, FaSpinner } from "react-icons/fa6";
import { getSlideRenderer, parseSlideSpec } from "@/slides/registry";
import type { TemplateItem } from "./TemplateCard";

import type { SlideItem } from "@/utils/types";
export type { SlideItem };

interface TemplatePreviewModalProps {
  selectedTemplate: TemplateItem;
  isFav: boolean;
  slides: SlideItem[];
  loadingSlides: boolean;
  slideError: string | null;
  onBack: () => void;
  onToggleFavorite: (templateId: string, e?: React.MouseEvent) => void;
  onCreateProject: (template: TemplateItem, e?: React.MouseEvent) => void;
  renderCreateProjectModal: () => React.ReactNode;
}

export default function TemplatePreviewModal({
  selectedTemplate,
  isFav,
  slides,
  loadingSlides,
  slideError,
  onBack,
  onToggleFavorite,
  onCreateProject,
  renderCreateProjectModal,
}: TemplatePreviewModalProps) {
  const setSelectedTemplate = (_: TemplateItem | null) => onBack();
  const toggleFavorite = onToggleFavorite;
  const openCreateModal = onCreateProject;
  const fetchTemplates = () => onBack();

        return (
      <div className="fixed inset-0 z-50 bg-[#f4f6f9] flex flex-col overflow-y-auto overflow-x-hidden animate-in fade-in duration-150">
        {/* ===================================================================== */}
        {/* TOP PERSISTENT PREVIEW NAVIGATION BAR */}
        {/* Matches Image 2: < Back | [P] Template_Name.pptx   [♡] [+ Create Project] */}
        {/* ===================================================================== */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200/90 px-6 sm:px-10 h-16 flex items-center justify-between shadow-xs shrink-0">
          {/* Left: Back button & Title */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <button
              onClick={() => setSelectedTemplate(null)}
              className="px-3 py-1.5 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
              title="Return to templates catalog"
            >
              <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Back</span>
            </button>

            <div className="h-5 w-px bg-slate-200 shrink-0" />

            {/* PowerPoint Icon + File Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-md bg-gradient-to-br from-[#FF5148] to-orange-600 text-white flex items-center justify-center font-black text-xs shadow-xs shrink-0">
                P
              </div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate max-w-xs sm:max-w-md lg:max-w-xl">
                {selectedTemplate.template_name}.pptx
              </h1>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Heart Favorite Button */}
            <button
              onClick={(e) => toggleFavorite(selectedTemplate.template_id, e)}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                isFav
                  ? "border-rose-200 bg-rose-50 text-rose-500"
                  : "border-slate-200 text-slate-400 hover:text-rose-500 hover:border-rose-200 hover:bg-slate-50"
              }`}
              title={isFav ? "Favorited" : "Add to favorites"}
            >
              <svg className="w-4 h-4" fill={isFav ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                />
              </svg>
            </button>

            {/* Primary Action: + Create Project */}
            <button
              onClick={(e) => openCreateModal(selectedTemplate, e)}
              className="h-9 px-4 rounded-lg bg-[#FF5148] hover:bg-[#e64037] text-white font-semibold text-xs shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
            >
              <FaPlus className="w-3 h-3" />
              <span>Create Project</span>
            </button>
          </div>
        </header>

        {/* ===================================================================== */}
        {/* MAIN SLIDES PREVIEW CANVAS: VERTICALLY STACKED 16:9 SLIDES */}
        {/* Matches Image 2 layout */}
        {/* ===================================================================== */}
        <main className="flex-1 py-10 px-4 sm:px-8 max-w-[1280px] w-full mx-auto">
          {loadingSlides ? (
            <div className="flex flex-col items-center justify-center py-24 space-y-4">
              <div className="w-10 h-10 border-3 border-orange-200 border-t-[#FF5148] rounded-full animate-spin" />
              <p className="text-sm font-medium text-slate-500">Loading...</p>
            </div>
          ) : slideError ? (
            <div className="p-8 bg-white border border-rose-200 rounded-2xl text-center max-w-md mx-auto shadow-sm">
              <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="font-bold text-slate-800">Unable to load slides</h3>
              <p className="text-xs text-slate-500 mt-1">{slideError}</p>
              <button
                onClick={() => setSelectedTemplate(null)}
                className="mt-4 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors"
              >
                Back to Templates
              </button>
            </div>
          ) : slides.length === 0 ? (
            <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center max-w-md mx-auto shadow-sm">
              <p className="text-sm font-semibold text-slate-700">No slides found in S3 for this template.</p>
              <button
                onClick={() => setSelectedTemplate(null)}
                className="mt-4 px-4 py-2 bg-[#FF5148] text-white text-xs font-bold rounded-lg"
              >
                Return to Templates
              </button>
            </div>
          ) : (
            <div className="space-y-12">
              {slides.map((slide, idx) => (
                <div key={slide.filename || idx} className="flex flex-col items-center group">
                  {/* Slide Container with 16:9 Aspect Ratio */}
                  <div className="w-full aspect-[16/9] bg-white rounded-xl shadow-xl overflow-hidden border border-slate-200/80 relative">
                    {(() => {
                      const slideSpec = parseSlideSpec(slide);
                      if (!slideSpec) {
                        return (
                          <div className="w-full h-full flex items-center justify-center bg-white text-sm text-slate-400">
                            No slide JSON available.
                          </div>
                        );
                      }
                      const Renderer = getSlideRenderer(
                        selectedTemplate?.template_id || slideSpec.template_id
                      );
                      return <Renderer spec={slideSpec} className="w-full h-full" />;
                    })()}
                  </div>

                  {/* Slide numbering label */}
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-400 font-medium">
                    <span>
                      Slide {idx + 1} of {slides.length}
                    </span>
                    <span>•</span>
                    <span className="font-semibold text-slate-600">{slide.name}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>

        {/* Modal: Create Project (Shared) */}
        {renderCreateProjectModal()}
      </div>
    );
}
