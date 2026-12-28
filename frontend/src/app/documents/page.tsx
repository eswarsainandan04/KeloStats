"use client";

import React from "react";
import { FaPlus, FaSpinner } from "react-icons/fa6";
import { useCollections } from "@/hooks/documents/useCollections";
import CreateCollectionModal from "@/components/documents/CreateCollectionModal";
import CollectionModal from "@/components/documents/CollectionModal";

export default function DocumentsPage() {
  const state = useCollections();
  const {
    collections,
    loading,
    openCreateModal,
    handleOpenCollectionDetails,
  } = state;

  return (
    <div className="w-full flex-1 min-h-screen bg-[#f8fafc] px-6 sm:px-10 lg:px-12 py-8 space-y-8 animate-in fade-in duration-200">
      {/* Top Header Section matching Presentation Templates */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-2 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Upload documents
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-[#FF5148] border border-orange-200/80">
              {collections.length} {collections.length === 1 ? "Collection" : "Collections"}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Organize documents into vectorized knowledge pools for semantic search and AI presentation grounding.
          </p>
        </div>

        {/* + Create Collection Button */}
        <button
          onClick={openCreateModal}
          className="h-9 px-4 rounded-lg bg-[#FF5148] hover:bg-[#e64037] text-white font-semibold text-xs shadow-xs transition-colors flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <FaPlus className="w-3 h-3" />
          <span>Create Collection</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* Collections Section                                                      */}
      {/* ========================================================================= */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5 aspect-square animate-pulse flex flex-col justify-between items-center">
              <div className="w-full flex justify-between">
                <div className="h-5 w-16 bg-slate-100 rounded-full" />
                <div className="w-2.5 h-2.5 rounded-full bg-slate-100" />
              </div>
              <div className="w-20 h-20 bg-slate-100 rounded-2xl" />
              <div className="w-full space-y-2">
                <div className="h-4 bg-slate-100 rounded mx-auto w-3/4" />
                <div className="h-3 bg-slate-50 rounded mx-auto w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : collections.length === 0 ? (
        /* Empty State */
        <div className="p-12 text-center rounded-2xl border-2 border-dashed border-slate-200 bg-white/70">
          <div className="w-16 h-16 mb-4 flex items-center justify-center mx-auto">
            <img
              src="/collection.png"
              alt="No collections"
              className="w-14 h-14 object-contain opacity-50 grayscale hover:grayscale-0 transition-all"
            />
          </div>
          <h3 className="text-lg font-bold text-slate-800">No Document Collections Yet</h3>
          <p className="text-sm text-slate-500 max-w-sm mt-1 mb-6 leading-relaxed mx-auto">
            Create your first collection to upload PDFs, generate vector chunks, and enable multi-document AI querying.
          </p>
          <button
            onClick={openCreateModal}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#FF5148] hover:bg-[#e64037] shadow-md transition-all cursor-pointer"
          >
            + Create Collection
          </button>
        </div>
      ) : (
        /* Collections Grid matching Databases card layout & aspect-square size */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {collections.map((coll) => {
            const isProcessing = coll.status === "processing";
            const isFailed = coll.status === "failed";
            const fileCount = coll.documents?.length || coll.total_files || 0;

            return (
              <div
                key={coll.collection_id}
                onClick={() => !isProcessing && handleOpenCollectionDetails(coll)}
                className="group relative bg-white border border-slate-200 hover:border-[#FF5148] rounded-2xl p-5 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer flex flex-col justify-between items-center text-center aspect-square"
              >


                {/* Center: Collection 3D Icon */}
                <div className="w-20 h-20 sm:w-24 sm:h-24 p-1 my-auto flex items-center justify-center group-hover:scale-110 transition-transform duration-200 relative">
                  <img
                    src="/collection.png"
                    alt={coll.display_name}
                    className="w-full h-full object-contain pointer-events-none drop-shadow-sm"
                  />

                  {/* Processing Overlay Icon */}
                  {isProcessing && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 backdrop-blur-[1px] rounded-2xl">
                      <svg className="w-8 h-8 animate-spin text-[#FF5148]" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                    </div>
                  )}

                  {/* Failed Badge */}
                  {isFailed && (
                    <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md">
                      <span className="text-xs font-bold">!</span>
                    </div>
                  )}
                </div>

                {/* Bottom: Collection Title & Subtitle */}
                <div className="w-full">
                  <h3
                    className="text-sm font-bold text-slate-800 group-hover:text-[#FF5148] transition-colors truncate"
                    title={coll.display_name}
                  >
                    {coll.display_name}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    {isProcessing ? "Processing..." : isFailed ? "Failed" : `${fileCount} ${fileCount === 1 ? "file" : "files"}`}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF5148] opacity-0 group-hover:opacity-100 transition-opacity mt-1">
                    View Details &rarr;
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateCollectionModal state={state} />
      <CollectionModal state={state} />
    </div>
  );
}
