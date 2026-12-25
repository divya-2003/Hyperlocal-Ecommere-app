import {DRIVER_STALE_MS} from "./types";
/** Freshness belongs to the device observation, not the time an old ping is replayed. */
export function isFreshGpsObservation(observedAt:number,now=Date.now()):boolean {
  return Number.isFinite(observedAt)&&observedAt>0&&observedAt<=now+5000&&now-observedAt<=DRIVER_STALE_MS;
}
