/** Group existing URLs without changing their permission requirements. */
export const ADMIN_GROUPS = [
  ["Overview", ["/admin", "/admin/ai"]],
  ["Marketplace management", ["/admin/partners", "/admin/studio", "/admin/partner-applications", "/admin/customers", "/admin/inventory", "/admin/products", "/admin/category-picks", "/admin/combos"]],
  ["Order management", ["/admin/orders", "/admin/bookings", "/admin/food-rides", "/admin/cancellations", "/admin/refund-requests", "/admin/feedback"]],
  ["Delivery operations", ["/admin/delivery", "/admin/slots", "/admin/delivery-zones", "/admin/print"]],
  ["Business growth", ["/admin/promos", "/admin/surge", "/admin/recommendations", "/admin/unserviceable", "/admin/whatsapp-recommendations"]],
  ["Inventory and AI", ["/admin/ai-alerts", "/admin/stock-alerts", "/admin/alerts", "/admin/wims"]],
  ["Reports and analytics", ["/admin/sales", "/admin/reports-daily", "/admin/reports-products", "/admin/reports-vendors", "/admin/reports-riders"]],
  ["Administration", ["/admin/notifications", "/admin/sub-admins", "/admin/account", "/admin/portals"]],
] as const;

export function adminGroupFor(path: string): string {
  return ADMIN_GROUPS.find(([, paths]) => (paths as readonly string[]).includes(path))?.[0] ?? "Administration";
}