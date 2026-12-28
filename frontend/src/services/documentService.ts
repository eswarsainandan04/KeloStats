import { fetchWithAuth } from "@/services/apiClient";
import { API_BASE_URL } from "@/utils/config";

export async function listCollections(userId: string): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/documents/collections?user_id=${encodeURIComponent(userId)}`);
}

export async function uploadDocumentCollection(formData: FormData): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/documents/upload`, {
    method: "POST",
    body: formData,
  });
}

export async function modifyDocumentCollection(formData: FormData): Promise<Response> {
  return fetchWithAuth(`${API_BASE_URL}/api/documents/modify`, {
    method: "POST",
    body: formData,
  });
}

export async function deleteCollection(collectionId: string, userId: string): Promise<Response> {
  return fetchWithAuth(
    `${API_BASE_URL}/api/documents/collections/${encodeURIComponent(collectionId)}?user_id=${encodeURIComponent(userId)}`,
    { method: "DELETE" }
  );
}

export async function deleteDocumentFromCollection(docId: string, collectionId: string): Promise<Response> {
  return fetchWithAuth(
    `${API_BASE_URL}/api/documents/document/${encodeURIComponent(docId)}?collection_id=${encodeURIComponent(collectionId)}`,
    { method: "DELETE" }
  );
}
