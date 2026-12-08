import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Store, Ticket, Printer, Zap } from "lucide-react";
import { HomeMarketplace, ShopCategoryStrip } from "@/components/marketplace/HomeMarketplace";
import { ProductCard } from "@/components/ProductCard";
import { RecommendationRow } from "@/components/RecommendationRow";
import { Button } from "@/components/ui/button";
import { useCatalog, useCart, useLocation } from "@/lib/store";
import { useRecommendationBundle } from "@/hooks/use-recommendations";
import { listMpCategoriesFn } from "@/lib/marketplace.functions";
import { listPublicMarketsFn } from "@/lib/partners.functions";
import { catalogProductInShop } from "@/lib/home-sections";
import type { MpCategory } from "@/lib/marketplace";
import { isQuickProduct, locationHasQuick } from "@/lib/delivery-tier";
import { formatINR } from "@/lib/data";
import { COUPONS } from "@/lib/promo";
import { Heading } from "./DiscoveryParts";
import promo from "@/assets/promo-banner.jpg";
function Coupons() { return <section><Heading title="Coupons & offers" /><div className="grid gap-3 sm:grid-cols-3">{Object.entries(COUPONS).map(([code, c]) => <div key={code} className="flex items-center gap-4 rounded-lg border border-primary/20 bg-card p-4"><Ticket className="h-7 w-7 shrink-0 text-primary" /><div><p className="text-base font-bold">{c.type === "flat" ? formatINR(c.value) : `${c.value}%`} off</p><p className="mt-1 text-xs text-muted-foreground">Orders above {formatINR(c.minSubtotal)}</p><span className="mt-2 inline-block rounded border border-dashed border-primary/30 px-2 py-1 text-xs font-bold text-primary">{code}</span></div></div>)}</div></section>; }
export function ShopHome({ view }: { view?: string }) {
  const { products: allProducts } = useCatalog(); const { count, subtotal } = useCart(); const { location } = useLocation(); const { bundle } = useRecommendationBundle(8);
  const cats = useQuery({ queryKey: ["mp-cats"], queryFn: () => listMpCategoriesFn(), staleTime: 300_000 });
  const markets = useQuery({ queryKey: ["public-markets"], queryFn: () => listPublicMarketsFn(), staleTime: 60_000 });
  const products = allProducts.filter(p => catalogProductInShop(p, (cats.data?.categories ?? []) as MpCategory[]));
  const quick = locationHasQuick(location);
  const shown = new Set<string>(); const names = new Set<string>();
  const unique = products.filter(p => { if (shown.has(p.id) || names.has(p.name.trim().toLowerCase())) return false; shown.add(p.id); names.add(p.name.trim().toLowerCase()); return true; });
  const byId = new Map(unique.map(p => [p.id, p])); const displayed = new Set<string>();
  const pick = <T extends { productId: string }>(items: T[]) => { const rail: T[] = []; for (const r of items) { const p = byId.get(r.productId); if (!p || p.stock <= 0 || displayed.has(p.id)) continue; displayed.add(p.id); rail.push(r); if (rail.length === 8) break; } return rail; };
  const rails = [
    { title: "Frequently bought", items: pick([...bundle.replenishment, ...bundle.buyAgain]) },
    { title: "Recommended for you", items: pick(bundle.personalized) },
    { title: "Frequently bought together", items: pick(bundle.frequentlyBoughtTogether) },
    { title: "Popular near you", items: pick(bundle.popular) },
  ];
  const discounts = unique.filter(p => p.mrp && p.mrp > p.price);
  const rest = view === "offers" ? discounts : unique.filter(p => !displayed.has(p.id));
  return <div className="space-y-8 py-5 sm:py-7">
    {view !== "offers" && <><ShopCategoryStrip /><figure className="relative overflow-hidden bg-secondary"><img src={promo} alt="Groceries and everyday essentials" fetchPriority="high" className="h-48 w-full object-cover sm:h-60" /><figcaption className="absolute inset-y-0 left-0 flex w-3/5 flex-col justify-center px-5 sm:px-8"><p className="text-xs font-bold uppercase text-foreground">Kartogo Shop</p><h1 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">Everyday essentials.</h1><Link to="/categories" className="mt-5 flex items-center gap-2 text-sm font-bold text-foreground">Shop categories<ArrowRight className="h-4 w-4" /></Link></figcaption></figure><HomeMarketplace section="shop" hideNames={unique.map(p => p.name)} hideCategories /></>}
    <Coupons />
    {view !== "offers" && rails.map(r => <RecommendationRow key={r.title} title={r.title} items={r.items} quickBadgeFor={p => quick && isQuickProduct(p)} />)}
    <section><Heading title={view === "offers" ? "Special offers" : "More to explore"} note={view === "offers" ? "Current prices and savings from the catalogue." : undefined} /><div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">{rest.map(p => <ProductCard key={p.id} p={p} quickBadge={quick && isQuickProduct(p)} />)}</div>{!rest.length && <p className="py-8 text-sm text-muted-foreground">{view === "offers" ? "No discounted products are listed right now." : "No more products to show."}</p>}</section>
    {view !== "offers" && <section><Heading title="Nearby partner stores"><Button asChild variant="ghost" size="sm"><Link to="/categories">View all<ArrowRight className="h-4 w-4" /></Link></Button></Heading><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{markets.data?.map(m => <Link key={m.id} to="/market/$id" params={{ id: m.id }} className="flex gap-4 rounded-lg border border-border bg-card p-4"><Store className="h-9 w-9 shrink-0 rounded-lg bg-secondary p-2 text-primary" /><div className="min-w-0"><h3 className="font-semibold">{m.name}</h3><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.address}</p><p className="mt-2 text-xs font-semibold text-primary">{m.acceptingOrders ? `Ready in ~${m.prepMinutes} min` : "Currently paused"}</p></div></Link>)}</div>{markets.isError && <p className="text-sm text-muted-foreground">Stores couldn't be loaded.</p>}</section>}
    <Link to="/print" className="flex items-center gap-3 border-y border-border py-5 text-sm font-semibold"><Printer className="h-5 w-5 text-primary" />Kartogo Print Store<ArrowRight className="ml-auto h-4 w-4" /></Link>
    {count > 0 && <div className="above-bnav fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 py-3 backdrop-blur"><div className="mx-auto flex max-w-7xl items-center gap-3"><div className="min-w-0 flex-1"><p className="text-sm font-bold">{count} items · {formatINR(subtotal)}</p><p className="truncate text-xs text-muted-foreground">{subtotal >= 199 ? "Free delivery unlocked" : `${formatINR(199 - subtotal)} away from free delivery`}</p></div><Button asChild><Link to="/cart">View cart<ArrowRight className="h-4 w-4" /></Link></Button></div></div>}
  </div>;
}
