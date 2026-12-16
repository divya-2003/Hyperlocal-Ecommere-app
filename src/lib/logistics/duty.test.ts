import { describe, expect, it } from "vitest";
import { shouldTrackDriver, canChangeDuty } from "./duty";
describe("delivery duty", () => {
  it.each(["OFFLINE","BREAK","DELIVERED"] as const)("stops tracking in %s", status => {
    expect(shouldTrackDriver(status)).toBe(false);
  });
  it.each(["ONLINE","AVAILABLE","ASSIGNED","PICKING_ORDER","EN_ROUTE"] as const)("tracks %s", status => {
    expect(shouldTrackDriver(status)).toBe(true);
  });
  it("refuses duty changes during an order or trip", () => {
    expect(canChangeDuty("AVAILABLE", "order", false)).toBe(false);
    expect(canChangeDuty("AVAILABLE", null, true)).toBe(false);
    expect(canChangeDuty("EN_ROUTE", null, false)).toBe(false);
    expect(canChangeDuty("AVAILABLE", null, false)).toBe(true);
  });
});
