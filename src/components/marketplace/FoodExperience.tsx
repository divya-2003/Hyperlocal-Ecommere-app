import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Clock, Minus, Plus, X, ShoppingBag, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTop } from "@/components/marketplace/Cards";
import { AddressField } from "@/components/marketplace/AddressField";
import { useFoodBasket, setFoodBasket, type BasketLine } from "@/lib/food-basket";
import { SectionTop } from "@/components/sections/SectionTop";
import { Heading } from "@/components/sections/DiscoveryParts";
import { useAuth } from "@/lib/store";
import { formatINR } from "@/lib/data";
import { KITCHENS, FOOD_DELIVERY_FEE, dishUnitPrice, type Dish, type Kitchen } from "@/lib/food";
import { createFoodOrderFn } from "@/lib/service-orders.functions";
import { listFoodMenusFn } from "@/lib/food-menu.functions";

// Kitchen staff edit dishes from the kitchen portal; the static list is only
// shown for the first moment before the live menu arrives.
function useFoodMenus() {
  const query = useQuery({
    queryKey: ["food-menus"],
    queryFn: async () => (await listFoodMenusFn()).kitchens as Kitchen[],
    staleTime: 60_000,
  });
  return { menus: query.data ?? [], loading: query.isLoading, error: query.isError, retry: query.refetch };
}



type Line = { key: string; dish: Dish; qty: number; addons: string[] };

function VegMark({ veg }: { veg: boolean }) {
  return <span aria-label={veg ? "Veg" : "Non-veg"} className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border-2 ${veg ? "border-leaf" : "border-destructive"}`}><span className={`h-1.5 w-1.5 rounded-full ${veg ? "bg-leaf" : "bg-destructive"}`} /></span>;
}

export function FoodExperience({ embedded = false, initialQ = "", initialKitchen, initialCart = false, view }: { embedded?: boolean; initialQ?: string; initialKitchen?: string; initialCart?: boolean; view?: string }) {
  const { customerToken } = useAuth();
  const nav = useNavigate();
  const { menus, loading: menusLoading, error: menusError, retry: retryMenus } = useFoodMenus();
  const [kitchenId, setKitchenId] = useState<string | null>(initialKitchen ?? null);
  const kitchen = useMemo(() => menus.find(k => k.id === kitchenId) ?? null, [menus, kitchenId]);
  const [vegOnly, setVegOnly] = useState(false);
  const [q, setQ] = useState(initialQ);
  const basket = useFoodBasket();
  const lines = basket.lines;
  const setLines = (update: BasketLine[] | ((prev: BasketLine[]) => BasketLine[])) => {
    setFoodBasket({ kitchenId: kitchenId ?? basket.kitchenId, lines: typeof update === "function" ? update(lines) : update });
  };
  useEffect(() => { setQ(initialQ); }, [initialQ]);
  useEffect(() => {
    if (initialCart && basket.kitchenId) { setKitchenId(basket.kitchenId); setCheckout(false); }
  }, [initialCart, basket.kitchenId]);
  const [custom, setCustom] = useState<{ dish: Dish; addons: string[] } | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [address, setAddress] = useState<{ line: string; landmark?: string }>({ line: "" });
  const [busy, setBusy] = useState(false);
  const [dishQ, setDishQ] = useState("");
  const dishTerm = dishQ.trim().toLowerCase();
  const visibleDishes = (kitchen?.dishes ?? []).filter(d => (!vegOnly || d.veg) && (!dishTerm || `${d.name} ${d.desc ?? ""}`.toLowerCase().includes(dishTerm)));
  const onAddr = useCallback((v: { line: string; landmark?: string }) => setAddress(v), []);

  const kitchens = useMemo(() => menus.filter(k =>
    (!vegOnly || k.dishes.some(d => d.veg)) &&
    (!q || (k.name + k.cuisine + k.dishes.map(d => d.name).join(" ")).toLowerCase().includes(q.toLowerCase()))), [menus, vegOnly, q]);

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + dishUnitPrice(l.dish, l.addons) * l.qty, 0);

  // Guests can build a basket; login is asked when they go to checkout.
  const add = (dish: Dish, addons: string[]) => {
    const key = dish.id + ":" + [...addons].sort().join(",");
    setLines(ls => ls.find(l => l.key === key) ? ls.map(l => l.key === key ? { ...l, qty: Math.min(10, l.qty + 1) } : l) : [...ls, { key, dish, qty: 1, addons }]);
  };
  const qtyOf = (id: string) => lines.filter(l => l.dish.id === id).reduce((s, l) => s + l.qty, 0);
  const dec = (id: string) => setLines(ls => {
    const idx = ls.map(l => l.dish.id).lastIndexOf(id);
    if (idx < 0) return ls;
    return ls.flatMap((l, i) => i !== idx ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : []);
  });
  const openKitchen = (k: Kitchen) => {
    // From the Home tab, a restaurant opens as its own page so the Home
    // section cards never sit on top of a sub-page.
    if (embedded) { nav({ to: "/food", search: { kitchen: k.id } }); return; }
    if (lines.length && kitchen && kitchen.id !== k.id) { if (!confirm("Your basket has items from another kitchen. Clear it?")) return; setLines([]); }
    setKitchenId(k.id); setCheckout(false); setDishQ("");
  };

  const place = async () => {
    if (!customerToken) return;
    if (address.line.trim().length < 3) return void toast.error("Add a delivery address");
    setBusy(true);
    const r = await createFoodOrderFn({ data: { token: customerToken, address, items: lines.map(l => ({ dishId: l.dish.id, qty: l.qty, addons: l.addons })) } }).catch(() => null);
    setBusy(false);
    if (!r) return void toast.error("Network error, please try again");
    if (!r.ok) return void toast.error(r.error);
    toast.success(`Order ${r.code} placed`);
    setLines([]);
    nav({ to: "/orders", search: { tab: "bookings" } });
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      {!embedded && <PageTop title={kitchen ? kitchen.name : "Food"} />}
      <div className={embedded ? "py-6" : "mx-auto max-w-7xl px-4 py-6 lg:px-8"}>
        {!kitchen ? (
          <>
            <div className="mb-6 border-b border-border pb-6"><p className="text-xs font-bold uppercase text-primary">Kartogo Food</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">{initialCart ? "Your food basket" : view === "cuisines" ? "Find your favourite cuisine." : view === "offers" ? "Kitchen specials" : "What's on the menu today?"}</h1><p className="mt-3 text-sm text-muted-foreground">Meals and favourites from local kitchens.</p></div>
            {initialCart && !lines.length && <p className="mb-5 border-y border-border py-6 text-sm text-muted-foreground">Your food basket is empty. Choose a kitchen to start your order.</p>}
            {!embedded && <form onSubmit={e => { e.preventDefault(); void nav({ to: "/food", search: { q } }); }} className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"><Search className="h-4 w-4 shrink-0 text-muted-foreground" /><input aria-label="Search restaurants and dishes" value={q} onChange={e => setQ(e.target.value)} placeholder="Search restaurants, cuisines & dishes" className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none" /><Button variant="ghost" size="sm" type="submit">Search</Button></form>}
            {view === "cuisines" && <div className="mb-5 flex flex-wrap gap-2">{Array.from(new Set(menus.flatMap(k => k.cuisine.split("·").map(c => c.trim())))).map(c => <Button key={c} variant="outline" onClick={() => setQ(c)}>{c}</Button>)}<Button variant="ghost" onClick={() => setQ("")}>All</Button></div>}
            <div className="mt-4 flex gap-2">
              <Button size="natural" variant="ghost" onClick={() => setVegOnly(v => !v)} className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold ${vegOnly ? "border-leaf bg-leaf/10 text-leaf" : "border-border"}`}><VegMark veg /> Veg only</Button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(view === "offers" ? kitchens.filter(k => k.tag) : kitchens).map(k => (
                <Button size="natural" variant="ghost" key={k.id} onClick={() => openKitchen(k)} className="block w-full overflow-hidden rounded-lg border border-border bg-card text-left transition-shadow hover:shadow-pop">
                  <div className="relative">
                    <img src={k.image} alt={k.name} loading="lazy" className="aspect-[3/2] w-full object-cover" />
                    {k.tag && <span className="absolute left-3 top-3 rounded-md bg-accent px-2 py-1 text-[11px] font-extrabold text-accent-foreground">{k.tag}</span>}
                  </div>
                  <div className="flex items-start justify-between gap-2 p-4">
                    <div>
                      <div className="font-display text-lg font-extrabold">{k.name}</div>
                      <div className="text-sm text-muted-foreground">{k.cuisine}</div>
                      <div className="mt-1 flex items-center gap-2 text-xs">
                        {k.pureVeg && <span className="flex items-center gap-1 font-bold text-leaf"><VegMark veg />Pure veg</span>}
                        <span className="rounded-full bg-secondary px-2 py-0.5 font-bold">New</span>
                      </div>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-sm font-bold"><Clock className="h-4 w-4" />{k.eta} min</span>
                  </div>
                </Button>
              ))}
              {menusLoading && <p role="status" className="py-10 text-sm text-muted-foreground">Loading kitchens…</p>}
              {menusError && <div role="alert" className="py-8"><p className="text-sm text-muted-foreground">Kitchens couldn't be loaded.</p><Button variant="outline" className="mt-3" onClick={() => void retryMenus()}>Try again</Button></div>}
              {!menusLoading && !menusError && kitchens.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No kitchens match your search.</p>}
            </div>
          </>
        ) : initialCart && !checkout ? (
          <div className="mx-auto max-w-3xl space-y-4"><h1 className="text-2xl font-bold">Your food basket</h1><p className="text-sm text-muted-foreground">{kitchen.name}</p>{lines.map(l => <article key={l.key} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4"><div className="min-w-0"><h2 className="font-semibold">{l.dish.name}</h2><p className="mt-1 text-sm text-muted-foreground">{formatINR(dishUnitPrice(l.dish, l.addons))}</p></div><div className="flex items-center gap-3"><Button variant="outline" size="icon" aria-label="Decrease" onClick={() => dec(l.dish.id)}><Minus className="h-4 w-4" /></Button><b>{l.qty}</b><Button variant="outline" size="icon" aria-label="Increase" onClick={() => add(l.dish, l.addons)}><Plus className="h-4 w-4" /></Button></div></article>)}<Button variant="outline" onClick={() => void nav({ to: "/food", search: { kitchen: kitchen.id } })}>Add more dishes</Button></div>
        ) : checkout ? (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-2 font-bold">Your order</div>
              {lines.map(l => (
                <div key={l.key} className="flex justify-between py-1 text-sm">
                  <span className="flex items-center gap-2"><VegMark veg={l.dish.veg} />{l.qty} × {l.dish.name}{l.addons.length > 0 && <span className="text-xs text-muted-foreground">(+{l.addons.length} add-on)</span>}</span>
                  <span className="font-semibold">{formatINR(dishUnitPrice(l.dish, l.addons) * l.qty)}</span>
                </div>
              ))}
              <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm"><span>Delivery fee</span><span>{formatINR(FOOD_DELIVERY_FEE)}</span></div>
              <div className="flex justify-between font-display text-lg font-extrabold"><span>Total</span><span>{formatINR(subtotal + FOOD_DELIVERY_FEE)}</span></div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4"><div className="mb-2 font-bold">Delivery address</div><AddressField value={address} onChange={onAddr} /></div>
            <p className="text-xs text-muted-foreground">Pay on delivery · Arrives in about {kitchen.eta} minutes.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <figure className="relative overflow-hidden rounded-3xl border border-border bg-secondary shadow-pop">
              <img src={kitchen.image} alt={`${kitchen.name} food`} className="aspect-[16/9] w-full object-cover md:aspect-[21/9]" />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/80 to-transparent px-4 pb-3 pt-10 text-background">
                <div className="font-display text-xl font-extrabold">{kitchen.name}</div>
                <div className="text-sm opacity-90">{kitchen.cuisine}</div>
              </figcaption>
              {kitchen.tag && <span className="absolute left-3 top-3 rounded-md bg-accent px-2 py-1 text-[11px] font-extrabold text-accent-foreground">{kitchen.tag}</span>}
            </figure>
            <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-3 text-sm">
              <span className="text-muted-foreground">{kitchen.pureVeg ? "Pure veg kitchen" : "Veg & non-veg"}</span>
              <span className="flex items-center gap-1 font-bold"><Clock className="h-4 w-4" />{kitchen.eta} min</span>
            </div>
            {/* Search this restaurant's menu */}
            <div className="sticky top-0 z-20 bg-background py-2">
              <label className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-pop">
                <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
                <input type="text" inputMode="search" enterKeyHint="search" value={dishQ} onChange={e => setDishQ(e.target.value)} placeholder={`Search in ${kitchen.name}`} aria-label={`Search dishes in ${kitchen.name}`}
                  className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                {dishQ && <button type="button" aria-label="Clear search" onClick={() => setDishQ("")} className="shrink-0 text-muted-foreground"><X className="h-4 w-4" /></button>}
              </label>
            </div>
            {visibleDishes.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No dishes match "{dishQ}".</p>}
            {visibleDishes.map(d => {
              const n = qtyOf(d.id);
              return (
                <article key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-lg border border-border bg-card p-4 sm:flex">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2"><VegMark veg={d.veg} />{d.bestseller && <span className="text-[11px] font-extrabold text-accent">★ Bestseller</span>}</div>
                    <div className="mt-1 font-bold">{d.name}</div>
                    <div className="font-semibold">{formatINR(d.price)}</div>
                    <p className="mt-1 text-xs text-muted-foreground">{d.desc}</p>
                  </div>
                  {d.image && <img src={d.image} alt={d.name} loading="lazy" className="col-start-2 row-start-1 h-24 w-24 shrink-0 rounded-lg object-cover" />}
                  <div className="col-start-2 flex shrink-0 flex-col items-end justify-center gap-1">
                    {n === 0 ? (
                      <Button size="natural" variant="ghost" onClick={() => d.addons?.length ? setCustom({ dish: d, addons: [] }) : add(d, [])} className="rounded-lg border border-primary px-5 py-1.5 text-sm font-extrabold text-primary">ADD</Button>
                    ) : (
                      <div className="flex items-center gap-3 rounded-lg bg-primary px-2 py-1.5 text-primary-foreground">
                        <Button size="natural" variant="ghost" aria-label="Decrease" onClick={() => dec(d.id)}><Minus className="h-4 w-4" /></Button><b className="text-sm">{n}</b>
                        <Button size="natural" variant="ghost" aria-label="Increase" onClick={() => d.addons?.length ? setCustom({ dish: d, addons: [] }) : add(d, [])}><Plus className="h-4 w-4" /></Button>
                      </div>
                    )}
                    {d.addons?.length ? <span className="text-[10px] text-muted-foreground">Customisable</span> : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {custom && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40" onClick={() => setCustom(null)}>
          <div className="w-full max-w-2xl rounded-t-3xl bg-card p-5" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between"><div className="font-display text-lg font-extrabold">{custom.dish.name}</div><Button size="natural" variant="ghost" aria-label="Close" onClick={() => setCustom(null)}><X className="h-5 w-5" /></Button></div>
            <div className="mt-3 space-y-2">
              {(custom.dish.addons ?? []).map(a => (
                <label key={a.id} className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                  <span className="flex items-center gap-2"><input type="checkbox" checked={custom.addons.includes(a.id)} onChange={e => setCustom(c => c && ({ ...c, addons: e.target.checked ? [...c.addons, a.id] : c.addons.filter(x => x !== a.id) }))} />{a.name}</span>
                  <span>+{formatINR(a.price)}</span>
                </label>
              ))}
            </div>
            <Button size="natural" variant="ghost" onClick={() => { add(custom.dish, custom.addons); setCustom(null); }} className="mt-4 h-12 w-full rounded-xl bg-primary font-bold text-primary-foreground">Add item · {formatINR(dishUnitPrice(custom.dish, custom.addons))}</Button>
          </div>
        </div>
      )}

      {kitchen && count > 0 && (
        <div className={`above-bnav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 p-3 backdrop-blur`}>
          <div className="mx-auto flex max-w-2xl gap-2">
            {checkout && <Button size="natural" variant="ghost" onClick={() => setCheckout(false)} className="h-12 flex-1 rounded-xl border border-border font-bold">Edit</Button>}
            <Button size="natural" variant="ghost" disabled={busy} onClick={() => {
              if (!customerToken) { toast("Please login to order"); nav({ to: "/login", search: { redirect: kitchen ? `/food?kitchen=${kitchen.id}` : "/food" } }); return; }
              if (checkout) void place(); else setCheckout(true);
            }} className="flex h-12 flex-[2] items-center justify-between rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50">
              <span className="flex items-center gap-2"><ShoppingBag className="h-4 w-4" />{count} item{count > 1 ? "s" : ""} · {formatINR(subtotal + (checkout ? FOOD_DELIVERY_FEE : 0))}</span>
              <span>{busy ? "Placing…" : !customerToken ? "Login / Sign up" : checkout ? "Place order" : "Checkout"}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
