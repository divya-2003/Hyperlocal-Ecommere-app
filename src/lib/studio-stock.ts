import { z } from "zod";
export const GROCERY_UNITS = ["Pieces", "Kilograms", "Grams", "Litres", "Millilitres", "Packs", "Bottles", "Boxes", "Dozens"] as const;
export const groceryProductFields = z.object({
  barcode: z.string().trim().max(80).default(""),
  unit: z.enum(GROCERY_UNITS).default("Pieces"),
  gstRate: z.number().min(0).max(100).default(0),
  gstClassification: z.string().trim().max(80).default(""),
  maximumStock: z.number().int().min(0).max(100000).nullable().default(null),
});
export function batchState(batch: { expiry_date: string | null; remaining_qty: number; reserved_qty: number }, today: string, alertDays = 7) {
  if (batch.remaining_qty <= 0) return "depleted";
  if (batch.expiry_date && batch.expiry_date < today) return "expired";
  const end = new Date(`${today}T00:00:00Z`).getTime() + alertDays * 86400000;
  if (batch.expiry_date && Date.parse(`${batch.expiry_date}T00:00:00Z`) <= end) return "expiring";
  return "available";
}
export function replenishmentQuantity(available: number | null, minimum: number, maximum: number | null) {
  if (available == null) return null;
  return Math.max(0, (maximum ?? Math.max(minimum * 2, minimum + 1)) - available);
}
export function fefoSort<T extends { expiry_date: string | null; purchase_date: string; id: string }>(batches: T[]) {
  return [...batches].sort((a,b) => (a.expiry_date ?? "9999-12-31").localeCompare(b.expiry_date ?? "9999-12-31") || a.purchase_date.localeCompare(b.purchase_date) || a.id.localeCompare(b.id));
}
