"use client";

import React, { Suspense } from "react";
import { FaPlus, FaRotateRight, FaSpinner, FaTrashCan } from "react-icons/fa6";
import { useWorkspaces } from "@/hooks/home/useWorkspaces";
import WorkspaceCard from "@/components/home/WorkspaceCard";
import CreateProjectModal from "@/components/home/CreateProjectModal";

function HomeContent() {
  const state = useWorkspaces();
  const {
    workspaces,
    loadingWorkspaces,
    workspaceSearch,
    setWorkspaceSearch,
    filteredWorkspaces,
    fetchWorkspaces,
    handleOpenCreateProject,
    handleEditWorkspace,
    projectToDelete,
    setProjectToDelete,
    isDeletingProject,
    deleteError,
    setDeleteError,
    handleConfirmDeleteProject,
  } = state;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 md:px-8 py-6 md:py-8">
      <div className="space-y-8 animate-in fade-in duration-200">
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-slate-900 tracking-tight">Your Workspaces</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-[#FF5148] border border-orange-200/80">
                    {filteredWorkspaces.length} {filteredWorkspaces.length === 1 ? "Project" : "Projects"}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {/* Search input */}
                  <div className="relative">
                    <svg className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      value={workspaceSearch}
                      onChange={(e) => setWorkspaceSearch(e.target.value)}
                      placeholder="Search workspaces..."
                      className="pl-9 pr-7 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/20 focus:border-[#FF5148] transition-all w-48 sm:w-64"
                    />
                    {workspaceSearch && (
                      <button
                        onClick={() => setWorkspaceSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm font-bold"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {/* Refresh Button */}
                  <button
                    onClick={fetchWorkspaces}
                    disabled={loadingWorkspaces}
                    title="Refresh"
                    className="h-9 w-9 rounded-lg border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <FaRotateRight className={`w-3.5 h-3.5 ${loadingWorkspaces ? "animate-spin text-[#FF5148]" : ""}`} />
                  </button>

                  <button
                    onClick={handleOpenCreateProject}
                    className="h-9 px-4 rounded-lg text-xs font-semibold text-white bg-[#FF5148] hover:bg-[#e64037] shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <FaPlus className="w-3 h-3" />
                    <span>New Project</span>
                  </button>
                </div>
              </div>

              {/* Loading State */}
              {loadingWorkspaces && workspaces.length === 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-56 rounded-2xl bg-slate-100 border border-slate-200 p-6 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-200" />
                        <div className="w-3/4 h-5 rounded-lg bg-slate-200" />
                        <div className="w-1/2 h-3 rounded-lg bg-slate-200" />
                      </div>
                      <div className="w-full h-10 rounded-xl bg-slate-200" />
                    </div>
                  ))}
                </div>
              )}

              {/* Zero Workspaces in Total */}
              {!loadingWorkspaces && workspaces.length === 0 && (
                <div className="p-12 text-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/40 flex flex-col items-center justify-center">
                  <div className="w-16 h-16 rounded-2xl bg-orange-100/70 text-[#FF5148] flex items-center justify-center mb-4 shadow-sm">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">Start a new presentation project</h2>
                  <p className="text-sm text-slate-500 max-w-md mt-1 mb-6">
                    Choose a connected database and a PowerPoint template to initialize your project workspace.
                  </p>
                  <button
                    onClick={handleOpenCreateProject}
                    className="px-6 py-3 rounded-xl text-sm font-bold text-white bg-[#FF5148] hover:bg-[#e64037] shadow-sm hover:shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Create Project</span>
                  </button>
                </div>
              )}

              {/* Workspaces Exist but Search Found Nothing */}
              {workspaces.length > 0 && filteredWorkspaces.length === 0 && (
                <div className="p-12 text-center rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col items-center justify-center">
                  <p className="text-sm font-semibold text-slate-700">No workspaces match "{workspaceSearch}"</p>
                  <p className="text-xs text-slate-400 mt-1">Try clearing your search query or check spelling.</p>
                  <button
                    onClick={() => setWorkspaceSearch("")}
                    className="mt-4 px-4 py-2 rounded-xl text-xs font-bold text-[#FF5148] bg-orange-50 hover:bg-orange-100 border border-orange-200 transition-colors cursor-pointer"
                  >
                    Clear Filter
                  </button>
                </div>
              )}

              {/* Workspaces Cards Grid */}
              {filteredWorkspaces.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredWorkspaces.map((ws) => (
            <WorkspaceCard
              key={ws.project_id}
              ws={ws}
              onEdit={handleEditWorkspace}
              onDelete={(w) => { setDeleteError(null); setProjectToDelete(w); }}
            />
          ))}
                  {/* Add New Project Card */}
                  <button
                    onClick={handleOpenCreateProject}
                    className="min-h-[260px] rounded-2xl border-2 border-dashed border-slate-200 hover:border-[#FF5148]/60 hover:bg-orange-50/30 p-6 flex flex-col items-center justify-center text-center transition-all group cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-orange-100 text-[#FF5148] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform shadow-2xs">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </div>
                    <span className="font-bold text-sm text-slate-800 group-hover:text-[#FF5148] transition-colors">Create Another Project</span>
                    <span className="text-xs text-slate-400 mt-1 max-w-[200px]">Connect database telemetry and synthesize a new presentation</span>
                  </button>
                </div>
              )}
            </div>
      </div>

      <CreateProjectModal state={state} />
      {projectToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header with warning icon */}
            <div className="p-6 pb-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-slate-900">Delete Project?</h3>
                  <p className="text-sm text-slate-500 mt-1">
                    Are you sure you want to delete <span className="font-semibold text-slate-800">"{projectToDelete.project_name}"</span>?
                  </p>
                </div>
              </div>


              {deleteError && (
                <div className="mt-3 p-3 bg-red-100/80 border border-red-300 rounded-xl text-xs text-red-800 font-medium">
                  {deleteError}
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingProject}
                onClick={() => {
                  setProjectToDelete(null);
                  setDeleteError(null);
                }}
                className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingProject}
                onClick={handleConfirmDeleteProject}
                className="h-9 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeletingProject ? (
                  <>
                    <FaSpinner className="animate-spin w-3 h-3" />
                    <span>Deleting Project...</span>
                  </>
                ) : (
                  <>
                    <FaTrashCan className="w-3 h-3" />
                    <span>Yes, Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}
