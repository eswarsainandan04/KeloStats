import { API_BASE_URL } from "@/utils/config";
import { REFRESH_TOKEN_KEY, TOKEN_KEY, USER_KEY } from "@/services/apiClient";

export interface AuthResponse {
  access_token?: string;
  refresh_token?: string;
  user?: {
    user_id?: string;
    id?: string;
    full_name?: string;
    email?: string;
  };
  detail?: string;
  message?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignupPayload {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
}

export function saveAuthSession(data: AuthResponse): void {
  if (typeof window === "undefined") return;
  if (data.access_token) localStorage.setItem(TOKEN_KEY, data.access_token);
  if (data.refresh_token) localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
  if (data.user) localStorage.setItem(USER_KEY, JSON.stringify(data.user));
}

async function postAuth(endpoint: string, payload: object, fallbackError: string): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data: AuthResponse = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.message || fallbackError);
  }
  return data;
}

export function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  return postAuth("/api/auth/login", payload, "Invalid email or password.");
}

export function signupUser(payload: SignupPayload): Promise<AuthResponse> {
  return postAuth("/api/auth/signup", payload, "Failed to create account.");
}
