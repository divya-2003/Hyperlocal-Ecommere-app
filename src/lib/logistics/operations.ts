export function deliveryDateBounds(from?: string, to?: string) {
  const start = from ? new Date(`${from}T00:00:00+05:30`).toISOString() : null;
  const end = to ? new Date(new Date(`${to}T00:00:00+05:30`).getTime()+86_400_000).toISOString() : null;
  if (start && end && start >= end) throw new Error("End date must not be before start date");
  return { start,end };
}
export function isDeliveryDelayed(o: { status:string; created_at:string; delivery_speed?:string|null; scheduled_date?:string|null; scheduled_end?:string|null }, now=Date.now()) {
  if (["delivered","cancelled"].includes(o.status)) return false;
  const quick = o.delivery_speed === "30min" && new Date(o.created_at).getTime()+30*60_000<now;
  const scheduled = !!o.scheduled_date && !!o.scheduled_end && new Date(`${o.scheduled_date}T${o.scheduled_end}+05:30`).getTime()<now;
  return quick || scheduled;
}
