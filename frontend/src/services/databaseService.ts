import { fetchWithAuth } from "@/services/apiClient";
import { API_BASE_URL } from "@/utils/config";

export async function listDatabases(userId: string): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/databases/database_info?user_id=${encodeURIComponent(userId)}`);
}

export async function fetchDatabaseSchema(databaseId: string): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/databases/schema?database_id=${encodeURIComponent(databaseId)}`);
}

export async function connectDatabase(payload: Record<string, unknown>): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/databases/connect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function deleteDatabase(payload: Record<string, unknown>): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/databases/delete`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
