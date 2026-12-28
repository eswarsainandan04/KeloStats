"use client";

import React from "react";
import type { UseCollectionsReturn } from "@/hooks/documents/useCollections";

export default function CreateCollectionModal({ state }: { state: UseCollectionsReturn }) {
  const {
    createModalOpen,
    closeCreateModal,
    displayName,
    setDisplayName,
    selectedFiles,
    setSelectedFiles,
    dragActive,
    formError,
    setFormError,
    fileInputRef,
    formatFileSize,
    handleDrag,
    handleDrop,
    handleFileInputChange,
    handleUploadSubmit,
  } = state;

  const removeSelectedFile = (index: number) => setSelectedFiles((prev) => prev.filter((_, i) => i !== index));

  return (
    <>
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200/90 shadow-2xl p-6 sm:p-7 overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 flex items-center justify-center">
                  <img src="/collection.png" alt="Collection" className="w-9 h-9 object-contain drop-shadow-sm" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Create Collection</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pool multiple PDFs into a vectorized knowledge pool.
                  </p>
                </div>
              </div>

              {/* Close Button */}
              <button
                onClick={closeCreateModal}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleUploadSubmit} className="mt-5 space-y-5">
              {/* Display Name Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 tracking-wide uppercase">
                  Display Name <span className="text-[#FF5148]">*</span>
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="e.g. Q3 Financial Reports, HR Policies..."
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5148]/30 focus:border-[#FF5148] transition-all"
                  autoFocus
                />
              </div>

              {/* Drag & Drop Area */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 tracking-wide uppercase">
                  Attach Documents (.pdf) <span className="text-[#FF5148]">*</span>
                </label>

                <div
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-2 ${dragActive
                      ? "border-[#FF5148] bg-orange-50/80 scale-[1.01]"
                      : "border-slate-300 hover:border-[#FF5148] bg-slate-50/50 hover:bg-orange-50/30"
                    }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf"
                    multiple
                    onChange={handleFileInputChange}
                    className="hidden"
                  />

                  <div className="w-10 h-10 rounded-2xl bg-orange-100 text-[#FF5148] flex items-center justify-center shadow-2xs">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Drag & drop your <span className="text-[#FF5148]">.pdf</span> files here, or browse
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Supports multiple files simultaneously</p>
                  </div>
                </div>
              </div>

              {/* Attached Files List with Small Scroll Bar */}
              {selectedFiles.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>Attached Documents ({selectedFiles.length})</span>
                    <button
                      type="button"
                      onClick={() => setSelectedFiles([])}
                      className="text-xs text-red-500 hover:underline font-normal cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>

                  {/* Scrollable list with thin scrollbar */}
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 border border-slate-100 rounded-2xl p-2 bg-slate-50/40">
                    {selectedFiles.map((file, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[10px] shrink-0">
                            PDF
                          </span>
                          <span className="font-semibold text-slate-800 truncate" title={file.name}>
                            {file.name}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            ({formatFileSize(file.size)})
                          </span>
                        </div>

                        {/* Remove file button */}
                        <button
                          type="button"
                          onClick={() => removeSelectedFile(idx)}
                          className="w-6 h-6 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          title="Remove file"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Error Message */}
              {formError && (
                <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span>{formError}</span>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="px-4 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-100 text-slate-600 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!displayName.trim() || selectedFiles.length === 0}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-xs shadow-md transition-all ${!displayName.trim() || selectedFiles.length === 0
                      ? "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none"
                      : "bg-gradient-to-r from-[#FF5148] to-orange-500 hover:opacity-95 text-white shadow-[#FF5148]/25 cursor-pointer active:scale-95"
                    }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2.5}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <span>Upload & Process</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </>
  );
}
