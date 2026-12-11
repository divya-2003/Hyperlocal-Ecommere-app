import { Link } from "@tanstack/react-router";
import { ArrowLeft, Search, UserRound, Heart, Store, Wallet, MapPin, CircleHelp, CalendarDays, Stethoscope, Sparkles, Wrench, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocationPicker } from "@/components/LocationPicker";
import { useAuth, useWallet } from "@/lib/store";
import { formatINR } from "@/lib/data";
import { EDIT_PICKUP_EVENT, useRidePickupLabel } from "@/lib/ride-pickup";
import { useCurrentSection } from "./use-section";
import { SearchPrompt } from "./SearchPrompt";
import type { HomeSection } from "@/lib/home-sections";
type Props = { section?: HomeSection; title?: string; onBack?: () => void };
function Brand({ name: _name }: { name: string; icon?: typeof Search }) {
  return <div className="min-w-0 flex-1 sm:max-w-sm" data-top-location=""><LocationPicker /></div>;
}
function Cash() {
  const { user } = useAuth(); const { balance } = useWallet();
  const total = user ? balance : 0;
  return <Button asChild variant="ghost" size="sm" className="shrink-0 px-2 tabular-nums"><Link to={user ? "/wallet" : "/login"} search={user ? {} : { redirect: "/wallet" }} aria-label={`Kartogo Cash, ${formatINR(total)}`} title="Kartogo Cash"><Wallet className="h-4 w-4" /><span>{formatINR(total)}</span></Link></Button>;
}
function Back({ onBack }: { onBack?: () => void }) { return onBack ? <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back" className="shrink-0 rounded-lg"><ArrowLeft className="h-5 w-5" /></Button> : null; }
function Profile() { return <Button asChild variant="ghost" size="icon" className="shrink-0 rounded-full"><Link to="/menu" aria-label="Customer profile"><UserRound className="h-5 w-5" /></Link></Button>; }
const SearchLink = SearchPrompt;
function PageTitle({ title }: { title?: string }) { return title ? <div className="mx-auto max-w-7xl px-4 pb-3 text-sm font-semibold text-muted-foreground lg:px-8">{title}</div> : null; }
function ShopTop({ title, onBack }: Props) {
  const { user } = useAuth();
  return <header data-section-top="shop" className="section-top border-b border-border bg-card"><div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 lg:gap-5 lg:px-8"><Back onBack={onBack} /><Brand name="Shop" /><div className="ml-auto flex items-center gap-1 sm:gap-2"><Cash /><Button asChild variant="ghost" size="icon"><Link to={user ? "/wishlist" : "/login"} search={user ? {} : { redirect: "/wishlist" }} aria-label="Wishlist"><Heart className="h-5 w-5" /></Link></Button><Profile /></div></div><div className="mx-auto flex max-w-7xl items-center gap-2 px-4 pb-4 lg:px-8"><SearchLink section="shop" placeholder="Search products, categories & brands" /><Button asChild variant="outline" className="h-11 shrink-0 px-3"><Link to="/categories" search={{ view: "markets" }} aria-label="Partner stores" title="Partner stores"><Store className="h-4 w-4" /><span className="hidden sm:inline">Partner stores</span></Link></Button></div><PageTitle title={title} /></header>;
}
function FoodTop({ title, onBack }: Props) { return <header data-section-top="food" className="section-top border-b border-border bg-card"><div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 lg:px-8"><Back onBack={onBack} /><Brand name="Food" icon={Utensils} /><div className="ml-auto flex items-center gap-1"><Cash /><Profile /></div></div><div className="mx-auto grid max-w-7xl gap-3 px-4 pb-4  lg:px-8"><SearchLink section="food" placeholder="Search restaurants & dishes" /></div><PageTitle title={title} /></header>; }
function HealthTop({ title, onBack }: Props) { return <header data-section-top="health" className="section-top border-b-2 border-primary/20 bg-card"><div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 lg:px-8"><Back onBack={onBack} /><Brand name="Health" icon={Stethoscope} /><div className="ml-auto flex items-center gap-1"><Cash /><Profile /></div></div><div className="mx-auto grid max-w-7xl gap-3 px-4 pb-4  lg:px-8"><SearchLink section="health" placeholder="Doctors, hospitals, pharmacies & labs" /></div><PageTitle title={title} /></header>; }
function RidesTop({ title, onBack }: Props) {
  const pickup = useRidePickupLabel();
  return <header data-section-top="rides" className="section-top border-b border-border bg-card"><div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 lg:px-8"><Back onBack={onBack} /><div className="min-w-0 flex-1" data-top-location=""><Button variant="ghost" size="natural" className="flex min-h-11 w-full min-w-0 max-w-full items-center justify-start gap-2 overflow-hidden text-left" onClick={() => window.dispatchEvent(new Event(EDIT_PICKUP_EVENT))}><MapPin className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 truncate text-sm font-semibold">{pickup ?? "Choose your pickup"}</span></Button></div><div className="ml-auto flex shrink-0 items-center gap-1"><Cash /><Button asChild size="icon" variant="ghost"><Link to="/help" aria-label="Ride help"><CircleHelp className="h-5 w-5" /></Link></Button><Profile /></div></div><PageTitle title={title} /></header>;
}
function BeautyTop({ title, onBack }: Props) { return <header data-section-top="beauty" className="section-top border-b border-border bg-card"><div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-4 lg:px-8"><Back onBack={onBack} /><Brand name="Beauty" icon={Sparkles} /><div className="ml-auto flex items-center gap-1"><Cash /><Profile /></div></div><div className="mx-auto grid max-w-7xl gap-3 px-4 pb-4  lg:px-8"><SearchLink section="beauty" placeholder="Salons, professionals & beauty services" /></div><PageTitle title={title} /></header>; }
function ServicesTop({ title, onBack }: Props) { return <header data-section-top="home" className="section-top border-b border-border bg-card"><div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 lg:px-8"><Back onBack={onBack} /><Brand name="Home Services" icon={Wrench} /><div className="ml-auto flex items-center gap-1"><Cash /><Profile /></div></div><div className="mx-auto grid max-w-7xl gap-3 px-4 pb-4  lg:px-8"><SearchLink section="home" placeholder="Cleaning, repairs & home professionals" /></div><PageTitle title={title} /></header>; }
function EventsTop({ title, onBack }: Props) { return <header data-section-top="events" className="section-top border-b border-border bg-card"><div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 lg:px-8"><Back onBack={onBack} /><Brand name="Events" /><div className="ml-auto flex items-center gap-1"><Cash /><Button asChild variant="ghost" size="icon"><Link to="/" search={{ view: "calendar" }} aria-label="Event booking calendar"><CalendarDays className="h-5 w-5" /></Link></Button><Profile /></div></div><div className="mx-auto grid max-w-7xl gap-3 px-4 pb-4  lg:px-8"><SearchLink section="events" placeholder="Venues, event services & organisers" /></div><PageTitle title={title} /></header>; }
const TOPS = { shop: ShopTop, food: FoodTop, health: HealthTop, rides: RidesTop, beauty: BeautyTop, home: ServicesTop, events: EventsTop };
export function SectionTop(props: Props) { const current = useCurrentSection(); const Top = TOPS[props.section ?? current]; return <Top {...props} />; }
