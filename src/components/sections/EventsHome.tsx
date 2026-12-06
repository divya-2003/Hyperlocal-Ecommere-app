import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { useMyBookings, BookingCard } from "@/components/marketplace/BookingsList";
import { useAuth } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { useSectionDiscovery } from "./use-discovery";
import { CategoryLinks, Heading, EmptyDiscovery, DiscoveryStatus, ServiceListing, ProviderListing } from "./DiscoveryParts";
function EventCalendar() {
  const { customerToken } = useAuth(); const { rows, isLoading } = useMyBookings(); const [date, setDate] = useState("");
  const bookings = rows.filter(b => (b.transaction_type === "EVENT_BOOKING" || b.transaction_type === "QUOTE_REQUEST") && (!date || b.booking_date === date));
  return <section className="space-y-6 py-7"><Heading title="Your event calendar" note="Dates for your event-service bookings." /><label className="flex max-w-sm items-center gap-3 text-sm font-semibold"><CalendarDays className="h-5 w-5 text-primary" /><input type="date" aria-label="Filter event bookings by date" value={date} onChange={e => setDate(e.target.value)} className="min-h-11 rounded-lg border border-border bg-card px-3" /></label>{date && <Button variant="ghost" onClick={() => setDate("")}>All dates</Button>}{!customerToken ? <EmptyDiscovery title="Sign in to see your event bookings" note="Your booked services and dates will appear here." /> : isLoading ? <p>Loading bookings…</p> : bookings.length ? <div className="grid gap-4 md:grid-cols-2">{bookings.map(b => <BookingCard key={b.id} b={b} />)}</div> : <EmptyDiscovery title="No event bookings on this date" />}</section>;
}
export function EventsHome({ view }: { view?: string }) {
  const data = useSectionDiscovery("events"); const cover = data.categories.find(c => c.slug === "event-venues" && c.image_url) ?? data.categories.find(c => c.image_url);
  if (view === "calendar") return <EventCalendar />;
  return <div className="space-y-9 py-6 sm:py-8">{!view && <figure className="relative min-h-56 overflow-hidden bg-secondary sm:min-h-72">{cover?.image_url && <img src={cover.image_url} alt={cover.name} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />}<div className="image-scrim absolute inset-0" /><figcaption className="relative max-w-xl px-6 py-10 text-image-foreground sm:px-10"><p className="text-xs font-bold uppercase">Kartogo Events</p><h1 className="mt-3 text-3xl font-bold sm:text-4xl">Make it an occasion.</h1><p className="mt-3 max-w-xs text-sm">Venues, photography, catering and everything for your next celebration.</p>{cover && <Link to="/explore/$slug" params={{ slug: cover.slug }} className="mt-6 inline-flex items-center gap-2 border-b border-current pb-1 text-sm font-semibold">Find your venue<ArrowUpRight className="h-4 w-4" /></Link>}</figcaption></figure>}
    <section><Heading title={view === "categories" ? "Event categories" : "Plan your celebration"} /><CategoryLinks categories={data.categories} section="events" photographic /></section><DiscoveryStatus {...data} />
    <section><Heading title="Event packages & services" note="Book providers for your occasion or request a custom quote." /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.listings.map(l => <ServiceListing key={l.id} l={l} kind="events" />)}</div>{!data.loading && !data.listings.length && <EmptyDiscovery title="No event services listed yet" />}</section>
    {!view && <section><Heading title="Event partners" /><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.partners.map(p => <ProviderListing key={p.id} p={p} kind="events" />)}</div></section>}
  </div>;
}
