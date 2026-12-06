import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { homeRedirectTarget } from "@/lib/portal-mode";
import { useAuth, useLocation } from "@/lib/store";
import { AutoLocationGate } from "@/components/AutoLocationGate";
import { SectionBar, type SectionId } from "@/components/marketplace/SectionBar";
import { SectionTop } from "@/components/sections/SectionTop";
import { ShopHome } from "@/components/sections/ShopHome";
import { FoodExperience } from "@/components/marketplace/FoodExperience";
import { RidesExperience } from "@/components/marketplace/RidesExperience";
import { HealthHome } from "@/components/sections/HealthHome";
import { BeautyHome } from "@/components/sections/BeautyHome";
import { ServicesHome } from "@/components/sections/ServicesHome";
import { EventsHome } from "@/components/sections/EventsHome";
import { RidesViews } from "@/components/sections/RidesViews";
import { useHomeSection, setHomeSection } from "@/lib/section-state";
import { normalizeView } from "@/lib/section-nav";
import { useCustomerTracking } from "@/hooks/use-recommendations";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { section?: string; view?: string } => ({
    ...(typeof s["section"] === "string" ? { section: s["section"] } : {}),
    ...(typeof s["view"] === "string" ? { view: s["view"] } : {}),
  }),
  component: Index,
  head: () => ({
    meta: [
      { title: "Kartogo — Shop, Food, Rides & Local Services in Ongole" },
      { name: "description", content: "Shop neighbourhood stores, order food, book rides and discover local health, beauty, home and event services with Kartogo." },
      { property: "og:title", content: "Kartogo — Shop, Food, Rides & Local Services in Ongole" },
      { property: "og:description", content: "Shop neighbourhood stores, order food, book rides and discover local health, beauty, home and event services with Kartogo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Index() {
  const { ready } = useAuth(); const { ready: locReady } = useLocation();
  const nav = useNavigate(); const stored = useHomeSection(); const search = Route.useSearch();
  const section = ["shop", "food", "health", "rides", "beauty", "home", "events"].includes(search.section ?? "") ? search.section as SectionId : stored;
  const view = normalizeView(section, search.view);
  const [roleTarget] = useState(homeRedirectTarget);
  const track = useCustomerTracking();
  useEffect(() => { track.trackAppOpened(); track.trackHomeViewed(); }, [track]);
  useEffect(() => { if (search.section) setHomeSection(section); }, [section, search.section]);
  useEffect(() => { if (roleTarget) void nav({ to: roleTarget, replace: true }); }, [roleTarget, nav]);
  if (roleTarget || !ready || !locReady) return <div className="grid min-h-screen place-items-center bg-background"><div className="text-center"><div className="text-3xl font-bold">Kartogo</div><p className="mt-2 text-sm text-muted-foreground">Loading your store…</p></div></div>;
  return <div className="min-h-screen bg-background pb-28">
    <AutoLocationGate />
    <div className="mx-auto max-w-2xl px-4 lg:max-w-7xl lg:px-8">
      <SectionBar value={section} onChange={next => { setHomeSection(next); void nav({ to: "/", search: {}, replace: true }); }} />
    </div>
    <SectionTop section={section} />
    <main className="mx-auto max-w-2xl px-4 lg:max-w-7xl lg:px-8" key={section}>
      {section === "shop" ? <ShopHome view={view} /> : section === "food" ? <FoodExperience embedded view={view} /> : section === "rides" ? view ? <RidesViews view={view} /> : <RidesExperience embedded /> : section === "health" ? <HealthHome view={view} /> : section === "beauty" ? <BeautyHome view={view} /> : section === "home" ? <ServicesHome view={view} /> : <EventsHome view={view} />}
    </main>
  </div>;
}
