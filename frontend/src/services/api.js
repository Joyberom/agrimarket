const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const API_ORIGIN = new URL(API_URL, window.location.origin).origin;

export function resolveAssetUrl(path) {
  if (!path) return "";
  if (/^(https?:)?\/\//i.test(path)) return path;
  if (path.startsWith("/uploads/")) return `${API_ORIGIN}${path}`;
  return path.startsWith("/") ? path : `/${path}`;
}

const catalogImageFallbacks = {
  "papa sabanera": "Papa_Sabanera.jpeg",
  "fresas": "product-img-2.jpg",
  "lechuga": "product-img-3.jpg",
  "tomate": "product-img-5.jpg",
  "repollo": "product-img-6.jpg",
  "zanahoria": "product-img-7.jpg",
  "mora": "product-img-8.jpg",
  "cebolla": "product-img-9.jpg"
};

export function catalogImageFallback(name) {
  const normalizedName = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const match = Object.entries(catalogImageFallbacks).find(([productName]) => normalizedName.includes(productName));
  return match ? `/assets/images/products/${match[1]}` : "";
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
