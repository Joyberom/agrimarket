import { catalogImageFallback } from "../services/api.js";

export const money = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export function handleCatalogImageError(event, name) {
  const image = event.currentTarget;
  const fallback = catalogImageFallback(name);
  if (fallback && image.dataset.fallbackApplied !== "true") {
    image.dataset.fallbackApplied = "true";
    image.src = fallback;
    return;
  }
  image.hidden = true;
}
