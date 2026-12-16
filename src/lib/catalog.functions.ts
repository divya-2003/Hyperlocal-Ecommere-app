import { createServerFn } from "@tanstack/react-start";

// Shared product catalog stored in the database. Anyone can read; only callers
// with a valid supplier or admin session token can add / edit / remove items.
// This is what makes items added on the Supplier page also appear for customers
// and in the admin console — the catalog is no longer a per-browser localStorage list.

export type CatalogItemRow = {
  id: string;
  name: string;
  category: string;
  subcategory: string | null;
  brand: string | null;
  sku: string | null;
  barcode: string | null;
  gst_percent: number;
  is_active: boolean;
  market_id: string | null;
  price: number;
  mrp: number | null;
  unit: string;
  stock: number;
  reserved_stock: number;
  sold_qty: number;
  batch_number: string | null;
  low_stock_threshold: number;
  emoji: string;
  image: string | null;
  images: string[] | null;
  description: string;
  source: string;
  max_per_order: number | null;
  expiry_date: string | null;
  seller_id: string | null;
  seller_name: string | null;
  updated_at?: string;
};

const str = (v: unknown, max = 500): string => String(v ?? "").trim().slice(0, max);
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

type Who = { source: "supplier" | "admin"; categories: string[] | null; sellerId?: string; sellerName?: string };

async function authorize(supplierToken: string, adminToken: string): Promise<Who | null> {
  if (adminToken) {
    const { isActiveAdmin } = await import("./admin-session.server");
    if (await isActiveAdmin(adminToken)) return { source: "admin", categories: null };
  }
  if (supplierToken) {
    const { verifySupplierToken } = await import("./auth-tokens.server");
    const s = verifySupplierToken(supplierToken);
    if (s) {
      const { findSupplierById } = await import("./suppliers");
      const sup = findSupplierById(s.supplierId);
      return { source: "supplier", categories: sup?.categories ?? [], sellerId: sup?.id, sellerName: sup?.name };
    }
  }
  return null;
}

/** Current category of a catalog product (seed catalog + supplier-added items). */
async function categoryOf(productId: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("catalog_items")
    .select("category")
    .eq("id", productId)
    .maybeSingle();
  if (data?.category) return String(data.category);
  return null;
}

/**
 * A supplier may only touch products inside the categories they own. Admins are
 * unrestricted. Brand-new items must be created inside an owned category.
 */
async function assertCanTouch(who: Who, productId: string, nextCategory?: string) {
  if (who.source === "admin") return;
  const owned = who.categories ?? [];
  const current = await categoryOf(productId);
  if (current && !owned.includes(current)) {
    throw new Error("This product is outside your supplier categories");
  }
  if (nextCategory && !owned.includes(nextCategory)) {
    throw new Error("You can only manage products in your own categories");
  }
  if (!current && !nextCategory) {
    throw new Error("This product is outside your supplier categories");
  }
}

// When an item comes back into stock, notify each waiting customer before
// closing their request. The notification history's stock-alert id makes this
// idempotent when an editor retries the same save.
async function confirmRestockAlerts(productId: string, stock: number) {
  if (stock <= 0 || !productId) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: alerts, error } = await supabaseAdmin
      .from("stock_alerts")
      .select("id, customer_phone, product_name")
      .eq("product_id", productId)
      .in("status", ["pending", "sourcing"]);
    if (error) throw error;

    const { sendPushToCustomer } = await import("./push.server");
    for (const alert of alerts ?? []) {
      const phone = String(alert.customer_phone ?? "").trim();
      if (phone) {
        await sendPushToCustomer({
          phone,
          type: "BACK_IN_STOCK",
          productId,
          stockAlertId: String(alert.id),
          title: `${String(alert.product_name || "Your item")} is back`,
          body: "It is available again on Kartogo. Tap to view it before it sells out.",
        });
      }
      await supabaseAdmin
        .from("stock_alerts")
        .update({ status: "restocked", updated_at: new Date().toISOString() })
        .eq("id", alert.id);
    }
  } catch { /* restock confirmation is best-effort */ }
}

// ---------------- List all items (public) ----------------
export const listCatalogItemsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("catalog_items")
    .select("id, name, category, subcategory, brand, sku, barcode, gst_percent, is_active, market_id, price, mrp, unit, stock, reserved_stock, sold_qty, batch_number, low_stock_threshold, emoji, image, images, description, source, max_per_order, expiry_date, seller_id, seller_name, updated_at")
    .eq("is_deleted", false)
    .order("created_at", { ascending: true });
  if (error) {
    console.error("Failed to list catalog items", error);
    throw new Error("Could not load the catalogue. Please try again.");
  }
  // Soft-deleted ids come back too so the app can also hide bundled seed items
  // a supplier removed from their inventory.
  const { data: gone } = await supabaseAdmin
    .from("catalog_items")
    .select("id")
    .eq("is_deleted", true);
  const { data: quantities, error: stockError } = await supabaseAdmin.from("catalog_stock_projection")
    .select("id,physical_stock,reserved_stock,sold_qty");
  if (stockError) throw new Error("Could not verify product availability");
  const stocks = new Map((quantities ?? []).map(r => [r.id, r]));
  return {
    items: (data ?? []).map(r => {
      const stock = stocks.get(r.id);
      return { ...r, stock: Number(stock?.physical_stock ?? 0), reserved_stock: Number(stock?.reserved_stock ?? 0), sold_qty: Number(stock?.sold_qty ?? 0) };
    }) as CatalogItemRow[],
    deletedIds: ((gone ?? []) as { id: string }[]).map(r => r.id),
  };
});

// ---------------- Upsert (add or edit) an item ----------------
export const upsertCatalogItemFn = createServerFn({ method: "POST" })
  .inputValidator((data: {
    supplierToken?: string; adminToken?: string;
    id?: string; name?: string; category?: string; subcategory?: string | null; brand?: string | null;
    sku?: string | null; barcode?: string | null; gstPercent?: number; isActive?: boolean;
    marketId?: string | null; batchNumber?: string | null; lowStockThreshold?: number;
    price?: number; mrp?: number;
    unit?: string; stock?: number; emoji?: string; image?: string; images?: string[]; description?: string;
    maxPerOrder?: number | null; expiryDate?: string | null;
  }) => ({
    supplierToken: data?.supplierToken ? String(data.supplierToken) : "",
    adminToken: data?.adminToken ? String(data.adminToken) : "",
    id: str(data?.id, 80),
    name: str(data?.name, 200),
    category: str(data?.category, 80),
    subcategory: data?.subcategory ? str(data.subcategory, 80) : null,
    brand: data?.brand ? str(data.brand, 100) : null,
    sku: data?.sku ? str(data.sku, 60) : null,
    barcode: data?.barcode ? str(data.barcode, 60) : null,
    gstPercent: data?.gstPercent == null ? 0 : Number(data.gstPercent),
    isActive: data?.isActive === undefined ? true : Boolean(data.isActive),
    marketId: data?.marketId ? str(data.marketId, 60) : null,
    batchNumber: data?.batchNumber ? str(data.batchNumber, 60) : null,
    lowStockThreshold: data?.lowStockThreshold == null ? 5 : Math.max(0, Math.floor(num(data.lowStockThreshold))),
    price: num(data?.price),
    mrp: data?.mrp == null ? null : num(data?.mrp),
    unit: str(data?.unit, 80),
    stock: data?.stock == null ? 0 : Number(data.stock),
    emoji: str(data?.emoji, 8) || "🛒",
    image: data?.image ? String(data.image).trim().slice(0, 2_000_000) : null,
    images: Array.isArray(data?.images)
      ? data.images.filter((u) => typeof u === "string" && u.trim()).map((u) => u.trim().slice(0, 2_000_000)).slice(0, 8)
      : [],
    description: str(data?.description, 2000),
    maxPerOrder: data?.maxPerOrder == null || num(data?.maxPerOrder) <= 0 ? null : Math.floor(num(data?.maxPerOrder)),
    expiryDate: typeof data?.expiryDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.expiryDate) ? data.expiryDate : null,
  }))
  .handler(async ({ data }) => {
    const who = await authorize(data.supplierToken, data.adminToken);
    if (!who) throw new Error("Not authorized to edit the catalog");
    const { validateCatalogProduct } = await import("./catalog-validation");
    const errMsg = validateCatalogProduct({
      id: data.id,
      name: data.name,
      category: data.category || "snacks",
      price: data.price,
      mrp: data.mrp,
      gstPercent: data.gstPercent,
      unit: data.unit,
      stock: data.stock,
      maxPerOrder: data.maxPerOrder,
      expiryDate: data.expiryDate,
      allowedCategories: (await import("./data")).CATEGORIES.map(c => c.slug),
    }, new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10));
    if (errMsg) throw new Error(errMsg);
    await assertCanTouch(who, data.id, data.category || "snacks");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: tracked } = await supabaseAdmin.from("inventory_items").select("id").eq("product_id", data.id).limit(1);
    const { data: original } = await supabaseAdmin.from("catalog_items").select("stock").eq("id", data.id).maybeSingle();
    if (data.marketId) {
      const { data: market } = await supabaseAdmin.from("partner_markets").select("id").eq("id", data.marketId).maybeSingle();
      if (!market) throw new Error("Selected store does not exist");
    }
    const { error } = await supabaseAdmin.from("catalog_items").upsert({
      id: data.id,
      name: data.name,
      category: data.category || "snacks",
      subcategory: data.subcategory,
      brand: data.brand,
      sku: data.sku,
      barcode: data.barcode,
      gst_percent: data.gstPercent,
      is_active: data.isActive,
      market_id: data.marketId,
      batch_number: data.batchNumber,
      low_stock_threshold: data.lowStockThreshold,
      price: data.price,
      mrp: data.mrp,
      unit: data.unit,
      stock: tracked?.length ? Number(original?.stock ?? 0) : data.stock,
      emoji: data.emoji,
      image: data.image,
      images: data.images,
      description: data.description,
      max_per_order: data.maxPerOrder,
      expiry_date: data.expiryDate,
      // Sellers stamp themselves as the seller; admin edits keep the existing seller.
      ...(who.source === "supplier" ? { seller_id: who.sellerId ?? null, seller_name: who.sellerName ?? null } : {}),
      source: who.source,
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
    }, { onConflict: "id" });
    if (error) {
      console.error("upsert catalog", error);
      if (error.code === "23505") throw new Error("Duplicate SKU or barcode already exists on another active product");
      throw new Error("Could not save item");
    }
    await confirmRestockAlerts(data.id, data.stock);
    return { ok: true };
  });

// ---------------- Delete ----------------
export const deleteCatalogItemFn = createServerFn({ method: "POST" })
  .inputValidator((data: { supplierToken?: string; adminToken?: string; id?: string }) => ({
    supplierToken: data?.supplierToken ? String(data.supplierToken) : "",
    adminToken: data?.adminToken ? String(data.adminToken) : "",
    id: str(data?.id, 80),
  }))
  .handler(async ({ data }) => {
    const who = await authorize(data.supplierToken, data.adminToken);
    if (!who) throw new Error("Not authorized to edit the catalog");
    if (!data.id) throw new Error("Item id required");
    await assertCanTouch(who, data.id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Soft delete: the row stays in the suppliers' database, flagged as deleted
    // with the timestamp and who removed it, so history and audits survive.
    const now = new Date().toISOString();
    const { data: updated, error } = await supabaseAdmin
      .from("catalog_items")
      .update({ is_deleted: true, deleted_at: now, deleted_by: who.source })
      .eq("id", data.id)
      .select("id");
    if (error) throw new Error("Could not delete item");
    if (!updated || updated.length === 0) {
      // Bundled seed item that was never edited: record a tombstone row so the
      // deletion (and its date) is stored and the item stays hidden everywhere.
      const { error: insErr } = await supabaseAdmin.from("catalog_items").insert({
        id: data.id, name: data.id, category: "deleted", price: 0, unit: "",
        stock: 0, emoji: "🛒", description: "", source: who.source,
        is_deleted: true, deleted_at: now, deleted_by: who.source,
      });
      if (insErr) throw new Error("Could not delete item");
    }
    return { ok: true };
  });

// ---------------- Quick edits: price / stock ----------------
export const setCatalogPriceFn = createServerFn({ method: "POST" })
  .inputValidator((data: { supplierToken?: string; adminToken?: string; id?: string; price?: number }) => ({
    supplierToken: data?.supplierToken ? String(data.supplierToken) : "",
    adminToken: data?.adminToken ? String(data.adminToken) : "",
    id: str(data?.id, 80),
    price: num(data?.price),
  }))
  .handler(async ({ data }) => {
    const who = await authorize(data.supplierToken, data.adminToken);
    if (!who) throw new Error("Not authorized");
    await assertCanTouch(who, data.id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!Number.isFinite(data.price) || data.price <= 0) throw new Error("Selling price must be greater than 0");
    const { data: item } = await supabaseAdmin.from("catalog_items").select("mrp").eq("id", data.id).maybeSingle();
    if (item?.mrp != null && Number(item.mrp)>0 && data.price>Number(item.mrp)) throw new Error("Price cannot exceed MRP");
    const { error } = await supabaseAdmin.from("catalog_items").update({ price: data.price }).eq("id", data.id);
    if (error) throw new Error("Could not update price");
    return { ok: true };
  });

export const setCatalogStockFn = createServerFn({ method: "POST" })
  .inputValidator((data: { supplierToken?: string; adminToken?: string; id?: string; stock?: number }) => ({
    supplierToken: data?.supplierToken ? String(data.supplierToken) : "",
    adminToken: data?.adminToken ? String(data.adminToken) : "",
    id: str(data?.id, 80),
    stock: data?.stock == null ? 0 : Number(data.stock),
  }))
  .handler(async ({ data }) => {
    const who = await authorize(data.supplierToken, data.adminToken);
    if (!who) throw new Error("Not authorized");
    await assertCanTouch(who, data.id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: tracked } = await supabaseAdmin.from("inventory_items").select("id").eq("product_id", data.id).limit(1);
    if (tracked?.length) throw new Error("Manage this product's physical stock in Warehouse & inventory");
    if (!Number.isInteger(data.stock) || data.stock < 0 || data.stock > 1_000_000) throw new Error("Invalid stock quantity");
    const { error } = await supabaseAdmin.from("catalog_items").update({ stock: data.stock }).eq("id", data.id);
    if (error) throw new Error("Could not update stock");
    await confirmRestockAlerts(data.id, data.stock);
    return { ok: true };
  });

export const setCatalogActiveFn = createServerFn({ method: "POST" })
  .inputValidator((data: { supplierToken?: string; adminToken?: string; id?: string; isActive?: boolean }) => ({
    supplierToken: data?.supplierToken ? String(data.supplierToken) : "",
    adminToken: data?.adminToken ? String(data.adminToken) : "",
    id: str(data?.id, 80),
    isActive: Boolean(data?.isActive),
  }))
  .handler(async ({ data }) => {
    const who = await authorize(data.supplierToken, data.adminToken);
    if (!who) throw new Error("Not authorized");
    await assertCanTouch(who, data.id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("catalog_items")
      .update({ is_active: data.isActive, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error("Could not update product status");
    return { ok: true };
  });
