import { describe, expect, it } from "vitest";
import { batchState, fefoSort, replenishmentQuantity, groceryProductFields } from "./studio-stock";
import { canUse, studioKindOf, studioPages } from "./studio";
describe("grocery seller rules", () => {
 it("grocery has stock and purchase tools, not appointments or services", () => {
  expect(studioKindOf({partner_type:"GROCERY_SELLER"})).toBe("grocery");
  expect(studioKindOf({partner_type:"GROCERY_RETAILER"})).toBe("grocery");
  expect(studioPages("grocery")).toEqual(expect.arrayContaining(["inventory","orders","categories","stock","replenishment"]));
  expect(canUse("grocery","appointments")).toBe(false);
  expect(canUse("grocery","services")).toBe(false);
 });
 it("adding grocery to furniture preserves furniture visits and enquiries", () => {
  expect(studioPages("furniture",true)).toEqual(expect.arrayContaining(["appointments","enquiries","stock","replenishment"]));
  expect(canUse("furniture","stock")).toBe(false);
  expect(canUse("service","stock",true)).toBe(false);
 });
 it("expires only after the expiry day; alerts seven days ahead", () => {
  expect(batchState({expiry_date:"2026-12-30",remaining_qty:4,reserved_qty:0},"2026-12-31")).toBe("expired");
  expect(batchState({expiry_date:"2026-12-31",remaining_qty:4,reserved_qty:0},"2026-12-31")).toBe("expiring");
  expect(batchState({expiry_date:"2027-01-08",remaining_qty:4,reserved_qty:0},"2026-12-31")).toBe("available");
 });
 it("recommends first-expiring batches, undated last, deterministically", () => {
  const rows=[{id:"c",expiry_date:null,purchase_date:"2026-01-01"},{id:"b",expiry_date:"2027-02-01",purchase_date:"2026-01-01"},{id:"a",expiry_date:"2027-01-01",purchase_date:"2026-02-01"}];
  expect(fefoSort(rows).map(b=>b.id)).toEqual(["a","b","c"]);
 });
 it("suggests replenishment without inventing stock for uncounted products", () => {
  expect(replenishmentQuantity(null,3,20)).toBe(null);
  expect(replenishmentQuantity(2,3,20)).toBe(18);
  expect(replenishmentQuantity(25,3,20)).toBe(0);
 });
 it("validates grocery units and tax metadata", () => {
  expect(groceryProductFields.safeParse({unit:"Kilograms",gstRate:5}).success).toBe(true);
  expect(groceryProductFields.safeParse({unit:"Unrecognised",gstRate:101}).success).toBe(false);
 });
});
