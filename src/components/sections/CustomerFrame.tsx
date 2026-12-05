import type { ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { isPortalPath } from "@/lib/portal-mode";
import { useCurrentSection } from "./use-section";
function CustomerSurface({ children }: { children: ReactNode }) {
  const section = useCurrentSection();
  return <div className="customer-experience" data-section={section}>{children}</div>;
}
export function CustomerFrame({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: s => s.location.pathname });
  return isPortalPath(path) ? <>{children}</> : <CustomerSurface>{children}</CustomerSurface>;
}
