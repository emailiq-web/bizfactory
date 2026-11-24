const BASE_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3001/api";
import { encryptLocal, decryptLocal } from "../crypto-local";

const CSRF_COOKIE_NAME = "bf_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";
const AUTH_STORAGE_KEY = "bf_auth";

async function getToken(): Promise<string | null> {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const decrypted = await decryptLocal(raw);
    if (!decrypted) return null;
    const user = JSON.parse(decrypted);
    return user?.access_token || null;
  } catch {
    return null;
  }
}

async function setToken(user: { access_token: string }): Promise<void> {
  const encrypted = await encryptLocal(JSON.stringify(user));
  localStorage.setItem(AUTH_STORAGE_KEY, encrypted);
}

async function removeToken(): Promise<void> {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

function getCsrfToken(): string {
  let token = localStorage.getItem(CSRF_COOKIE_NAME);
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem(CSRF_COOKIE_NAME, token);
    document.cookie = `${CSRF_COOKIE_NAME}=${token}; path=/; SameSite=Strict; ${location.protocol === "https:" ? "Secure;" : ""}`;
  }
  return token;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    headers[CSRF_HEADER_NAME] = getCsrfToken();
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null as T;
  if (res.status === 401) {
    await removeToken();
    localStorage.removeItem(CSRF_COOKIE_NAME);
    document.cookie = `${CSRF_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    (globalThis as any).__currentUser = null;
    window.dispatchEvent(new CustomEvent("auth-cleared"));
    throw new Error("Session expirée");
  }

  const data = await res.json();
  if (!res.ok) {
    const msg = data?.error?.message || `Erreur ${res.status}`;
    throw msg;
  }

  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};

export { setToken, removeToken, getCsrfToken };
