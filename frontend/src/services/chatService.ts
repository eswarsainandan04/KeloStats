import { fetchWithAuth } from "@/services/apiClient";
import { API_BASE_URL } from "@/utils/config";

export async function getChatHistory(projectId: string): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/chat/${encodeURIComponent(projectId)}`);
}

export async function deleteChatHistory(projectId: string): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/chat/${encodeURIComponent(projectId)}`, {
    method: "DELETE",
  });
}

export async function updateWorkspaceSource(payload: Record<string, unknown>): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/update_source`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function updateRequestMode(payload: Record<string, unknown>): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workspace/update_request_mode`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function streamWorkflowQuery(payload: Record<string, unknown>, signal?: AbortSignal): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/workflow/query/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
}
