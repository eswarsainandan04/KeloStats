export const TOKEN_KEY = "kelostats_token";
export const REFRESH_TOKEN_KEY = "kelostats_refresh_token";
export const USER_KEY = "kelostats_user";

export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch (err) {
    console.warn("[auth] Failed to clear localStorage auth:", err);
  }
}

/**
 * Decodes a JWT payload client-side (base64url) without verifying the signature.
 * Used only to read non-sensitive claims like `user_id` / `sub` / `exp`.
 */
export function decodeJwtPayload(token: string | null | undefined): Record<string, unknown> | null {
  if (!token || typeof window === "undefined") return null;
  try {
    const clean = token.trim().replace(/^Bearer\s+/i, "");
    const parts = clean.split(".");
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const jsonStr = atob(padded);
    const parsed = JSON.parse(jsonStr);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string | null | undefined): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload) return true;
  if (typeof payload.exp !== "number") return false;
  return payload.exp * 1000 <= Date.now();
}

export function hasActiveSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (refreshToken && !isJwtExpired(refreshToken)) {
      const payload = decodeJwtPayload(refreshToken);
      if (payload?.user_id || payload?.sub) return true;
    }
    const accessToken = localStorage.getItem(TOKEN_KEY);
    if (accessToken && !isJwtExpired(accessToken)) {
      const payload = decodeJwtPayload(accessToken);
      if (payload?.user_id || payload?.sub) return true;
    }
    return false;
  } catch {
    return false;
  }
}
