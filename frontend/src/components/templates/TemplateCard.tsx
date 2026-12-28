"use client";

import React from "react";
import { FaHeart, FaPlus, FaRegHeart } from "react-icons/fa6";
import { API_BASE_URL } from "@/utils/config";

import type { TemplateItem } from "@/utils/types";
export type { TemplateItem };

interface TemplateCardProps {
  template: TemplateItem;
  isFav: boolean;
  onSelect: (template: TemplateItem) => void;
  onToggleFavorite: (templateId: string, e?: React.MouseEvent) => void;
  onCreateProject: (template: TemplateItem, e?: React.MouseEvent) => void;
}

export default function TemplateCard({
  template,
  isFav,
  onSelect,
  onToggleFavorite,
  onCreateProject,
}: TemplateCardProps) {
  const previewImgSrc = `${API_BASE_URL}${template.preview_url}`;
  const setSelectedTemplate = onSelect;
  const toggleFavorite = onToggleFavorite;
  const openCreateModal = onCreateProject;

  return (
            
              <div
                key={template.template_id}
                onClick={() => setSelectedTemplate(template)}
                className="group flex flex-col cursor-pointer"
              >
                {/* 16:9 Card Preview Container with Drop Shadow & Hover Action */}
                <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-white border border-slate-200/90 shadow-sm group-hover:shadow-xl group-hover:border-[#FF5148]/50 transition-all duration-300">
                  {/* S3 Preview Image */}
                  <img
                    src={previewImgSrc}
                    alt={template.template_name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    onError={(e) => {
                      // Fallback if image fails
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />

                  {/* Fallback pattern background behind image */}
                  <div className="absolute inset-0 bg-gradient-to-br from-orange-50/50 via-white to-orange-100/30 -z-10 flex items-center justify-center p-4">
                    <div className="text-center">
                      <div className="w-10 h-10 rounded-xl bg-orange-100 text-[#FF5148] flex items-center justify-center mx-auto mb-2 font-black text-sm">
                        PPT
                      </div>
                      <p className="text-xs font-bold text-slate-700 line-clamp-1">{template.template_name}</p>
                    </div>
                  </div>

                  {/* Top-Right Favorite Button */}
                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(template.template_id, e)}
                    className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-lg flex items-center justify-center transition-all z-10 cursor-pointer ${
                      isFav
                        ? "bg-white text-[#FF5148] shadow-sm border border-slate-200"
                        : "bg-white/90 backdrop-blur-xs text-slate-400 hover:text-[#FF5148] hover:bg-white shadow-xs opacity-0 group-hover:opacity-100"
                    }`}
                    title={isFav ? "Favorited" : "Favorite"}
                  >
                    {isFav ? <FaHeart className="w-3.5 h-3.5" /> : <FaRegHeart className="w-3.5 h-3.5" />}
                  </button>

                  {/* Hover Overlay with Action Button */}
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 via-black/25 to-transparent flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <button
                      type="button"
                      onClick={(e) => openCreateModal(template, e)}
                      className="h-8 px-3 rounded-lg bg-[#FF5148] hover:bg-[#e64037] text-white font-semibold text-xs shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Create presentation with this template"
                    >
                      <FaPlus className="w-3 h-3" />
                      <span>Create Project</span>
                    </button>
                  </div>
                </div>

                {/* Template Title and Metadata (Matches Image 1 captions) */}
                <div className="mt-2.5 flex flex-col">
                  <h3 className="font-bold text-sm text-slate-800 line-clamp-1 group-hover:text-[#FF5148] transition-colors">
                    {template.template_name}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-slate-400 capitalize font-medium">{template.category || "Presentation"}</span>
                    <span className="text-[10px] text-slate-300">•</span>
                    <span className="text-[11px] text-orange-600 font-semibold group-hover:underline">Preview Slides →</span>
                  </div>
                </div>
              </div>
            
  );
}
