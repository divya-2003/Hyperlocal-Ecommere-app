import type { DriverStatus } from "./types";

/** Available riders keep a heartbeat; offline, break and completed states stop the watcher. */
export function shouldTrackDriver(status: DriverStatus): boolean {
  return !["OFFLINE", "BREAK", "DELIVERED"].includes(status);
}

export function canChangeDuty(status: DriverStatus, activeOrderId: string | null, hasTrip: boolean): boolean {
  return !activeOrderId && !hasTrip && ["OFFLINE","ONLINE","AVAILABLE","BREAK","DELIVERED"].includes(status);
}
