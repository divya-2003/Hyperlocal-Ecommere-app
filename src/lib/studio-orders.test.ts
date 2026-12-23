import {expect,it} from "vitest";
import {studioOrderNext} from "./studio-orders";
import {canUse,studioKindOf} from "./studio";
it("retail uses products and orders, not salon services",()=>{expect(studioKindOf({partner_type:"RETAILER"})).toBe("retail");expect(canUse("retail","orders")).toBe(true);expect(canUse("retail","inventory")).toBe(true);expect(canUse("retail","services")).toBe(false);});
it("healthcare never falls through to salon Studio",()=>{expect(studioKindOf({partner_type:"CLINIC"})).toBe(null);expect(studioKindOf({partner_type:"SERVICE_PROVIDER",category_slugs:["diagnostic-labs"]})).toBe(null);});
it("restaurants retain the kitchen workflow",()=>expect(studioKindOf({partner_type:"RESTAURANT"})).toBe(null));
it("product order preparation follows acceptance",()=>{expect(studioOrderNext("BOOKING_REQUESTED","ACCEPT")).toBe("PROVIDER_CONFIRMED");expect(studioOrderNext("PROVIDER_CONFIRMED","PREPARE")).toBe("SERVICE_STARTED");expect(studioOrderNext("SERVICE_STARTED","COMPLETE")).toBe("SERVICE_COMPLETED");});
it("closed and unaccepted orders cannot be completed",()=>{expect(()=>studioOrderNext("CANCELLED","COMPLETE")).toThrow();expect(()=>studioOrderNext("BOOKING_REQUESTED","COMPLETE")).toThrow();});

it("healthcare cannot opt into product Studio through a generic category",()=>expect(studioKindOf({partner_type:"CLINIC",category_slugs:["furniture"]})).toBeNull());
