import { describe, expect, it } from "vitest";
import { addressBaseQuery, defaultFirst, newAddressSchema, withSingleDefault } from "./address-form";

const valid = { fullName: "Divya Sai", phone: "9876543210", flat: "Flat 201, Sai Residency", area: "Kurnool Road", landmark: "SBI ATM", pincode: "523002", city: "Ongole", state: "Andhra Pradesh", country: "India" };

describe("new address details", () => {
  it("accepts a complete address", () => {
    expect(newAddressSchema.safeParse(valid).success).toBe(true);
  });
  it("refuses a wrong mobile number or pin code", () => {
    expect(newAddressSchema.safeParse({ ...valid, phone: "12345" }).success).toBe(false);
    expect(newAddressSchema.safeParse({ ...valid, pincode: "5230" }).success).toBe(false);
  });
  it("refuses a missing full name", () => {
    expect(newAddressSchema.safeParse({ ...valid, fullName: " " }).success).toBe(false);
  });
  it("builds the area line from area, city, state and pin code", () => {
    expect(addressBaseQuery(valid)).toBe("Kurnool Road, Ongole, Andhra Pradesh 523002");
  });
});

describe("default address", () => {
  const list = [{ query: "A", isDefault: true }, { query: "B" }, { query: "C" }];
  it("keeps exactly one default", () => {
    const next = withSingleDefault(list, "b");
    expect(next.filter(a => a.isDefault).map(a => a.query)).toEqual(["B"]);
  });
  it("lists the default first", () => {
    expect(defaultFirst(withSingleDefault(list, "C")).map(a => a.query)).toEqual(["C", "A", "B"]);
  });
});
