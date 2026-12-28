"use client";

import React from "react";
import type { UseDatabasesReturn } from "@/hooks/databases/useDatabases";

export default function SchemaModal({ state }: { state: UseDatabasesReturn }) {
  const {
    schemaModalDb,
    setSchemaModalDb,
    selectedTable,
    setSelectedTable,
    tableTab,
    setTableTab,
    schemaData,
    loadingSchema,
    schemaError,
    setSelectedDb,
    fetchDatabaseSchema,
  } = state;

  return (
    <>
      {schemaModalDb && !selectedTable && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setSchemaModalDb(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl h-[460px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 flex items-center justify-center shrink-0">
                  <img src="/database.png" alt="Database" className="w-full h-full object-contain" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 leading-tight">
                    {schemaModalDb.display_name || schemaModalDb.database_name || "Database"} - Tables
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">Database Schema</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSchemaModalDb(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center font-bold text-base transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body: Tables List */}
            <div className="p-6 overflow-y-auto flex-1">
              {loadingSchema ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
                  <div className="w-8 h-8 border-3 border-orange-200 border-t-[#FF5148] rounded-full animate-spin mb-3" />
                  <p className="text-sm font-semibold text-slate-700">Loading Tables...</p>
                </div>
              ) : schemaError ? (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  <p className="font-bold text-red-900 mb-1">Failed to load schema</p>
                  <p>{schemaError}</p>
                  <button
                    type="button"
                    onClick={() => fetchDatabaseSchema(schemaModalDb.db_id)}
                    className="mt-3 px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold text-xs hover:bg-red-700 transition-colors cursor-pointer"
                  >
                    Retry Loading
                  </button>
                </div>
              ) : !schemaData || !schemaData.tables || schemaData.tables.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                  No tables found in this database.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {schemaData.tables.map((table: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs flex flex-col items-center justify-center text-center gap-2.5 transition-all"
                    >
                      {/* small size table_name */}
                      <span className="text-xs font-mono font-bold text-slate-800 break-all leading-tight">
                        {table.table_name}
                      </span>

                      {/* table.png button below table name that's it - the img itself is a button */}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTable(table);
                          setTableTab("schema_info");
                        }}
                        className="p-1.5 rounded-xl hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
                        title={`Open ${table.table_name}`}
                      >
                        <img
                          src="/table.png"
                          alt="Table"
                          className="w-12 h-12 object-contain hover:scale-105 transition-transform"
                        />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedDb(schemaModalDb);
                  setSchemaModalDb(null);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              >
                &larr; Back to Overview
              </button>
              <button
                type="button"
                onClick={() => setSchemaModalDb(null)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. TABLE DETAILS POPUP: Schema Info & Sample Data Tab Switching */}
      {/* ========================================================================= */}
      {selectedTable && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setSelectedTable(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl h-[460px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 p-1.5 flex items-center justify-center shrink-0 border border-slate-200">
                  <img src="/table.png" alt="Table" className="w-full h-full object-contain" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 font-mono leading-tight">
                    {selectedTable.table_name}
                  </h2>
                  <p className="text-xs text-slate-400">Table Information</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTable(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center font-bold text-base transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Tab Switching: Middle / Center aligned */}
            <div className="px-6 border-b border-slate-100 flex items-center justify-center gap-8 bg-slate-50/70 shrink-0">
              <button
                type="button"
                onClick={() => setTableTab("schema_info")}
                className={`px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  tableTab === "schema_info"
                    ? "border-[#FF5148] text-[#FF5148]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Schema Info
              </button>
              <button
                type="button"
                onClick={() => setTableTab("sample_data")}
                className={`px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  tableTab === "sample_data"
                    ? "border-[#FF5148] text-[#FF5148]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Sample Data
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-hidden flex-1 flex flex-col">
              {/* TAB 1: SCHEMA INFO */}
              {tableTab === "schema_info" && (
                <div className="flex flex-col h-full">
                  {/* no of rows, no of columns */}
                  <div className="flex items-center gap-8 mb-4 p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs shrink-0">
                    <div>
                      <span className="text-slate-500">No. of Rows:</span>
                      <strong className="text-slate-900 font-bold ml-1.5">
                        {Number(selectedTable.number_of_rows || 0).toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">No. of Columns:</span>
                      <strong className="text-slate-900 font-bold ml-1.5">
                        {selectedTable.number_of_columns || selectedTable.column_wise_summary?.length || 0}
                      </strong>
                    </div>
                  </div>

                  {/* 2 column table with column name & data type, with vertical scrollbar */}
                  <div className="border border-slate-200 rounded-xl overflow-y-auto overflow-x-auto flex-1 shadow-2xs">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                        <tr>
                          <th className="py-2.5 px-4 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">
                            Column Name
                          </th>
                          <th className="py-2.5 px-4 font-bold text-slate-700 bg-slate-50">
                            Data Type
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedTable.column_wise_summary?.map((col: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-2 px-4 font-mono font-medium text-slate-900 whitespace-nowrap border-r border-slate-100">
                              {col.column_name}
                            </td>
                            <td className="py-2 px-4 font-mono text-slate-600 whitespace-nowrap">
                              {col.data_type}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: SAMPLE DATA (Real col 1 | col 2 | col 3 table with horizontal & vertical scrollbars) */}
              {tableTab === "sample_data" && (() => {
                const columns: any[] = selectedTable.column_wise_summary || [];
                const maxRows = Math.max(
                  0,
                  ...columns.map((c: any) => (c.sample_values?.length || c.categories?.length || 0))
                );

                if (columns.length === 0 || maxRows === 0) {
                  return (
                    <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                      No sample data available for this table.
                    </div>
                  );
                }

                return (
                  <div className="flex flex-col h-full">
                    {/* Real Table with col1 | col2 | col3 as headers and val | val | val as rows */}
                    <div className="border border-slate-200 rounded-xl overflow-auto flex-1 shadow-2xs">
                      <table className="w-full text-xs text-left border-collapse min-w-full">
                        <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                          <tr>
                            {columns.map((col: any, cIdx: number) => (
                              <th
                                key={cIdx}
                                className="py-2.5 px-4 font-mono font-bold text-slate-800 whitespace-nowrap bg-slate-50 border-r border-slate-200 last:border-r-0"
                              >
                                {col.column_name}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {Array.from({ length: maxRows }).map((_, rIdx) => (
                            <tr key={rIdx} className="hover:bg-slate-50/70 transition-colors">
                              {columns.map((col: any, cIdx: number) => {
                                const vals = col.sample_values || col.categories || [];
                                const cellVal = vals[rIdx];
                                return (
                                  <td
                                    key={cIdx}
                                    className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap border-r border-slate-100 last:border-r-0"
                                  >
                                    {cellVal !== undefined && cellVal !== null ? String(cellVal) : "-"}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setSelectedTable(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              >
                &larr; Back to Tables
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedTable(null);
                  setSchemaModalDb(null);
                }}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
