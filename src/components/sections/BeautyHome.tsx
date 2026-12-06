import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useSectionDiscovery } from "./use-discovery";
import { CategoryLinks, Heading, EmptyDiscovery, DiscoveryStatus, ServiceListing, ProviderListing } from "./DiscoveryParts";
export function BeautyHome({ view }: { view?: string }) {
  const data = useSectionDiscovery("beauty"); const cover = data.categories.find(c => c.slug === "salon" && c.image_url) ?? data.categories.find(c => c.image_url);
  return <div className="space-y-9 py-6 sm:py-8">{!view && <figure className="relative min-h-56 overflow-hidden bg-secondary sm:min-h-72">{cover?.image_url && <img src={cover.image_url} alt={cover.name} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />}<div className="image-scrim absolute inset-0" /><figcaption className="relative max-w-xl px-6 py-10 text-image-foreground sm:px-10"><p className="text-xs font-semibold uppercase">Kartogo Beauty</p><h1 className="mt-3 text-3xl font-bold sm:text-4xl">A little time for you.</h1><p className="mt-3 max-w-xs text-sm">Salons, spa rituals and beauty appointments near you.</p>{cover && <Link to="/explore/$slug" params={{ slug: cover.slug }} className="mt-6 inline-flex items-center gap-2 border-b border-current pb-1 text-sm font-semibold">Explore salons<ArrowUpRight className="h-4 w-4" /></Link>}</figcaption></figure>}
    {view !== "professionals" && <section><Heading title={view === "services" ? "Beauty services" : "Find your ritual"} /><CategoryLinks categories={data.categories} section="beauty" photographic /></section>}
    <DiscoveryStatus {...data} />
    {view !== "professionals" && <section><Heading title="Book your next appointment" /><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.listings.map(l => <ServiceListing key={l.id} l={l} kind="beauty" />)}</div>{!data.loading && !data.listings.length && <EmptyDiscovery title="No beauty services listed yet" />}</section>}
    {view !== "services" && <section><Heading title={view === "professionals" ? "Salons & professionals" : "Local salons & beauty providers"} /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.partners.map(p => <ProviderListing key={p.id} p={p} kind="beauty" />)}</div>{!data.loading && !data.partners.length && <EmptyDiscovery title="No professionals listed yet" />}</section>}
  </div>;
}
