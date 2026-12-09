export const AI_RECOMMENDATION_LIMIT = 8;
export const AI_RECOMMENDATION_CACHE_MS = 7 * 86_400_000;

export type RecommendationCatalogItem = {
  id: string;
  stock: number;
  expiryDate?: string | null;
};

export function availableRecommendationProduct(p: RecommendationCatalogItem, now = Date.now()): boolean {
  if (p.stock <= 0) return false;
  if (!p.expiryDate) return true;
  // Date-only expiry is valid through the end of that day in India.
  const end = Date.parse(`${p.expiryDate.slice(0, 10)}T23:59:59.999+05:30`);
  return Number.isFinite(end) && end >= now;
}

export function validRecommendationIds(ids: string[], catalog: RecommendationCatalogItem[], viewedId: string, now = Date.now()): string[] {
  const valid = new Set(catalog.filter(p => p.id !== viewedId && availableRecommendationProduct(p, now)).map(p => p.id));
  return [...new Set(ids)].filter(id => valid.has(id)).slice(0, AI_RECOMMENDATION_LIMIT);
}
