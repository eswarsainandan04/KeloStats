import { API_BASE_URL } from "@/utils/config";

export async function listTemplates(): Promise<Response> {
  return fetch(`${API_BASE_URL}/api/get/templates`);
}

export async function getTemplateSlides(templateId: string): Promise<Response> {
  return fetch(`${API_BASE_URL}/api/templates/${encodeURIComponent(templateId)}/slides`);
}

export function getTemplatePreviewUrl(templateId: string): string {
  return `${API_BASE_URL}/api/templates/${encodeURIComponent(templateId)}/preview`;
}
