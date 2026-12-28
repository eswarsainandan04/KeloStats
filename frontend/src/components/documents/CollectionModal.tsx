"use client";

import React from "react";
import { FaSpinner, FaTrashCan } from "react-icons/fa6";
import type { UseCollectionsReturn } from "@/hooks/documents/useCollections";

export default function CollectionModal({ state }: { state: UseCollectionsReturn }) {
  const {
    activeCollection,
    selectedPdf,
    setSelectedPdf,
    isDeletingCollection,
    isDeletingPdf,
    showDeleteCollConfirm,
    setShowDeleteCollConfirm,
    isAppendingPdf,
    appendFileInputRef,
    formatFileSize,
    formatDate,
    handleCloseCollectionDetails,
    handleDeleteCollection,
    handleDeletePdf,
    handleAppendPdfFiles,
  } = state;

  return (
    <>
      {activeCollection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-3xl bg-white rounded-3xl border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-6 pb-4 border-b border-slate-100 flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src="/collection.png"
                  alt="Collection"
                  className="w-14 h-14 object-contain drop-shadow-sm shrink-0"
                />
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                      {activeCollection.display_name}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-[#FF5148] border border-[#FF5148]/20">
                      {activeCollection.documents?.length || 0} PDFs
                    </span>
                  </div>
                </div>
              </div>

              {/* Close Button */}
              <button
                onClick={handleCloseCollectionDetails}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body: Left PDF List Box | Right PDF Info View */}
            <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-5 min-h-[350px]">
              {/* Box inside containing the PDFs (3 cols) */}
              <div className="md:col-span-3 border-r border-slate-100 p-5 overflow-y-auto space-y-3 bg-slate-50/40">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    PDF Documents ({activeCollection.documents?.length || 0})
                  </h4>
                  <span className="text-[11px] text-slate-400">Click a PDF to view details</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  {(activeCollection.documents || []).map((doc, idx) => {
                    const isSelected = selectedPdf?.document_id === doc.document_id;
                    const truncatedName =
                      doc.file_name && doc.file_name.length > 15
                        ? doc.file_name.slice(0, 12) + "..."
                        : doc.file_name;

                    return (
                      <div
                        key={doc.document_id || idx}
                        onClick={() => setSelectedPdf(doc)}
                        className={`flex flex-col items-center text-center p-3 rounded-2xl border transition-all cursor-pointer group ${isSelected
                            ? "border-[#FF5148] bg-white ring-2 ring-[#FF5148]/20 shadow-xs"
                            : "border-slate-200/80 bg-white hover:border-orange-200 hover:shadow-xs"
                          }`}
                      >
                        {/* PDF Icon */}
                        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-2 shadow-2xs group-hover:scale-105 transition-transform">
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={1.75}
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                        </div>
                        <span
                          className="text-xs font-bold text-slate-800 w-full break-words"
                          title={doc.file_name}
                        >
                          {truncatedName}
                        </span>
                        <span className="text-[10px] text-slate-400 mt-1">
                          {formatFileSize(doc.file_size)}
                        </span>
                      </div>
                    );
                  })}

                  {/* Dotted Square + Card to Add New PDFs */}
                  <div
                    onClick={() => !isAppendingPdf && appendFileInputRef.current?.click()}
                    className={`flex flex-col items-center justify-center p-3 rounded-2xl border-2 border-dashed transition-all cursor-pointer select-none min-h-[110px] ${
                      isAppendingPdf
                        ? "border-orange-300 bg-orange-50/50 cursor-wait opacity-80"
                        : "border-slate-300 hover:border-[#FF5148] bg-slate-50/60 hover:bg-orange-50/30 group active:scale-95"
                    }`}
                  >
                    <input
                      ref={appendFileInputRef}
                      type="file"
                      accept=".pdf"
                      multiple
                      onChange={handleAppendPdfFiles}
                      className="hidden"
                    />

                    {isAppendingPdf ? (
                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <svg className="w-6 h-6 animate-spin text-[#FF5148]" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                        </svg>
                        <span className="text-[10px] font-bold text-orange-600">Indexing...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <div className="w-10 h-10 rounded-2xl bg-orange-100/80 text-[#FF5148] flex items-center justify-center shadow-2xs group-hover:scale-110 transition-transform">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                          </svg>
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 group-hover:text-[#FF5148] transition-colors">
                          Add PDF
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Side: PDF Info Panel (2 cols) */}
              <div className="md:col-span-2 p-5 bg-white flex flex-col justify-between overflow-y-auto">
                {selectedPdf ? (
                  <div className="space-y-4">
                    <div>
                      <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 font-bold text-[10px] uppercase">
                        PDF Details
                      </span>
                      <h3
                        className="text-base font-extrabold text-slate-900 mt-1.5 break-words"
                        title={selectedPdf.file_name}
                      >
                        {selectedPdf.file_name && selectedPdf.file_name.length > 18
                          ? selectedPdf.file_name.slice(0, 14) + "..."
                          : selectedPdf.file_name}
                      </h3>
                    </div>

                    {/* Metadata Specs Table: strictly File Name, File Type, File Size, Total Pages */}
                    <div className="space-y-2.5 rounded-2xl bg-slate-50 p-4 border border-slate-100 text-xs">
                      <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                        <span className="text-slate-500">File Name:</span>
                        <span
                          className="font-semibold text-slate-800 text-right max-w-[140px] truncate"
                          title={selectedPdf.file_name}
                        >
                          {selectedPdf.file_name && selectedPdf.file_name.length > 14
                            ? selectedPdf.file_name.slice(0, 11) + "..."
                            : selectedPdf.file_name}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                        <span className="text-slate-500">File Type:</span>
                        <span className="font-semibold text-slate-800 uppercase">
                          {selectedPdf.file_type || "PDF"}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                        <span className="text-slate-500">File Size:</span>
                        <span className="font-semibold text-slate-800">{formatFileSize(selectedPdf.file_size)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-slate-500">Total Pages:</span>
                        <span className="font-semibold text-slate-800">{selectedPdf.total_pages ?? "—"}</span>
                      </div>
                    </div>

                    {/* Delete PDF Button */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => handleDeletePdf(selectedPdf.document_id)}
                        disabled={isDeletingPdf === selectedPdf.document_id}
                        className="w-full h-9 flex items-center justify-center gap-2 px-3.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-medium text-xs border border-slate-200 hover:border-slate-300 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isDeletingPdf === selectedPdf.document_id ? (
                          <FaSpinner className="w-3 h-3 animate-spin" />
                        ) : (
                          <FaTrashCan className="w-3 h-3" />
                        )}
                        <span>{isDeletingPdf === selectedPdf.document_id ? "Deleting PDF..." : "Delete PDF"}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center text-slate-400 py-8">
                    <svg className="w-8 h-8 text-slate-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <p className="text-xs">Select a PDF to view information</p>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Bottom Bar: Delete Collection Button */}
            <div className="p-4 px-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400">Created: {formatDate(activeCollection.created_at)}</span>
              </div>

              {showDeleteCollConfirm ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-700">Delete collection and all vectors?</span>
                  <button
                    onClick={handleDeleteCollection}
                    disabled={isDeletingCollection}
                    className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs cursor-pointer inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    {isDeletingCollection ? (
                      <>
                        <FaSpinner className="w-3 h-3 animate-spin" />
                        <span>Deleting...</span>
                      </>
                    ) : (
                      <>
                        <FaTrashCan className="w-3 h-3" />
                        <span>Yes, Delete</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setShowDeleteCollConfirm(false)}
                    className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-xs cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowDeleteCollConfirm(true)}
                  className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 font-medium text-xs transition-colors cursor-pointer"
                >
                  <FaTrashCan className="w-3 h-3" />
                  <span>Delete Collection</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
