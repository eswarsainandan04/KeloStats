"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { FaArrowRight, FaHeart, FaPlus, FaRegHeart, FaSpinner } from "react-icons/fa6";
import { API_BASE_URL } from "@/utils/config";
import { fetchWithAuth, getStoredUserId } from "@/services/apiClient";
import TemplateCard from "@/components/templates/TemplateCard";
import TemplatePreviewModal from "@/components/templates/TemplatePreviewModal";

import type { DatabaseItem, SlideItem, TemplateItem } from "@/utils/types";
export type { DatabaseItem, SlideItem, TemplateItem };

interface TemplatesPageProps {
  onNavigateTab?: (tab: "home" | "databases" | "documents") => void;
}

export default function TemplatesPage({ onNavigateTab }: TemplatesPageProps) {
  const router = useRouter();

  // Template listing state
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [templateError, setTemplateError] = useState<string | null>(null);

  // Active view: null = catalog grid; TemplateItem = slide detail preview
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateItem | null>(null);

  // Slide preview state
  const [slides, setSlides] = useState<SlideItem[]>([]);
  const [loadingSlides, setLoadingSlides] = useState(false);
  const [slideError, setSlideError] = useState<string | null>(null);

  // Search and categories
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Favorites tracking (stored in localStorage)
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});

  // "+ Create Project" Modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [targetTemplateForModal, setTargetTemplateForModal] = useState<TemplateItem | null>(null);
  const [projectName, setProjectName] = useState("");
  const [availableDbs, setAvailableDbs] = useState<DatabaseItem[]>([]);
  const [loadingDbs, setLoadingDbs] = useState(false);
  const [selectedDbId, setSelectedDbId] = useState<string | null>(null);
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Load user info from localStorage
  const getUserId = () => {
    return getStoredUserId() || "";
  };

  // Load favorites from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("kelostats_favorite_templates");
        if (saved) {
          setFavorites(JSON.parse(saved));
        }
      } catch {
        // ignore
      }
    }
  }, []);

  const toggleFavorite = (templateId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavorites((prev) => {
      const updated = { ...prev, [templateId]: !prev[templateId] };
      try {
        localStorage.setItem("kelostats_favorite_templates", JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  // Fetch templates catalog
  const fetchTemplates = async () => {
    setLoadingTemplates(true);
    setTemplateError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/get/templates`);
      if (!res.ok) {
        throw new Error(`Failed to load templates (${res.status})`);
      }
      const data = await res.json();
      setTemplates(data.templates || []);
    } catch (err: any) {
      console.error("Error loading templates:", err);
      setTemplateError(err.message || "Failed to load templates");
    } finally {
      setLoadingTemplates(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  // Fetch slides when a template is selected for preview
  useEffect(() => {
    if (!selectedTemplate) {
      setSlides([]);
      return;
    }

    const fetchSlides = async () => {
      setLoadingSlides(true);
      setSlideError(null);
      try {
        const res = await fetch(`${API_BASE_URL}/api/templates/${selectedTemplate.template_id}/slides`);
        if (!res.ok) {
          throw new Error(`Failed to fetch slides for template (${res.status})`);
        }
        const data = await res.json();
        setSlides(data.slides || []);
      } catch (err: any) {
        console.error("Error loading template slides:", err);
        setSlideError(err.message || "Could not load slide codes from S3");
      } finally {
        setLoadingSlides(false);
      }
    };

    fetchSlides();
  }, [selectedTemplate]);

  // Open Create Project Modal
  const openCreateModal = (tmpl: TemplateItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTargetTemplateForModal(tmpl);
    setProjectName(`${tmpl.template_name.split(" ").slice(0, 4).join(" ")} Project`);
    setCreateError(null);
    setCreateModalOpen(true);
  };

  // Submit Create Project
  const handleCreateProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) {
      setCreateError("Please enter a project name.");
      return;
    }
    if (!targetTemplateForModal) {
      setCreateError("No template selected.");
      return;
    }

    setIsCreatingProject(true);
    setCreateError(null);

    const userId = getUserId();
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/workspace/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          project_name: projectName.trim(),
          user_id: userId,
          database_id: null,
          collection_id: null,
          source: "database",
          template_id: targetTemplateForModal.template_id,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Failed to create project from template.");
      }

      setCreateModalOpen(false);
      const projectId = data.project_id || "";
      const projName = encodeURIComponent(data.project_name || projectName.trim());

      // Redirect directly to workspace
      router.push(
        `/workspace?user_id=${userId}&userid_id=${userId}&template_id=${targetTemplateForModal.template_id}&project_id=${projectId}&project_name=${projName}`
      );
    } catch (err: any) {
      console.error("Project creation error:", err);
      setCreateError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setIsCreatingProject(false);
    }
  };

  // Extract unique categories
  const categories = ["all", ...Array.from(new Set(templates.map((t) => t.category).filter(Boolean)))];

  // Filter templates
  const filteredTemplates = templates.filter((t) => {
    const matchesSearch =
      !searchQuery.trim() ||
      t.template_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || t.category.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  // ============================================================================
  // VIEW 2: SLIDE DETAIL PREVIEW (When user clicked a template card)
  // ============================================================================
  if (selectedTemplate) {
    return (
      <TemplatePreviewModal
        selectedTemplate={selectedTemplate}
        isFav={!!favorites[selectedTemplate.template_id]}
        slides={slides}
        loadingSlides={loadingSlides}
        slideError={slideError}
        onBack={() => setSelectedTemplate(null)}
        onToggleFavorite={toggleFavorite}
        onCreateProject={openCreateModal}
        renderCreateProjectModal={renderCreateProjectModal}
      />
    );
  }
  return (
    <div className="w-full flex-1 min-h-screen bg-[#f8fafc] px-6 sm:px-10 lg:px-12 py-8 space-y-8 animate-in fade-in duration-200">
      {/* ======================================================================= */}
      {/* HEADER SECTION */}
      {/* ======================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-2 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Presentation Templates</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-[#FF5148] border border-orange-200/80">
              {templates.length} {templates.length === 1 ? "Template" : "Templates"}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Choose from boardroom-grade PowerPoint decks. Click any template to inspect live slides or create a new presentation.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative shrink-0">
          <svg
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates..."
            className="pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FF5148]/20 focus:border-[#FF5148] transition-all w-full sm:w-72 shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 font-bold text-xs"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* ======================================================================= */}
      {/* CATEGORY FILTER TABS */}
      {/* ======================================================================= */}
      {categories.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => {
            const active = selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap capitalize transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300"
                }`}
              >
                {cat === "all" ? "All Categories" : cat}
              </button>
            );
          })}
        </div>
      )}

      {/* ======================================================================= */}
      {/* TEMPLATES GRID (Matches Image 1) */}
      {/* ======================================================================= */}
      {loadingTemplates ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="rounded-2xl border border-slate-200 bg-white p-3 space-y-3 animate-pulse">
              <div className="aspect-[16/9] w-full bg-slate-100 rounded-xl" />
              <div className="h-4 bg-slate-100 rounded w-3/4" />
              <div className="h-3 bg-slate-50 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : templateError ? (
        <div className="p-8 rounded-2xl bg-white border border-rose-200 text-center max-w-lg mx-auto shadow-sm">
          <p className="text-sm font-semibold text-rose-600">{templateError}</p>
          <button
            onClick={fetchTemplates}
            className="mt-3 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors"
          >
            Retry Loading
          </button>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white border border-dashed border-slate-200 text-center max-w-md mx-auto">
          <p className="text-sm font-bold text-slate-700">No templates found</p>
          <p className="text-xs text-slate-400 mt-1">Try adjusting your search query or category filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredTemplates.map((template) => (
            <TemplateCard
              key={template.template_id}
              template={template}
              isFav={!!favorites[template.template_id]}
              onSelect={setSelectedTemplate}
              onToggleFavorite={toggleFavorite}
              onCreateProject={openCreateModal}
            />
          ))}
        </div>
      )}

      {/* Modal: Create Project (Shared) */}
      {renderCreateProjectModal()}
    </div>
  );

  // ============================================================================
  // STREAMLINED MODAL: CREATE PROJECT FROM TEMPLATE
  // User Requirement: "here user can only enter project name & select databases that's it"
  // ============================================================================
  function renderCreateProjectModal() {
    if (!createModalOpen || !targetTemplateForModal) return null;

    return (
      <div
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        onClick={() => !isCreatingProject && setCreateModalOpen(false)}
      >
        <div
          className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-100 text-[#FF5148] flex items-center justify-center font-black text-sm">
                +
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 leading-tight">Create Presentation Project</h2>
                <p className="text-xs text-slate-500 mt-0.5">Configure your project details to launch workspace</p>
              </div>
            </div>
            <button
              onClick={() => !isCreatingProject && setCreateModalOpen(false)}
              className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleCreateProjectSubmit} className="p-6 space-y-5">
            {/* Selected Template Badge (Pre-selected, no selection needed!) */}
            <div className="p-3 rounded-xl bg-orange-50/60 border border-orange-200/80 flex items-center gap-3">
              <div className="w-12 h-8 rounded-lg overflow-hidden bg-white border border-orange-200/60 shrink-0">
                <img
                  src={`${API_BASE_URL}${targetTemplateForModal.preview_url}`}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold text-[#FF5148] uppercase tracking-wider block">Chosen Template</span>
                <p className="text-xs font-bold text-slate-800 truncate">{targetTemplateForModal.template_name}</p>
              </div>
            </div>

            {/* Field 1: Project Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Project Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Q4 Executive Growth Pitch Deck"
                required
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5148]/20 focus:border-[#FF5148] transition-all"
              />
              <p className="text-[11px] text-slate-400 mt-1.5">
                You can select or connect a database later directly inside your editing workspace.
              </p>
            </div>

            {/* Error notice */}
            {createError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-600 font-medium">
                {createError}
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                disabled={isCreatingProject}
                className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingProject || !projectName.trim()}
                className="h-9 px-4 rounded-lg bg-[#FF5148] hover:bg-[#e64037] disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                {isCreatingProject ? (
                  <>
                    <FaSpinner className="w-3 h-3 animate-spin" />
                    <span>Creating Workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Create Project</span>
                    <FaArrowRight className="w-3 h-3" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }
}
