import { describe, expect, it } from "vitest";
import { backGestureOvershoot } from "./admin-back";

describe("admin back gesture", () => {
  it("returns to the page right before when a back jumps several admin pages", () => {
    expect(backGestureOvershoot({ type: "GO", index: -3 }, "/admin/account")).toBe(2);
  });
  it("leaves a normal one-step back alone", () => {
    expect(backGestureOvershoot({ type: "BACK" }, "/admin/account")).toBe(0);
    expect(backGestureOvershoot({ type: "GO", index: -1 }, "/admin/account")).toBe(0);
  });
  it("ignores forward moves and non-admin pages", () => {
    expect(backGestureOvershoot({ type: "GO", index: 2 }, "/admin/account")).toBe(0);
    expect(backGestureOvershoot({ type: "GO", index: -3 }, "/cart")).toBe(0);
  });
});
