"use client";

import React from "react";
import { FaPlus, FaSpinner, FaTrashCan, FaTriangleExclamation } from "react-icons/fa6";
import { useDatabases } from "@/hooks/databases/useDatabases";
import SchemaModal from "@/components/database/SchemaModal";
import ConnectDatabaseModal from "@/components/database/ConnectDatabaseModal";

export default function DatabasesPage() {
  const state = useDatabases();
  const {
    databases,
    loading,
    popupError,
    setPopupError,
    selectedDb,
    setSelectedDb,
    schemaModalDb,
    selectedTable,
    isDeletingDb,
    showDeleteConfirm,
    setShowDeleteConfirm,
    deleteDbError,
    setDeleteDbError,
    getEngineInfo,
    openAddModal,
    fetchDatabases,
    handleOpenSchema,
    handleDeleteDatabase,
  } = state;

  return (
    <div className="w-full flex-1 min-h-screen bg-[#f8fafc] px-6 sm:px-10 lg:px-12 py-8 space-y-8 animate-in fade-in duration-200 relative">
      {/* Floating Error Popup (Shows ONLY if connection fails) */}
      {popupError && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-lg px-4 transition-all">
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 shadow-2xl flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-sm font-bold text-red-900">Database Connection Failed</p>
                <p className="text-xs text-red-700 mt-0.5 leading-relaxed">{popupError}</p>
              </div>
            </div>
            <button
              onClick={() => setPopupError(null)}
              className="text-red-400 hover:text-red-700 font-bold text-lg leading-none p-1 shrink-0 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Header Bar matching Presentation Templates */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-2 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Connected Databases
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-[#FF5148] border border-orange-200/80">
              {databases.length} {databases.length === 1 ? "Database" : "Databases"}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Connect your PostgreSQL, MySQL, or Oracle database to enable automated schema extraction and AI presentation synthesis.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="px-5 py-2.5 rounded-xl bg-[#FF5148] hover:bg-[#e64037] text-white font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-95"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Database</span>
        </button>
      </div>

      {/* Database Cards List */}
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
      ) : databases.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border-2 border-dashed border-slate-200 bg-white/70">
          <div className="w-12 h-12 rounded-xl bg-orange-100 text-[#FF5148] flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
            </svg>
          </div>
          <h3 className="font-bold text-slate-800 text-base">No databases connected yet</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1 mb-6">
            Connect your first PostgreSQL, MySQL, or Oracle SQL database to start generating presentations from telemetry.
          </p>
          <button
            onClick={openAddModal}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#FF5148] hover:bg-[#e64037] shadow-md transition-all cursor-pointer"
          >
            Connect Your First Database
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {databases.map((db) => {
            const dbTitle = db.display_name || db.database_name || db.service_name || "Database";
            const subTitle = db.database_name || db.service_name;
            const engine = getEngineInfo(db.database_type);

            return (
              <div
                key={db.db_id}
                onClick={() => {
                  setSelectedDb(db);
                  setShowDeleteConfirm(false);
                  setDeleteDbError(null);
                }}
                className="group relative bg-white border border-slate-200 hover:border-[#FF5148] rounded-2xl p-5 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer flex flex-col justify-between items-center text-center aspect-square"
              >
                {/* Top: Database Type with small icon & Active dot */}
                <div className="w-full flex items-center justify-between">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200/80 text-[11px] font-semibold text-slate-700">
                    <img src={engine.icon} alt={engine.name} className="w-3.5 h-3.5 object-contain" />
                    <span>{engine.name}</span>
                  </div>
                </div>

                {/* Center: Database 3D Icon */}
                <div className="w-20 h-20 sm:w-24 sm:h-24 p-1 my-auto flex items-center justify-center group-hover:scale-110 transition-transform duration-200">
                  <img
                    src="/database.png"
                    alt={dbTitle}
                    className="w-full h-full object-contain pointer-events-none drop-shadow-sm"
                  />
                </div>

                {/* Bottom: Database Title & Hover action */}
                <div className="w-full">
                  <h3
                    className="text-sm font-bold text-slate-800 group-hover:text-[#FF5148] transition-colors truncate"
                    title={dbTitle}
                  >
                    {dbTitle}
                  </h3>
                  {subTitle && subTitle !== dbTitle && (
                    <p className="text-[11px] text-slate-400 truncate mt-0.5" title={subTitle}>
                      {subTitle}
                    </p>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF5148] opacity-0 group-hover:opacity-100 transition-opacity mt-1">
                    View Details &rarr;
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {/* ========================================================================= */}
      {/* 1. OVERVIEW POPUP MODAL (Clean, Connection details only, no tabs/types) */}
      {/* ========================================================================= */}
      {selectedDb && !schemaModalDb && !selectedTable && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => {
            setSelectedDb(null);
            setShowDeleteConfirm(false);
          }}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl h-[460px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 flex items-center justify-center shrink-0">
                  <img src="/database.png" alt="Database" className="w-full h-full object-contain" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 leading-tight">
                      {selectedDb.display_name || selectedDb.database_name || selectedDb.service_name || "Database Info"}
                    </h2>
                    <span className="inline-block text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Active
                    </span>
                  </div>
                  {/* Database type with small icon */}
                  <div className="inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700">
                    <img
                      src={getEngineInfo(selectedDb.database_type).icon}
                      alt={getEngineInfo(selectedDb.database_type).name}
                      className="w-3.5 h-3.5 object-contain"
                    />
                    <span>{getEngineInfo(selectedDb.database_type).name}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDb(null);
                  setShowDeleteConfirm(false);
                }}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center font-bold text-base transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Connection Details: NO Type, NO Display Name, NO Tabs */}
            <div className="p-6 space-y-3 text-sm flex-1 overflow-y-auto">
              {selectedDb.database_name && (
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Database Name</span>
                  <span className="font-mono font-medium text-slate-800">{selectedDb.database_name}</span>
                </div>
              )}

              {selectedDb.service_name && (
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Service Name</span>
                  <span className="font-mono font-medium text-slate-800">{selectedDb.service_name}</span>
                </div>
              )}

              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Host</span>
                <span className="font-mono font-medium text-slate-800">{selectedDb.host}</span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Port</span>
                <span className="font-mono font-medium text-slate-800">{selectedDb.port}</span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Username</span>
                <span className="font-mono font-medium text-slate-800">{selectedDb.username}</span>
              </div>

              {selectedDb.schema_name && (
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Schema</span>
                  <span className="font-mono font-medium text-slate-800">{selectedDb.schema_name}</span>
                </div>
              )}

              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">SSL Mode</span>
                <span className="font-mono font-medium text-slate-800">{selectedDb.ssl_mode || "prefer"}</span>
              </div>
            </div>

            {/* Confirmation Step if user clicked delete */}
            {showDeleteConfirm && (
              <div className="mx-6 mb-4 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3 shrink-0 animate-in fade-in duration-150">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-200/70 text-slate-700 flex items-center justify-center shrink-0">
                    <FaTriangleExclamation className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Confirm Deletion</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Are you sure you want to permanently delete this database connection? Cached schemas and saved credentials will be removed.
                    </p>
                  </div>
                </div>

                {deleteDbError && (
                  <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
                    {deleteDbError}
                  </div>
                )}
              </div>
            )}

            {/* Footer with Delete, Schema, and Close */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              {showDeleteConfirm ? (
                <>
                  <button
                    type="button"
                    disabled={isDeletingDb}
                    onClick={() => {
                      setShowDeleteConfirm(false);
                      setDeleteDbError(null);
                    }}
                    className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={isDeletingDb}
                    onClick={handleDeleteDatabase}
                    className="h-9 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isDeletingDb ? (
                      <>
                        <FaSpinner className="w-3 h-3 animate-spin" />
                        <span>Deleting...</span>
                      </>
                    ) : (
                      <>
                        <FaTrashCan className="w-3 h-3" />
                        <span>Confirm Delete</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteDbError(null);
                      setShowDeleteConfirm(true);
                    }}
                    className="h-8 px-3 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <FaTrashCan className="w-3 h-3" />
                    <span>Delete Database</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenSchema(selectedDb)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-black rounded-lg shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                      </svg>
                      <span>Schema</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDb(null);
                        setShowDeleteConfirm(false);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <SchemaModal state={state} />
      <ConnectDatabaseModal state={state} />
    </div>
  );
}
