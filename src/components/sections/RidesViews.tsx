import { Link, useNavigate } from "@tanstack/react-router";
import { MapPin, ArrowRight } from "lucide-react";
import { useLocation, useAuth } from "@/lib/store";
import { useMyServiceOrders } from "@/components/marketplace/BookingsList";
import { handRideDrop, type RidePlace } from "@/lib/ride-pickup";
import { formatINR } from "@/lib/data";
import { Heading, EmptyDiscovery } from "./DiscoveryParts";
import { Button } from "@/components/ui/button";
export function RidesViews({ view }: { view: string }) {
  const nav = useNavigate(); const { savedAddresses } = useLocation(); const { customerToken } = useAuth(); const { rows, isLoading } = useMyServiceOrders();
  const rides = rows.filter(r => r.kind === "RIDE");
  const choose = (p: RidePlace) => { handRideDrop(p); void nav({ to: "/" }); };
  if (view === "offers") return <div className="py-8"><Heading title="Ride offers" /><EmptyDiscovery title="No ride offers available" note="Your booking uses the existing upfront fare." /></div>;
  if (view === "saved") return <div className="space-y-5 py-8"><Heading title="Saved places" /><div className="grid gap-3 sm:grid-cols-2">{savedAddresses.map(p => <Button key={p.query} variant="outline" size="natural" className="flex min-h-20 items-center gap-3 p-4 text-left" onClick={() => p.lat != null && p.lng != null ? choose({ label: p.query, lat: p.lat, lng: p.lng }) : void nav({ to: "/rides", search: { drop: p.query } })}><MapPin className="h-5 w-5 shrink-0 text-primary" /><span className="min-w-0 flex-1"><span className="block font-semibold">{p.label ?? p.area}</span><span className="block text-xs text-muted-foreground">{p.query}</span></span><ArrowRight className="h-4 w-4 shrink-0" /></Button>)}</div>{!savedAddresses.length && <EmptyDiscovery title="No saved places yet" note="Addresses saved in your account appear here." />}</div>;
  return <div className="space-y-5 py-8"><Heading title="Ride activity" />{!customerToken ? <EmptyDiscovery title="Sign in to see your rides" /> : isLoading ? <p>Loading rides…</p> : !rides.length ? <EmptyDiscovery title="No rides yet" /> : <div className="grid gap-3 sm:grid-cols-2">{rides.map(r => <article key={r.id} className="rounded-lg border border-border bg-card p-4"><div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{r.title}</h3><span className="text-sm font-bold">{formatINR(r.amount)}</span></div><p className="mt-1 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString("en-IN")} · {r.status.replace(/_/g, " ")}</p><p className="mt-3 text-sm">{r.details["drop"]?.label ?? "Destination"}</p><Button asChild variant="ghost" size="sm" className="mt-3"><Link to="/orders" search={{ tab: "bookings" }}>View ride<ArrowRight className="h-4 w-4" /></Link></Button></article>)}</div>}</div>;
}
