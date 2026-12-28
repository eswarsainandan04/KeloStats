import { API_BASE_URL } from "@/utils/config";
import {
  clearStoredAuth,
  decodeJwtPayload,
  hasActiveSession,
  isJwtExpired,
  REFRESH_TOKEN_KEY,
  TOKEN_KEY,
  USER_KEY,
} from "@/utils/jwt";

export {
  clearStoredAuth,
  decodeJwtPayload,
  hasActiveSession,
  isJwtExpired,
  REFRESH_TOKEN_KEY,
  TOKEN_KEY,
  USER_KEY,
};

// Singleton promise to ensure concurrent 401 requests trigger only a single refresh call
let refreshPromise: Promise<{ token: string | null; authInvalid: boolean }> | null = null;

async function refreshAccessToken(): Promise<{ token: string | null; authInvalid: boolean }> {
  if (typeof window === "undefined") return { token: null, authInvalid: false };

  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    return { token: null, authInvalid: true };
  }

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      // Only wipe tokens when backend explicitly rejects the refresh token (401/403).
      // Never log the user out due to temporary network errors or 5xx restarts!
      if (res.status === 401 || res.status === 403) {
        clearStoredAuth();
        return { token: null, authInvalid: true };
      }

      if (!res.ok) {
        console.warn(`[fetchWithAuth] Refresh endpoint returned ${res.status}; keeping session.`);
        return { token: null, authInvalid: false };
      }

      const data = await res.json();
      if (data?.access_token) {
        localStorage.setItem(TOKEN_KEY, data.access_token);
        if (data?.refresh_token) {
          localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
        }
        return { token: data.access_token as string, authInvalid: false };
      }
      return { token: null, authInvalid: false };
    } catch (err) {
      // Transient network / server restart error — keep refresh token intact!
      console.warn("[fetchWithAuth] Token refresh network error (keeping refresh token):", err);
      return { token: null, authInvalid: false };
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Fetch wrapper that automatically appends the native Kelostats JWT Bearer token
 * to the Authorization header for protected backend API calls.
 * Automatically intercepts 401 errors, uses the refresh token to get a new
 * access token, and seamlessly retries the original request.
 */
export async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  let token: string | null = null;
  let savedUserId: string | undefined;

  if (typeof window !== "undefined") {
    try {
      token = localStorage.getItem("kelostats_token");
      savedUserId = getStoredUserId() || undefined;
    } catch (err) {
      console.warn("[fetchWithAuth] Unable to read localStorage credentials:", err);
    }
  }

  const resolvedUrl = url.startsWith("http://") || url.startsWith("https://")
    ? url
    : `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;

  const existingHeaders = (options.headers as Record<string, string>) || {};

  const headers: Record<string, string> = {
    ...existingHeaders,
  };

  // Set default JSON Content-Type if not sending FormData
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (savedUserId && !headers["x-user-id"]) {
    headers["x-user-id"] = savedUserId;
  }

  let response = await fetch(resolvedUrl, {
    ...options,
    headers,
  });

  // Intercept 401 Unauthorized and auto-refresh using the stored refresh token
  if (response.status === 401 && typeof window !== "undefined") {
    const isAuthRoute = resolvedUrl.includes("/api/auth/");
    if (!isAuthRoute) {
      const { token: newToken, authInvalid } = await refreshAccessToken();
      if (newToken) {
        // Retry original request with newly issued access token
        headers["Authorization"] = `Bearer ${newToken}`;
        response = await fetch(resolvedUrl, {
          ...options,
          headers,
        });
      } else if (authInvalid) {
        // Only redirect to / when refresh token is genuinely missing, expired, or rejected
        if (window.location.pathname !== "/") {
          console.warn("[fetchWithAuth] Session expired/invalid. Redirecting to /.");
          window.location.href = "/";
        }
      }
    }
  }

  return response;
}

export interface StoredUser {
  user_id: string;
  full_name?: string;
  email?: string;
}

/**
 * Single source of truth for reading the stored user session from localStorage.
 * Falls back to decoding `kelostats_refresh_token` (then `kelostats_token`) so
 * the user stays logged in directly from their refresh token until they log out.
 */
export function getStoredUser(): StoredUser | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = localStorage.getItem(USER_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const userId = parsed?.user_id || parsed?.id;
      if (userId) {
        return {
          user_id: String(userId),
          full_name: parsed.full_name,
          email: parsed.email,
        };
      }
    }

    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (refreshToken && !isJwtExpired(refreshToken)) {
      const payload = decodeJwtPayload(refreshToken);
      const uid = payload?.user_id || payload?.sub;
      if (uid) {
        return {
          user_id: String(uid),
          full_name: typeof payload.full_name === "string" ? payload.full_name : typeof payload.name === "string" ? payload.name : undefined,
          email: typeof payload.email === "string" ? payload.email : undefined,
        };
      }
    }

    const accessToken = localStorage.getItem(TOKEN_KEY);
    if (accessToken && !isJwtExpired(accessToken)) {
      const payload = decodeJwtPayload(accessToken);
      const uid = payload?.user_id || payload?.sub;
      if (uid) {
        return {
          user_id: String(uid),
          full_name: typeof payload.full_name === "string" ? payload.full_name : typeof payload.name === "string" ? payload.name : undefined,
          email: typeof payload.email === "string" ? payload.email : undefined,
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Returns the authenticated user_id from the stored session.
 */
export function getStoredUserId(): string | null {
  return getStoredUser()?.user_id || null;
}
