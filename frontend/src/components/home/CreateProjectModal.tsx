"use client";

import React from "react";
import { FaPlus, FaSpinner } from "react-icons/fa6";
import { API_BASE_URL } from "@/utils/config";
import type { UseWorkspacesReturn } from "@/hooks/home/useWorkspaces";

export default function CreateProjectModal({ state }: { state: UseWorkspacesReturn }) {
  const {
    projectModalOpen,
    setProjectModalOpen,
    projectStep,
    setProjectStep,
    projectName,
    setProjectName,
    availableTemplates,
    loadingTemplates,
    selectedTemplateId,
    setSelectedTemplateId,
    submitting,
    creationError,
    setCreationError,
    handleLetsGo,
  } = state;

  return (
    <>
      {projectModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => !submitting && setProjectModalOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Clean Minimal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-slate-400">
                    Step {projectStep} of 2
                  </span>
                  <div className="flex items-center gap-1">
                    <span
                      className={`h-1 rounded-full transition-all ${
                        projectStep === 1 ? "w-4 bg-slate-900" : "w-2 bg-slate-300"
                      }`}
                    />
                    <span
                      className={`h-1 rounded-full transition-all ${
                        projectStep === 2 ? "w-4 bg-slate-900" : "w-2 bg-slate-200"
                      }`}
                    />
                  </div>
                </div>
                <h2 className="text-sm font-semibold text-slate-900 mt-1">
                  {projectStep === 1 ? "New Project" : "Choose a Template"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {projectStep === 1
                    ? "Name your workspace to organize slides and insights."
                    : "Select a layout style for your presentation."}
                </p>
              </div>

              {!submitting && (
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(false)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            {/* Error Banner if Creation Fails */}
            {creationError && (
              <div className="mx-5 mt-4 px-3 py-2.5 bg-slate-100 border border-slate-300 rounded-lg text-xs text-slate-700 font-medium flex items-center gap-2">
                <svg className="w-4 h-4 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{creationError}</span>
              </div>
            )}

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto flex-1">
              {/* STEP 1: ENTER PROJECT NAME */}
              {projectStep === 1 && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Project name
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. Q4 Executive Review"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 text-sm text-slate-900 placeholder-slate-400 transition-colors"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && projectName.trim()) {
                        setProjectStep(2);
                      }
                    }}
                  />
                  <p className="text-[11.5px] text-slate-400">
                    Stores your slides and conversation history in one workspace.
                  </p>
                </div>
              )}

              {/* STEP 2: CHOOSE YOUR PPT TEMPLATE */}
              {projectStep === 2 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-medium uppercase tracking-wider text-slate-400">
                      Templates
                    </span>
                    <span>
                      {availableTemplates.length}{" "}
                      {availableTemplates.length === 1 ? "template" : "templates"}
                    </span>
                  </div>

                  {loadingTemplates ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      Loading templates...
                    </div>
                  ) : availableTemplates.length === 0 ? (
                    <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60">
                      <p className="text-xs font-medium text-slate-700">No templates available.</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Add a template to get started.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-0.5">
                      {availableTemplates.map((tmpl) => {
                        const isSelected = selectedTemplateId === tmpl.template_id;
                        const previewSrc = tmpl.preview_url
                          ? `${API_BASE_URL}${tmpl.preview_url}`
                          : `${API_BASE_URL}/api/templates/${tmpl.template_id}/preview`;

                        return (
                          <button
                            key={tmpl.template_id}
                            type="button"
                            onClick={() => setSelectedTemplateId(tmpl.template_id)}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2 group ${
                              isSelected
                                ? "border-slate-900 bg-slate-50/80 ring-1 ring-slate-900/10"
                                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                            }`}
                          >
                            {/* Preview Thumbnail */}
                            <div className="relative aspect-[16/9] w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200/80">
                              <img
                                src={previewSrc}
                                alt={tmpl.template_name}
                                loading="lazy"
                                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.01]"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = "none";
                                }}
                              />
                              <div className="absolute inset-0 bg-slate-50 -z-10 flex items-center justify-center">
                                <span className="text-[10px] font-medium text-slate-400">
                                  Preview
                                </span>
                              </div>
                            </div>

                            {/* Title & Selection Indicator */}
                            <div className="flex items-center justify-between gap-2 px-0.5">
                              <span
                                className="text-xs font-medium text-slate-800 truncate"
                                title={tmpl.template_name}
                              >
                                {tmpl.template_name}
                              </span>

                              <span
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {isSelected && (
                                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                  </svg>
                                )}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Clean Footer Controls */}
            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
              {projectStep === 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setProjectModalOpen(false)}
                    className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={!projectName.trim()}
                    onClick={() => setProjectStep(2)}
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-2xs transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Next</span>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setProjectStep(1)}
                    className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedTemplateId || availableTemplates.length === 0 || submitting}
                    onClick={handleLetsGo}
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-2xs transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                        </svg>
                        <span>Creating...</span>
                      </>
                    ) : (
                      <span>Create Project</span>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
