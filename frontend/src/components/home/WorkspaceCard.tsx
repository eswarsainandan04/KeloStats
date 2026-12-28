"use client";

import React from "react";
import { FaDownload, FaPenToSquare, FaTrashCan } from "react-icons/fa6";
import { API_BASE_URL } from "@/utils/config";
import { getEngineInfo } from "@/utils/formatters";
import { formatDate } from "@/utils/formatters";
import type { WorkspaceItem } from "@/utils/types";

interface WorkspaceCardProps {
  ws: WorkspaceItem;
  onEdit: (ws: WorkspaceItem) => void;
  onDelete: (ws: WorkspaceItem) => void;
}

export default function WorkspaceCard({ ws, onEdit, onDelete }: WorkspaceCardProps) {
  const handleEditWorkspace = onEdit;
  const setProjectToDelete = onDelete;
  const setDeleteError = (_v: string | null) => {};
  return (
                    <div
                                            className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-orange-200 transition-all duration-200 p-6 flex flex-col justify-between group relative overflow-hidden"
                    >
                      {/* Top Accent Strip on hover */}
                      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FF5148] to-orange-400 opacity-0 group-hover:opacity-100 transition-opacity" />

                      <div>
                        {/* Header Row: Icon & Slide Count */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="w-11 h-11 rounded-xl bg-orange-100 text-[#FF5148] flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                            </svg>
                          </div>

                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-orange-50 text-[#FF5148] border border-orange-200/70 shrink-0">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
                            </svg>
                            <span>{ws.slide_count} {ws.slide_count === 1 ? "Slide" : "Slides"}</span>
                          </span>
                        </div>

                        {/* Project Title */}
                        <h3
                          onClick={() => handleEditWorkspace(ws)}
                          title={ws.project_name}
                          className="mt-4 text-lg font-bold text-slate-900 group-hover:text-[#FF5148] transition-colors truncate cursor-pointer"
                        >
                          {ws.project_name}
                        </h3>

                        <p className="text-xs text-slate-400 mt-1">
                          Last updated {formatDate(ws.updated_at || ws.created_at)}
                        </p>

                        {/* Unified Source & Template Metadata */}
                        <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-2.5">
                          {/* Active Source Row */}
                          {(() => {
                            const activeSource = (ws.source || (ws.collection_display_name && !ws.database_name ? "documents" : "database")).toLowerCase();
                            const isResearch = activeSource === "research";
                            const isDocs = activeSource === "documents";

                            return (
                              <div className="flex items-center gap-2.5 text-xs text-slate-600">
                                {isResearch ? (
                                  <>
                                    <span
                                      className="w-6 h-6 rounded-md bg-sky-50 flex items-center justify-center shrink-0"
                                      title="Web Research"
                                    >
                                      <svg className="w-3.5 h-3.5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <circle cx="12" cy="12" r="9" strokeWidth={2} />
                                        <ellipse cx="12" cy="12" rx="4" ry="9" strokeWidth={1.8} />
                                        <path strokeLinecap="round" strokeWidth={1.8} d="M3.5 12h17" />
                                      </svg>
                                    </span>
                                    <span className="font-semibold text-slate-700 truncate flex-1">Web Research</span>
                                  </>
                                ) : isDocs ? (
                                  <>
                                    <span
                                      className="w-6 h-6 rounded-md bg-amber-50 flex items-center justify-center shrink-0"
                                      title="Documents"
                                    >
                                      <svg className="w-3.5 h-3.5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                      </svg>
                                    </span>
                                    <span
                                      className="font-semibold text-slate-700 truncate flex-1"
                                      title={ws.collection_display_name || "Documents"}
                                    >
                                      {ws.collection_display_name || "Documents"}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span
                                      className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center shrink-0"
                                      title="Database"
                                    >
                                      <img src="/database.png" alt="Database" className="w-3.5 h-3.5 object-contain" />
                                    </span>
                                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                      <span
                                        className="font-semibold text-slate-700 truncate"
                                        title={ws.database_display_name || ws.database_name || "Unconnected DB"}
                                      >
                                        {ws.database_display_name || ws.database_name || "Unconnected DB"}
                                      </span>
                                      {ws.database_type && (
                                        <span className="text-slate-400 text-[11px] shrink-0">
                                          ({ws.database_type})
                                        </span>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })()}

                          {/* Template Row */}
                          <div className="flex items-center gap-2.5 text-xs text-slate-600">
                            <span
                              className="w-6 h-6 rounded-md bg-orange-50 flex items-center justify-center shrink-0"
                              title="Template"
                            >
                              <svg className="w-3.5 h-3.5 text-[#FF5148]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth={2} />
                                <path strokeLinecap="round" strokeWidth={2} d="M3 10h18M9 10v10" />
                              </svg>
                            </span>
                            <span
                              className="font-medium text-slate-700 truncate flex-1"
                              title={ws.template_name || "Standard Deck"}
                            >
                              {ws.template_name || "Standard Deck"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons: Edit Workspace Primary */}
                      <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2">
                        <button
                          onClick={() => handleEditWorkspace(ws)}
                          className="flex-1 h-9 px-4 rounded-lg text-xs font-semibold text-white bg-[#FF5148] hover:bg-[#e64037] shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <FaPenToSquare className="w-3.5 h-3.5" />
                          <span>Edit Workspace</span>
                        </button>

                        <button
                          onClick={() => {
                            window.open(
                              `${API_BASE_URL}/api/workspace/editor/download?user_id=${ws.user_id}&project_id=${ws.project_id}`,
                              "_blank"
                            );
                          }}
                          title="Download PPTX"
                          className="h-9 w-9 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                        >
                          <FaDownload className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete Workspace Button */}
                        <button
                          onClick={() => {
                            setDeleteError(null);
                            setProjectToDelete(ws);
                          }}
                          title="Delete Project"
                          className="h-9 w-9 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                        >
                          <FaTrashCan className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
  );
}
