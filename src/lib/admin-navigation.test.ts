import { describe, expect, it } from "vitest";
import { ADMIN_GROUPS, adminGroupFor } from "./admin-navigation";
describe("admin navigation", () => {
  it("keeps each existing URL in exactly one group", () => {
    const urls = ADMIN_GROUPS.flatMap(([, paths]) => [...paths]);
    expect(new Set(urls).size).toBe(urls.length);
    expect(adminGroupFor("/admin/orders")).toBe("Order management");
    expect(adminGroupFor("/admin/studio")).toBe("Marketplace management");
    expect(adminGroupFor("/admin/delivery")).toBe("Delivery operations");
  });
});