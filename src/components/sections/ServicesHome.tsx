import { useSectionDiscovery } from "./use-discovery";
import { CategoryLinks, Heading, EmptyDiscovery, DiscoveryStatus, ServiceListing, ProviderListing } from "./DiscoveryParts";
export function ServicesHome({ view }: { view?: string }) {
  const data = useSectionDiscovery("home");
  return <div className="space-y-9 py-6 sm:py-8"><div className="grid gap-5 border-b border-border pb-7 md:grid-cols-[1fr_auto]"><div><p className="mb-3 text-xs font-bold uppercase text-primary">Kartogo Home Services</p><h1 className="text-3xl font-bold sm:text-4xl">{view === "providers" ? "Professionals for your home." : view === "categories" ? "What does your home need?" : "A well-kept home. Less effort."}</h1><p className="mt-3 text-sm text-muted-foreground">Cleaning, maintenance and repairs from local service providers.</p></div></div>
    {view !== "providers" && <CategoryLinks categories={data.categories} section="home" photographic />}
    <DiscoveryStatus {...data} />
    {view !== "providers" && <section><Heading title="Services for your home" /><div className="grid gap-4 md:grid-cols-2">{data.listings.map(l => <ServiceListing key={l.id} l={l} kind="home" />)}</div>{!data.loading && !data.listings.length && <EmptyDiscovery title="No services listed yet" />}</section>}
    {view !== "categories" && <section><Heading title="Local service professionals" /><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.partners.map(p => <ProviderListing key={p.id} p={p} kind="home" />)}</div>{!data.loading && !data.partners.length && <EmptyDiscovery title="No providers listed yet" />}</section>}
  </div>;
}
