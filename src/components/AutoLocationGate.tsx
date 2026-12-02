import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth, useLocation } from "@/lib/store";
import { locateByCoords } from "@/lib/serviceability.functions";
import { shouldAutoDetectLocation } from "@/lib/location-owner";
import { askNotificationPermission } from "@/lib/notification-permission";

/** Detect for a restored login only, never for someone signing in this app run. */
export function AutoLocationGate() {
  const { ready: authReady, customerToken, user, restoredCustomerPhone } = useAuth();
  const { ready: locationReady, setLocation } = useLocation();
  const locate = useServerFn(locateByCoords);
  const latestSetLocation = useRef(setLocation);
  latestSetLocation.current = setLocation;
  const phone = customerToken && user?.role === "customer" ? user.phone : null;

  useEffect(() => {
    if (!authReady || !locationReady) return;
    if (!shouldAutoDetectLocation(phone, restoredCustomerPhone) || !navigator.geolocation) {
      void askNotificationPermission();
      return;
    }
    const key = `qk_autoloc_done:${phone}`;
    try { if (sessionStorage.getItem(key)) return; } catch { /* storage unavailable */ }
    let alive = true;
    let settled = false;
    const finish = () => {
      try { sessionStorage.setItem(key, "1"); } catch { /* storage unavailable */ }
      void askNotificationPermission();
    };
    navigator.geolocation.getCurrentPosition(async position => {
      if (!alive || settled) return;
      settled = true;
      try {
        const { latitude: lat, longitude: lng } = position.coords;
        const result = await locate({ data: { lat, lng } });
        if (!alive) return;
        const area = result.area || result.address || "Current location";
        latestSetLocation.current({
          query: result.address || area,
          area,
          baseQuery: result.address || area,
          serviceable: result.serviceable,
          quick: result.serviceable && result.quick,
          ...(result.etaMinutes != null ? { etaMinutes: result.etaMinutes } : {}),
          lat,
          lng,
        });
      } catch { /* Keep the account's selection or the manual location prompt. */ }
      finally { if (alive) finish(); }
    }, () => {
      if (!alive || settled) return;
      settled = true;
      finish();
    }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
    return () => { alive = false; };
  }, [authReady, locationReady, phone, restoredCustomerPhone, locate]);
  return null;
}
