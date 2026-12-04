import type { HomeSection } from "./home-sections";

/** Icon names resolved to real icons by the bottom bar component. */
export type NavIcon =
  | "home" | "grid" | "tag" | "orders" | "cart" | "compass" | "utensils" | "stethoscope" | "flask"
  | "calendar" | "user" | "car" | "activity" | "bookmark" | "sparkles" | "users";

export type SectionNavItem = {
  key: string;
  label: string;
  icon: NavIcon;
  /** Existing customer page this tab opens. */
  to: "/" | "/categories" | "/orders" | "/cart" | "/menu" | "/food";
  /** Tab inside the section's Home (only when `to` is "/"). */
  view?: string;
  search?: Record<string, string>;
};

const home = (label: string, icon: NavIcon): SectionNavItem => ({ key: "home", label, icon, to: "/" });
const view = (key: string, label: string, icon: NavIcon): SectionNavItem => ({ key, label, icon, to: "/", view: key });
const bookings = (label: string): SectionNavItem => ({ key: "bookings", label, icon: "calendar", to: "/orders", search: { tab: "bookings" } });
const account: SectionNavItem = { key: "account", label: "Account", icon: "user", to: "/menu" };

/** Every section owns its five bottom tabs; nothing here is shared between sections. */
export const SECTION_NAV: Record<HomeSection, SectionNavItem[]> = {
  shop: [
    home("Home", "home"),
    { key: "categories", label: "Categories", icon: "grid", to: "/categories" },
    view("offers", "Offers", "tag"),
    { key: "bookings", label: "Orders", icon: "orders", to: "/orders" },
    { key: "cart", label: "Cart", icon: "cart", to: "/cart" },
  ],
  food: [
    home("Discover", "compass"),
    view("cuisines", "Cuisines", "utensils"),
    view("offers", "Offers", "tag"),
    { key: "bookings", label: "Orders", icon: "orders", to: "/orders", search: { tab: "bookings" } },
    { key: "cart", label: "Cart", icon: "cart", to: "/food", search: { cart: "1" } },
  ],
  health: [home("Discover", "compass"), view("doctors", "Doctors", "stethoscope"), view("labs", "Lab Tests", "flask"), bookings("Bookings"), account],
  rides: [home("Book", "car"), view("activity", "Activity", "activity"), view("saved", "Saved Places", "bookmark"), view("offers", "Offers", "tag"), account],
  beauty: [home("Discover", "compass"), view("services", "Services", "sparkles"), view("professionals", "Professionals", "users"), bookings("Appointments"), account],
  home: [home("Home", "home"), view("categories", "Categories", "grid"), view("providers", "Providers", "users"), bookings("Bookings"), account],
  events: [home("Discover", "compass"), view("categories", "Categories", "grid"), view("calendar", "Calendar", "calendar"), bookings("My Bookings"), account],
};

export const SECTION_BRAND: Record<HomeSection, string> = {
  shop: "Shop", food: "Food", health: "Health", rides: "Rides", beauty: "Beauty", home: "Home Services", events: "Events",
};

const SHOP_PATHS = ["/cart", "/categories", "/category/", "/product/", "/market/", "/wishlist", "/print", "/item/"];

/** Pages that belong to one section show that section's bars, whatever was open on Home. */
export function sectionForPath(path: string, stored: HomeSection): HomeSection {
  if (path === "/food" || path.startsWith("/food/")) return "food";
  if (path === "/rides" || path.startsWith("/rides/")) return "rides";
  if (SHOP_PATHS.some(p => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`))) return "shop";
  return stored;
}

/** The Home tab named in the URL, or undefined (the section's first tab) when it isn't one of this section's. */
export function normalizeView(section: HomeSection, raw: string | undefined): string | undefined {
  return SECTION_NAV[section].some(i => i.view && i.view === raw) ? raw : undefined;
}

/** Which bottom tab is lit for the page on screen (null: none). */
export function activeNavKey(section: HomeSection, path: string, search: Record<string, unknown> = {}): string | null {
  const items = SECTION_NAV[section];
  const has = (key: string) => items.some(i => i.key === key) ? key : null;
  if (path === "/") return normalizeView(section, typeof search["view"] === "string" ? search["view"] : undefined) ?? "home";
  if (path === "/rides") return has("home");
  if (path === "/food") return search["cart"] ? has("cart") : has("home");
  if (path.startsWith("/orders") || path.startsWith("/booking/") || path.startsWith("/track/")) return has("bookings");
  if (path.startsWith("/menu") || path.startsWith("/account")) return has("account");
  if (path.startsWith("/cart")) return has("cart");
  if (path.startsWith("/categories") || path.startsWith("/category/") || path.startsWith("/explore/")) return has("categories");
  return null;
}
