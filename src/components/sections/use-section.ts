import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { listMpCategoriesFn, getListingFn, getPartnerFn } from "@/lib/marketplace.functions";
import { useHomeSection } from "@/lib/section-state";
import { sectionForPath } from "@/lib/section-nav";
import type { HomeSection } from "@/lib/home-sections";
import type { MpCategory } from "@/lib/marketplace";
const ALL: HomeSection[] = ["shop", "food", "health", "rides", "beauty", "home", "events"];
export function useCurrentSection(): HomeSection {
  const stored = useHomeSection();
  const location = useRouterState({ select: s => s.location });
  const [, kind, id = ""] = location.pathname.split("/");
  const cats = useQuery({ queryKey: ["mp-cats"], queryFn: () => listMpCategoriesFn(), staleTime: 300_000, enabled: kind === "explore" || kind === "service" || kind === "event" || kind === "store" });
  const listing = useQuery({ queryKey: ["mp-listing", id], queryFn: () => getListingFn({ data: { id } }), enabled: !!id && (kind === "service" || kind === "event") });
  const partner = useQuery({ queryKey: ["mp-partner", id], queryFn: () => getPartnerFn({ data: { id } }), enabled: !!id && kind === "store" });
  const slug = kind === "explore" ? id : listing.data?.listing?.category_slug;
  const category = ((cats.data?.categories ?? []) as MpCategory[]).find(c => c.slug === slug || (kind === "store" && partner.data?.partner?.category_slugs?.includes(c.slug)));
  if (category) return category.group_key === "home_services" ? "home" : category.group_key;
  const requested = (location.search as Record<string, unknown>)["section"];
  if (typeof requested === "string" && ALL.includes(requested as HomeSection)) return requested as HomeSection;
  if (kind === "event") return "events";
  return sectionForPath(location.pathname, stored);
}
