import { Link } from "@tanstack/react-router";
import { Stethoscope, FlaskConical, Hospital, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSectionDiscovery } from "./use-discovery";
import { CategoryLinks, Heading, EmptyDiscovery, DiscoveryStatus, ServiceListing, ProviderListing } from "./DiscoveryParts";
export function HealthHome({ view }: { view?: string }) {
  const data = useSectionDiscovery("health");
  const slug = view === "doctors" ? "doctor-appointments" : view === "labs" ? "lab-tests" : undefined;
  const listings = data.listings.filter(l => !slug || l.category_slug === slug);
  const providers = data.partners.filter(p => !slug || p.category_slugs.includes(slug));
  return <div className="space-y-9 py-6 sm:py-8"><div className="border-b border-border pb-7"><div className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary"><Stethoscope className="h-5 w-5" />Kartogo Health</div><h1 className="max-w-2xl text-3xl font-bold sm:text-4xl">{view === "doctors" ? "Doctor appointments" : view === "labs" ? "Lab tests & diagnostics" : "Healthcare, closer to home."}</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Hospitals, consultations and diagnostic services in your neighbourhood.</p></div>
    <CategoryLinks categories={data.categories} section="health" />
    <DiscoveryStatus {...data} />
    {!data.loading && <section><Heading title={slug ? view === "doctors" ? "Doctors & consultations" : "Diagnostic services" : "Healthcare providers & services"} />{listings.length || providers.length ? <div className="grid gap-4 md:grid-cols-2">{providers.map(p => <ProviderListing key={p.id} p={p} kind="health" />)}{listings.map(l => <ServiceListing key={l.id} l={l} kind="health" />)}</div> : <EmptyDiscovery title={view === "doctors" ? "No doctors listed yet" : view === "labs" ? "No diagnostic services listed yet" : "No healthcare providers listed yet"} note="Appointments will appear here when local providers publish their services and availability." />}</section>}
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5"><div className="flex items-center gap-3"><Hospital className="h-5 w-5 text-primary" /><span className="text-sm font-semibold">Your appointments</span></div><Button asChild variant="outline"><Link to="/orders" search={{ tab: "bookings" }}>View bookings<ArrowRight className="h-4 w-4" /></Link></Button></div>
  </div>;
}
