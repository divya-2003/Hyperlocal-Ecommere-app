// Shared, browser- and server-safe product catalogue validation and CSV parsing.

export type CatalogValidationInput = {
  id: string;
  name: string;
  category: string;
  price: number;
  mrp?: number | null;
  gstPercent?: number;
  unit: string;
  stock: number;
  maxPerOrder?: number | null;
  expiryDate?: string | null;
  allowedCategories?: readonly string[];
};

export function availableStockOf(physicalStock: number, reservedStock = 0): number {
  const phys = Number.isFinite(physicalStock) ? Math.floor(physicalStock) : 0;
  const res = Number.isFinite(reservedStock) ? Math.floor(reservedStock) : 0;
  return Math.max(0, phys - Math.max(0, res));
}

export function validateCatalogProduct(input: CatalogValidationInput, todayIso?: string): string | null {
  if (!input.id.trim()) return "Product id is required";
  if (!input.name.trim()) return "Product name is required";
  if (!input.unit.trim()) return "Product unit is required";
  if (!Number.isFinite(input.price) || input.price <= 0) return "Selling price must be greater than 0";
  if (input.mrp != null && Number.isFinite(input.mrp) && input.mrp > 0 && input.mrp < input.price) {
    return "MRP cannot be lower than the selling price";
  }
  if (input.gstPercent != null && (!Number.isFinite(input.gstPercent) || input.gstPercent < 0 || input.gstPercent > 28)) {
    return "GST must be between 0% and 28%";
  }
  if (!Number.isFinite(input.stock) || input.stock < 0 || input.stock > 1_000_000) {
    return "Stock must be between 0 and 1,000,000";
  }
  if (input.maxPerOrder != null && (input.maxPerOrder < 0 || input.maxPerOrder > 500)) {
    return "Max per order must be between 0 and 500";
  }
  if (input.allowedCategories && input.allowedCategories.length > 0 && !input.allowedCategories.includes(input.category)) {
    return "Selected category is not valid";
  }
  if (input.expiryDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate)) return "Expiry date must be YYYY-MM-DD";
    if (todayIso && input.expiryDate < todayIso) return "Expiry date cannot be in the past";
  }
  return null;
}

export type InventoryCsvRow = {
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  currentStock: number;
  reorderLevel: number;
  sellingPrice: number;
  batchNumber: string;
  expiryDate: string | null;
};

/**
 * Parses a simple CSV with header row. Supports quoted cells and commas inside quotes.
 * Accepted columns (case-insensitive): product_id, product_name, sku, barcode,
 * current_stock (or stock), reorder_level, selling_price (or price), batch_number, expiry_date.
 */
export function parseInventoryCsv(csvText: string): { rows: InventoryCsvRow[]; errors: string[] } {
  const lines = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { rows: [], errors: ["CSV must include a header row and at least one product row"] };

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const header = splitLine(lines[0] ?? "").map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, "_"));
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iId = col("product_id", "id");
  const iName = col("product_name", "name");
  const iSku = col("sku");
  const iBar = col("barcode");
  const iStock = col("current_stock", "stock", "qty", "quantity");
  const iReorder = col("reorder_level", "low_stock", "min_stock");
  const iPrice = col("selling_price", "price");
  const iBatch = col("batch_number", "batch");
  const iExpiry = col("expiry_date", "expiry");

  if (iId < 0 || iStock < 0) {
    return { rows: [], errors: ["CSV header must contain product_id and current_stock (or stock) columns"] };
  }

  const rows: InventoryCsvRow[] = [];
  const errors: string[] = [];
  for (let r = 1; r < lines.length; r++) {
    const cells = splitLine(lines[r] ?? "");
    const get = (idx: number) => (idx >= 0 ? (cells[idx] ?? "").trim() : "");
    const productId = get(iId);
    const rawStock = Number(get(iStock));
    if (!productId) { errors.push(`Row ${r + 1}: missing product_id`); continue; }
    if (!Number.isFinite(rawStock) || rawStock < 0) { errors.push(`Row ${r + 1} (${productId}): invalid stock`); continue; }
    const rawPrice = iPrice >= 0 && get(iPrice) !== "" ? Number(get(iPrice)) : 0;
    const rawReorder = iReorder >= 0 && get(iReorder) !== "" ? Number(get(iReorder)) : 10;
    const rawExpiry = get(iExpiry);
    const expiryDate = /^\d{4}-\d{2}-\d{2}$/.test(rawExpiry) ? rawExpiry : null;
    rows.push({
      productId,
      productName: get(iName) || productId,
      sku: get(iSku) || productId.toUpperCase(),
      barcode: get(iBar),
      currentStock: Math.floor(rawStock),
      reorderLevel: Number.isFinite(rawReorder) && rawReorder >= 0 ? Math.floor(rawReorder) : 10,
      sellingPrice: Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0,
      batchNumber: get(iBatch),
      expiryDate,
    });
  }
  return { rows, errors };
}