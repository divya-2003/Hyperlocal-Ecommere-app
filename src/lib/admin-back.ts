import { isPortalPath } from "@/lib/portal-mode";

/**
 * A phone's back gesture should land on the admin page the person was on right
 * before. Mobile browsers sometimes jump several pages back at once (they skip
 * pages they consider "unvisited"), which shows up as one GO of more than one
 * step. Returns how many steps to move forward again so the person ends on the
 * page right before; 0 when nothing needs fixing.
 */
export function backGestureOvershoot(action: { type: string; index?: number }, fromPath: string): number {
  if (action.type !== "GO" || typeof action.index !== "number" || action.index >= -1) return 0;
  if (!fromPath.startsWith("/admin") || !isPortalPath(fromPath)) return 0;
  return -action.index - 1;
}
