"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { API_BASE_URL } from "@/utils/config";
import { clearStoredAuth, fetchWithAuth, getStoredUserId, getStoredUser } from "@/services/apiClient";
import { formatDate as formatShortDate, getEngineInfo, getInitials } from "@/utils/formatters";
import type { CollectionItem, DatabaseItem, TemplateItem, WorkspaceItem } from "@/utils/types";
export { getEngineInfo, getInitials };
export type { CollectionItem, DatabaseItem, TemplateItem, WorkspaceItem };

export function useWorkspaces() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<{ full_name: string; email: string } | null>(null);

  // Workspaces state
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);
  const [workspaceSearch, setWorkspaceSearch] = useState("");

  // Create Project Modal States
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectStep, setProjectStep] = useState<1 | 2>(1);

  // Step 1: Project Name
  const [projectName, setProjectName] = useState("");

  // Step 2: Databases & Collections
  const [availableDbs, setAvailableDbs] = useState<DatabaseItem[]>([]);
  const [loadingDbs, setLoadingDbs] = useState(false);
  const [selectedDbId, setSelectedDbId] = useState<string | null>(null);

  const [availableCollections, setAvailableCollections] = useState<CollectionItem[]>([]);
  const [loadingCollections, setLoadingCollections] = useState(false);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);

  // Step 3: Templates
  const [availableTemplates, setAvailableTemplates] = useState<TemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  // Submitting state & error
  const [submitting, setSubmitting] = useState(false);
  const [creationError, setCreationError] = useState<string | null>(null);

  // Delete Project Modal States
  const [projectToDelete, setProjectToDelete] = useState<WorkspaceItem | null>(null);
  const [isDeletingProject, setIsDeletingProject] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const getUserId = () => {
    return getStoredUserId() || "";
  };

  // Fetch user workspaces from backend API (which loads from Supabase S3 bucket workspace/user_id/)
  const fetchWorkspaces = async () => {
    const userId = getUserId();
    if (!userId) return;
    setLoadingWorkspaces(true);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/workspace/list?user_id=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setWorkspaces(data.workspaces || []);
      }
    } catch (err) {
      console.error("Error fetching workspaces:", err);
    } finally {
      setLoadingWorkspaces(false);
    }
  };

  // Delete workspace project from Supabase S3 and database table 'workspace'
  const handleConfirmDeleteProject = async () => {
    if (!projectToDelete) return;
    setIsDeletingProject(true);
    setDeleteError(null);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/workspace/delete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          project_id: projectToDelete.project_id,
          user_id: projectToDelete.user_id || getUserId(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to delete workspace project.");
      }

      setProjectToDelete(null);
      await fetchWorkspaces();
    } catch (err: any) {
      console.error("Error deleting workspace project:", err);
      setDeleteError(err.message || "Failed to delete project");
    } finally {
      setIsDeletingProject(false);
    }
  };

  // Navigate to existing workspace in editor
  const handleEditWorkspace = (ws: WorkspaceItem) => {
    const userId = getUserId();
    const projName = encodeURIComponent(ws.project_name || "Presentation Project");
    const dbDispName = encodeURIComponent(ws.database_display_name || ws.database_name || "");
    const colDispName = encodeURIComponent(ws.collection_display_name || "");
    const source =
      ws.source === "documents"
        ? "documents"
        : ws.source === "database"
        ? "database"
        : ws.collection_id && !ws.database_id
        ? "documents"
        : "database";
    router.push(`/workspace?user_id=${userId}&userid_id=${userId}&project_id=${ws.project_id}&project_name=${projName}&database_id=${ws.database_id || ""}&display_name=${dbDispName}&collection_id=${ws.collection_id || ""}&collection_display_name=${colDispName}&source=${source}&template_id=${ws.template_id || ""}`
    );
  };

  const formatDate = (dateStr?: string) => formatShortDate(dateStr, { fallback: "Recently" });

  useEffect(() => {
    const storedUser = getStoredUser();
    if (storedUser) {
      setUser({
        full_name: storedUser.full_name || "User",
        email: storedUser.email || "",
      });
      fetchWorkspaces();
    } else {
      router.push("/");
    }
  }, []);

  const handleLogout = async () => {
    clearStoredAuth();
    router.push("/");
  };

  // Open Create Project Modal & Load Data
  const handleOpenCreateProject = async () => {
    setProjectStep(1);
    setProjectName("");
    setSelectedDbId(null);
    setSelectedCollectionId(null);
    setSelectedTemplateId(null);
    setCreationError(null);
    setProjectModalOpen(true);

    const userId = getUserId();

    // 1. Fetch user's databases
    setLoadingDbs(true);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/databases/database_info?user_id=${userId}`);
      if (res.ok) {
        const data = await res.json();
        const dbs = data.databases || [];
        setAvailableDbs(dbs);
      }
    } catch (err) {
      console.error("Error fetching databases:", err);
    } finally {
      setLoadingDbs(false);
    }

    // 2. Fetch user's document collections
    setLoadingCollections(true);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/documents/collections?user_id=${userId}`);
      if (res.ok) {
        const data = await res.json();
        const cols = data.collections || [];
        setAvailableCollections(cols);
      }
    } catch (err) {
      console.error("Error fetching collections:", err);
    } finally {
      setLoadingCollections(false);
    }

    // 3. Fetch PPT templates from backend
    setLoadingTemplates(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/get/templates`);
      if (res.ok) {
        const data = await res.json();
        const tmpls = data.templates || [];
        setAvailableTemplates(tmpls);
        if (tmpls.length > 0) {
          setSelectedTemplateId(tmpls[0].template_id);
        }
      }
    } catch (err) {
      console.error("Error fetching templates:", err);
    } finally {
      setLoadingTemplates(false);
    }
  };

  // Handle "Let's Go" -> Call /api/workspace/create then navigate to workspace
  const handleLetsGo = async () => {
    if (!projectName.trim() || !selectedTemplateId) return;

    setSubmitting(true);
    setCreationError(null);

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
          template_id: selectedTemplateId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || "Failed to create project workspace.");
      }

      // Close modal and navigate to workspace page
      setProjectModalOpen(false);
      fetchWorkspaces();
      const projectId = data.project_id || "";
      const projName = encodeURIComponent(data.project_name || projectName.trim());

      router.push(`/workspace?user_id=${userId}&userid_id=${userId}&template_id=${selectedTemplateId}&project_id=${projectId}&project_name=${projName}`
      );
    } catch (err: any) {
      setCreationError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredWorkspaces = workspaces.filter((w) => {
    if (!workspaceSearch.trim()) return true;
    const query = workspaceSearch.toLowerCase();
    return (
      (w.project_name && w.project_name.toLowerCase().includes(query)) ||
      (w.database_name && w.database_name.toLowerCase().includes(query)) ||
      (w.template_name && w.template_name.toLowerCase().includes(query)) ||
      (w.project_id && w.project_id.toLowerCase().includes(query))
    );
  });

  // Open Create Project modal if navigated here via NavBar (+ Create -> /home?create=1)
  useEffect(() => {
    if (searchParams.get("create") === "1") {
      handleOpenCreateProject();
      router.replace("/home", { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  return {
    user,
    workspaces,
    loadingWorkspaces,
    workspaceSearch,
    setWorkspaceSearch,
    filteredWorkspaces,
    projectModalOpen,
    setProjectModalOpen,
    projectStep,
    setProjectStep,
    projectName,
    setProjectName,
    availableDbs,
    loadingDbs,
    selectedDbId,
    setSelectedDbId,
    availableCollections,
    loadingCollections,
    selectedCollectionId,
    setSelectedCollectionId,
    availableTemplates,
    loadingTemplates,
    selectedTemplateId,
    setSelectedTemplateId,
    submitting,
    creationError,
    setCreationError,
    projectToDelete,
    setProjectToDelete,
    isDeletingProject,
    deleteError,
    setDeleteError,
    fetchWorkspaces,
    handleConfirmDeleteProject,
    handleEditWorkspace,
    handleLogout,
    handleOpenCreateProject,
    handleLetsGo,
  };
}

export type UseWorkspacesReturn = ReturnType<typeof useWorkspaces>;
