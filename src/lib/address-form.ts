import { z } from "zod";

/** Details asked for on the "Add new address" page. */
export const newAddressSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80, "Name is too long"),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  flat: z.string().trim().min(1, "Enter your flat, house no. or apartment").max(80, "Too long"),
  area: z.string().trim().min(2, "Enter your area or street").max(80, "Too long"),
  landmark: z.string().trim().min(2, "Enter a nearby landmark").max(80, "Too long"),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit pin code"),
  city: z.string().trim().min(2, "Enter your town or city").max(50, "Too long"),
  state: z.string().trim().min(2, "Enter your state").max(50, "Too long"),
  country: z.string().trim().min(2, "Enter your country").max(50, "Too long"),
});
export type NewAddress = z.infer<typeof newAddressSchema>;
export type NewAddressField = keyof NewAddress;

/** The area part of a typed address: what the delivery-area check reads. */
export const addressBaseQuery = (a: Pick<NewAddress, "area" | "city" | "state" | "pincode">) =>
  `${a.area}, ${a.city}, ${a.state} ${a.pincode}`;

type Defaultable = { query: string; isDefault?: boolean };

/** Only one saved address can be the default: marking one clears the rest. */
export function withSingleDefault<T extends Defaultable>(list: T[], defaultQuery: string): T[] {
  const key = defaultQuery.toLowerCase();
  return list.map(a => {
    const { isDefault: _drop, ...rest } = a;
    return (a.query.toLowerCase() === key ? { ...rest, isDefault: true } : rest) as T;
  });
}

/** The default address is listed first; the others keep their order. */
export function defaultFirst<T extends Defaultable>(list: T[]): T[] {
  return [...list.filter(a => a.isDefault), ...list.filter(a => !a.isDefault)];
}
