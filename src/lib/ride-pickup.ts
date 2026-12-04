import { useSyncExternalStore } from "react";

// The pickup shown in the Rides top bar; the booking panel owns the value.
let label: string | null = null;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function setRidePickupLabel(next: string | null) {
  if (label === next) return;
  label = next;
  listeners.forEach(l => l());
}
export function useRidePickupLabel(): string | null {
  return useSyncExternalStore(subscribe, () => label, () => null);
}

export const EDIT_PICKUP_EVENT = "kartogo:edit-ride-pickup";
/** A place handed from Saved Places / Activity to the booking panel. */
const DROP_KEY = "qk_ride_drop";
export type RidePlace = { label: string; lat: number; lng: number };
export function handRideDrop(p: RidePlace) { try { sessionStorage.setItem(DROP_KEY, JSON.stringify(p)); } catch { /* unavailable */ } }
export function takeRideDrop(): RidePlace | null {
  try {
    const raw = sessionStorage.getItem(DROP_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(DROP_KEY);
    const p = JSON.parse(raw) as RidePlace;
    return typeof p?.label === "string" && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? p : null;
  } catch { return null; }
}
