const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const API_ORIGIN = new URL(API_URL, window.location.origin).origin;

export function resolveAssetUrl(path) {
  if (!path) return "";
  if (/^(https?:)?\/\//i.test(path)) return path;
  if (path.startsWith("/uploads/")) return `${API_ORIGIN}${path}`;
  return path.startsWith("/") ? path : `/${path}`;
}

export function tokenHeader() {
  const token = localStorage.getItem("agrimarket_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function api(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = { ...tokenHeader(), ...(options.headers || {}) };
  if (!isFormData) headers["Content-Type"] = "application/json";
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "No fue posible completar la operación.");
  return data;
}
