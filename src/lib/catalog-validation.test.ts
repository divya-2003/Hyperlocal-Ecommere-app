import { describe, expect, it } from "vitest";
import { availableStockOf, parseInventoryCsv, validateCatalogProduct } from "./catalog-validation";

describe("catalog-validation", () => {
  it("calculates available stock as physical minus reserved, never below zero", () => {
    expect(availableStockOf(25, 4)).toBe(21);
    expect(availableStockOf(5, 8)).toBe(0);
    expect(availableStockOf(10, 0)).toBe(10);
  });

  it("validates prices, MRP, GST, stock limits and expiry dates", () => {
    expect(validateCatalogProduct({
      id: "p1", name: "Pickle", category: "pickles", price: 180, mrp: 200, gstPercent: 5, unit: "250g", stock: 20,
    }, "2026-12-13")).toBeNull();

    expect(validateCatalogProduct({
      id: "p1", name: "Pickle", category: "pickles", price: 0, unit: "250g", stock: 20,
    })).toMatch(/greater than 0/i);

    expect(validateCatalogProduct({
      id: "p1", name: "Pickle", category: "pickles", price: 200, mrp: 150, unit: "250g", stock: 20,
    })).toMatch(/MRP/i);

    expect(validateCatalogProduct({
      id: "p1", name: "Pickle", category: "pickles", price: 100, gstPercent: 40, unit: "250g", stock: 20,
    })).toMatch(/GST/i);

    expect(validateCatalogProduct({
      id: "p1", name: "Pickle", category: "pickles", price: 100, unit: "250g", stock: 10, expiryDate: "2026-12-01",
    }, "2026-12-13")).toMatch(/past/i);
  });

  it("parses inventory CSV rows and flags invalid rows", () => {
    const csv = [
      "product_id,product_name,sku,current_stock,reorder_level,selling_price,batch_number,expiry_date",
      'p1,"Andhra Pickle",SKU-1,40,8,180,B-01,2027-06-30',
      "p2,Chilli,SKU-2,-5,5,140,,",
    ].join("\n");
    const parsed = parseInventoryCsv(csv);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]?.productId).toBe("p1");
    expect(parsed.rows[0]?.currentStock).toBe(40);
    expect(parsed.rows[0]?.batchNumber).toBe("B-01");
    expect(parsed.errors).toHaveLength(1);
  });
});