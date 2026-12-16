// Database product lookup; never use bundled names, prices or stock for order decisions.
export type CatalogEntry = { name: string; price: number };

/**
 * Authoritative database-backed product lookup for checkout and order pricing.
 * Reads directly from `public.catalog_items` so supplier-added products, combos,
 * cosmetics, and edited DB prices are always the single source of truth.
 */
export async function resolveOrderCatalog(productIds: string[]): Promise<Record<string, CatalogEntry>> {
  const unique = [...new Set(productIds.filter(Boolean))];
  if (unique.length === 0) return {};
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("catalog_items")
    .select("id, name, price, is_active, is_deleted, expiry_date")
    .in("id", unique);
  if (error) {
    console.error("Failed to read catalog_items for checkout", error);
    throw new Error("Could not verify product prices. Please try again.");
  }
  const todayIst = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  const map: Record<string, CatalogEntry> = {};
  for (const row of (data ?? []) as {
    id: string; name: string; price: number; is_active?: boolean; is_deleted?: boolean; expiry_date?: string | null;
  }[]) {
    if (row.is_deleted || row.is_active === false) continue;
    if (row.expiry_date && row.expiry_date < todayIst) continue;
    const price = Number(row.price);
    if (!Number.isFinite(price) || price <= 0) continue;
    map[row.id] = { name: row.name, price };
  }
  return map;
}

export async function resolveProductCategories(): Promise<Record<string, string>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("catalog_items").select("id,category");
  if (error) throw new Error("Could not read product categories");
  return Object.fromEntries((data ?? []).map(r => [r.id, r.category]));
}

/** Historical reports use current database names/categories; order item prices remain their saved snapshots. */
export async function resolveCatalogReferences() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("catalog_items").select("id,name,category,price");
  if (error) throw new Error("Could not load product references");
  const CATALOG: Record<string, CatalogEntry> = {};
  const PRODUCT_CATEGORY: Record<string, string> = {};
  for (const row of data ?? []) {
    CATALOG[row.id] = { name: row.name, price: Number(row.price) };
    PRODUCT_CATEGORY[row.id] = row.category;
  }
  return { CATALOG, PRODUCT_CATEGORY };
}
