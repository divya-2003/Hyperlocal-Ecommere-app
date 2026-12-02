import { useEffect } from "react";
import { askNotificationPermission } from "@/lib/notification-permission";

/** Location is chosen explicitly in the picker; retain notification prompting. */
export function AutoLocationGate() {
  useEffect(() => {
    void askNotificationPermission();
  }, []);
  return null;
}
