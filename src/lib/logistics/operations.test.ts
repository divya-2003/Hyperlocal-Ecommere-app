import { describe,expect,it } from "vitest";
import { deliveryDateBounds,isDeliveryDelayed } from "./operations";
describe("delivery operations",()=>{
  it("filters whole Indian calendar dates",()=>expect(deliveryDateBounds("2026-12-17","2026-12-17")).toEqual({start:"2026-12-16T18:30:00.000Z",end:"2026-12-17T18:30:00.000Z"}));
  it("rejects reversed dates",()=>expect(()=>deliveryDateBounds("2026-12-18","2026-12-17")).toThrow());
  it("uses the recorded scheduled delivery deadline",()=>expect(isDeliveryDelayed({status:"packed",created_at:"2026-12-17T08:00Z",scheduled_date:"2026-12-17",scheduled_end:"14:00:00"},Date.parse("2026-12-17T08:31Z"))).toBe(true));
  it("does not call a completed delivery delayed",()=>expect(isDeliveryDelayed({status:"delivered",created_at:"2026-12-17T08:00Z",delivery_speed:"30min"},Date.parse("2026-12-17T09:00Z"))).toBe(false));
  it("does not invent a deadline for an unscheduled normal order",()=>expect(isDeliveryDelayed({status:"packed",created_at:"2026-12-01T08:00Z"})).toBe(false));
});
