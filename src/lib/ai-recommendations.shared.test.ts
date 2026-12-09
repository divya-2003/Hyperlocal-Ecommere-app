import { describe, expect, it } from "vitest";
import { availableRecommendationProduct, validRecommendationIds } from "./ai-recommendations.shared";

const now = Date.parse("2026-12-09T02:31:00Z");
const catalog = [{ id: "viewed", stock: 2 }, { id: "related", stock: 3 }, { id: "sold-out", stock: 0 }, { id: "expired", stock: 5, expiryDate: "2026-12-08" }];
describe("catalog AI recommendations", () => {
  it("only returns real available catalog items, without duplicates or the viewed product", () => {
    expect(validRecommendationIds(["invented", "viewed", "related", "related", "sold-out", "expired"], catalog, "viewed", now)).toEqual(["related"]);
  });
  it("keeps products until the end of their India expiry day", () => {
    expect(availableRecommendationProduct({ id: "today", stock: 1, expiryDate: "2026-12-09" }, now)).toBe(true);
    expect(availableRecommendationProduct({ id: "today", stock: 1, expiryDate: "2026-12-09" }, Date.parse("2026-12-09T18:30:00Z"))).toBe(false);
  });
});
