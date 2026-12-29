import type { ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { isPortalPath } from "@/lib/portal-mode";
import { useCurrentSection } from "./use-section";

/**
 * Wraps the pages in the customer look, and steps aside on portal pages.
 * The wrapper element is always the same one: swapping it for a fragment
 * remounted the page underneath (the login form fell back to its first step
 * while the portal was still loading after the OTP).
 */
export function CustomerFrame({ children }: { children: ReactNode }) {
  // The page on screen decides the look, not the one still loading.
  const path = useRouterState({ select: s => (s.resolvedLocation ?? s.location).pathname });
  const section = useCurrentSection();
  const portal = isPortalPath(path);
  return (
    <div className={portal ? "contents" : "customer-experience"} data-section={portal ? undefined : section}>
      {children}
    </div>
  );
}
