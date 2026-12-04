import { describe, expect, it } from "vitest";
import { SECTION_NAV, activeNavKey, normalizeView, sectionForPath } from "./section-nav";

describe("section bottom bars", () => {
  const expected = {
    shop: ["Home", "Categories", "Offers", "Orders", "Cart"],
    food: ["Discover", "Cuisines", "Offers", "Orders", "Cart"],
    health: ["Discover", "Doctors", "Lab Tests", "Bookings", "Account"],
    rides: ["Book", "Activity", "Saved Places", "Offers", "Account"],
    beauty: ["Discover", "Services", "Professionals", "Appointments", "Account"],
    home: ["Home", "Categories", "Providers", "Bookings", "Account"],
    events: ["Discover", "Categories", "Calendar", "My Bookings", "Account"],
  } as const;
  for (const [section, labels] of Object.entries(expected)) {
    it(`${section} has its own five tabs`, () => {
      expect(SECTION_NAV[section as keyof typeof expected].map(i => i.label)).toEqual(labels);
    });
  }

  it("section pages always show their own section's bars", () => {
    expect(sectionForPath("/food", "shop")).toBe("food");
    expect(sectionForPath("/rides", "beauty")).toBe("rides");
    expect(sectionForPath("/cart", "food")).toBe("shop");
    expect(sectionForPath("/product/abc", "events")).toBe("shop");
    expect(sectionForPath("/orders", "health")).toBe("health");
    expect(sectionForPath("/", "events")).toBe("events");
  });

  it("ignores a Home tab that belongs to another section", () => {
    expect(normalizeView("health", "doctors")).toBe("doctors");
    expect(normalizeView("shop", "doctors")).toBeUndefined();
    expect(activeNavKey("shop", "/", { view: "doctors" })).toBe("home");
  });

  it("lights the tab for the page on screen", () => {
    expect(activeNavKey("shop", "/", { view: "offers" })).toBe("offers");
    expect(activeNavKey("shop", "/cart")).toBe("cart");
    expect(activeNavKey("food", "/food", { cart: "1" })).toBe("cart");
    expect(activeNavKey("food", "/food", { kitchen: "x" })).toBe("home");
    expect(activeNavKey("beauty", "/orders", { tab: "bookings" })).toBe("bookings");
    expect(activeNavKey("health", "/menu")).toBe("account");
    expect(activeNavKey("rides", "/cart")).toBeNull();
  });
});
