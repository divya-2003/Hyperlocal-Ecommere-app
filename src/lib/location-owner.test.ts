import { describe, expect, it } from "vitest";
import { ownsSelectedLocation } from "./location-owner";

describe("explicit account-owned location selection", () => {
  it("does not select another login's location on the same device", () => {
    expect(ownsSelectedLocation("+919111111111", "+919222222222")).toBe(false);
  });
  it("does not select a guest location on login", () => {
    expect(ownsSelectedLocation("guest", "+919222222222")).toBe(false);
  });
  it("does not expose the previous login's location after logout", () => {
    expect(ownsSelectedLocation("+919111111111", "guest")).toBe(false);
  });
  it("keeps an explicitly chosen location on reload for the same login", () => {
    expect(ownsSelectedLocation("+919111111111", "+919111111111")).toBe(true);
  });
  it("leaves legacy locations without an owner unselected", () => {
    expect(ownsSelectedLocation(null, "guest")).toBe(false);
  });
});