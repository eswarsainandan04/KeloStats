import { fetchWithAuth } from "@/services/apiClient";
import { API_BASE_URL } from "@/utils/config";

export async function listWorkspaces(userId: string): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/list?user_id=${encodeURIComponent(userId)}`);
}

export async function createWorkspace(payload: Record<string, unknown>): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function deleteWorkspace(payload: { user_id: string; project_id: string }): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/delete`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function loadWorkspaceSlides(userId: string, projectId: string): Promise<Response> {
  return fetchWithAuth(
    `${API_BASE_URL}/api/workspace/slides/load?user_id=${encodeURIComponent(userId)}&project_id=${encodeURIComponent(projectId)}`
  );
}

export async function createWorkspaceSlide(payload: Record<string, unknown>): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/slides/new_slide`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function deleteWorkspaceSlide(payload: Record<string, unknown>): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/slides/delete_slide`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function saveSlideEditorTools(payload: Record<string, unknown>): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/editor/tools`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getWorkspaceDownloadUrl(userId: string, projectId: string): string {
  return `${API_BASE_URL}/api/workspace/editor/download?user_id=${encodeURIComponent(userId)}&project_id=${encodeURIComponent(projectId)}`;
}

export function getLiveSlideStreamUrl(userId: string, projectId: string): string {
  return `${API_BASE_URL}/api/workspace/slides/live_stream?user_id=${encodeURIComponent(userId)}&project_id=${encodeURIComponent(projectId)}`;
}
