/** The same delivery day is shown and submitted for both Kartogo and local-store items. */
export function checkoutDeliveryDay(speed: "30min" | "same_day" | "next_day", slotDate: string | null, now = new Date()): string {
  if (speed !== "30min" && slotDate) return slotDate;
  const day = new Date(now);
  if (speed === "next_day") day.setDate(day.getDate() + 1);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}
