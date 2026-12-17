import type { AuthUser, UserProfile, UserRole } from "../types";

export type { AuthUser, UserProfile, UserRole };

const DEFAULT_API = `http://${window.location.hostname}:8000/api/v1`;
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || DEFAULT_API;

const ACCESS_KEY = "uniline_access_token";
const REFRESH_KEY = "uniline_refresh_token";

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function tryRefresh(): Promise<boolean> {
  const refresh = getRefreshToken();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) {
      clearTokens();
      return false;
    }
    const data = await res.json();
    setTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

async function extractErrorMessage(res: Response): Promise<string> {
  let message = `Request failed (${res.status})`;
  try {
    const err = await res.json();
    if (typeof err.detail === "string") {
      message = err.detail;
    } else if (err.detail?.message) {
      const list = (err.detail.conflicts || []).map((c: { message?: string }) => c.message || "").filter(Boolean).join(" ");
      message = list ? `${err.detail.message}: ${list}` : err.detail.message;
    }
  } catch {
    // ignore JSON parse failure for non-JSON error responses
  }
  return message;
}

function buildHeaders(options: RequestInit, includeJsonContentType: boolean): Record<string, string> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (includeJsonContentType && !(options.body instanceof FormData)) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit = {},
  retry = true
): Promise<T> {
  const headers = buildHeaders(options, true);
  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });

  if (res.status === 401 && retry && getRefreshToken()) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return apiRequest<T>(path, options, false);
    }
  }

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }

  if (res.status === 204) return {} as T;
  return res.json() as Promise<T>;
}

export async function apiBlobRequest(path: string, retry = true): Promise<Blob> {
  const headers = buildHeaders({}, false);
  const res = await fetch(`${API_BASE_URL}${path}`, { headers });

  if (res.status === 401 && retry && getRefreshToken()) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return apiBlobRequest(path, false);
    }
  }

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }

  return res.blob();
}

export function getErrorMessage(err: unknown, fallback = "Произошла ошибка"): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err) return err;
  return fallback;
}
