import {expect,it} from "vitest";
import {listingStockLimit} from "./marketplace-stock";
it("uncounted products cannot bypass stock validation",()=>{expect(listingStockLimit(null,5)).toBe(0);expect(listingStockLimit(undefined,5)).toBe(0);});
it("cart additions cannot exceed live available stock",()=>expect(listingStockLimit(2,5)).toBe(2));
it("retains the existing per-order maximum",()=>expect(listingStockLimit(10,5)).toBe(5));
