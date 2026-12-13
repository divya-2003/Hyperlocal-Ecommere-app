import { expect, it } from "vitest";
import { checkoutDeliveryDay } from "./checkout-delivery";
const now = new Date(2026, 11, 12, 12, 9);
it("keeps same-day local-store delivery aligned with Delivery time", () => {
  expect(checkoutDeliveryDay("same_day", "2026-12-12", now)).toBe("2026-12-12");
});
it("keeps next-day local-store delivery aligned with Delivery time", () => {
  expect(checkoutDeliveryDay("next_day", "2026-12-13", now)).toBe("2026-12-13");
});
it("shows today for Quick instead of retaining an old selected day", () => {
  expect(checkoutDeliveryDay("30min", "2026-12-13", now)).toBe("2026-12-12");
});
it("uses tomorrow until the next-day time window loads", () => {
  expect(checkoutDeliveryDay("next_day", null, now)).toBe("2026-12-13");
});
