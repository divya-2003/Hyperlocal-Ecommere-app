import { Link, useRouterState } from "@tanstack/react-router";
import { Home, LayoutGrid, ShoppingCart, Tag, ClipboardList, Compass, Utensils, Stethoscope, FlaskConical, CalendarDays, UserRound, Car, Activity, Bookmark, Sparkles, Users } from "lucide-react";
import { useCart } from "@/lib/store";
import { isPortalPath } from "@/lib/portal-mode";
import { SECTION_NAV, activeNavKey, type NavIcon } from "@/lib/section-nav";
import { setHomeSection } from "@/lib/section-state";
import { useCurrentSection } from "@/components/sections/use-section";
import { useFoodBasket, foodBasketCount } from "@/lib/food-basket";

/** Pages without the bottom bar: payment steps, sign-in, and partner/admin portals. */
const NO_BOTTOM_NAV = ["/checkout", "/topup", "/login", "/delivery-request"];
export function showsBottomNav(path: string): boolean {
  if (isPortalPath(path)) return false;
  return !NO_BOTTOM_NAV.some(p => path === p || path.startsWith(`${p}/`));
}

/** Rendered once for the whole app; decides per page whether the bar shows. */
export function GlobalBottomNav() {
  const path = useRouterState({ select: s => s.location.pathname });
  return showsBottomNav(path) ? <BottomNav /> : null;
}

const ICONS: Record<NavIcon, typeof Home> = { home: Home, grid: LayoutGrid, cart: ShoppingCart, tag: Tag, orders: ClipboardList, compass: Compass, utensils: Utensils, stethoscope: Stethoscope, flask: FlaskConical, calendar: CalendarDays, user: UserRound, car: Car, activity: Activity, bookmark: Bookmark, sparkles: Sparkles, users: Users };
export function BottomNav() {
  const location = useRouterState({ select: s => s.location }); const section = useCurrentSection();
  const { count: shopCount } = useCart(); const foodCount = foodBasketCount(useFoodBasket());
  const active = activeNavKey(section, location.pathname, location.search as Record<string, unknown>);
  return <nav aria-label={`${section} navigation`} data-bottom-nav="" data-section-nav={section} className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
    <div className="mx-auto grid max-w-7xl grid-cols-5 gap-1 px-2 py-2 sm:gap-2 lg:px-8">
      {SECTION_NAV[section].map(item => { const Icon = ICONS[item.icon]; const count = item.key === "cart" ? section === "food" ? foodCount : shopCount : 0;
        return <Link key={item.key} to={item.to} search={item.to === "/" ? { section, view: item.view } : item.search ?? {}} activeOptions={{ exact: true, includeSearch: true, explicitUndefined: true }} onClick={() => setHomeSection(section)} activeProps={{ "aria-current": active === item.key ? "page" : "false" }} inactiveProps={{ "aria-current": active === item.key ? "page" : "false" }} className={`relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-center text-[10px] font-semibold transition-colors sm:text-xs lg:flex-row lg:gap-2 ${active === item.key ? "bg-primary/8 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
          <span className="relative"><Icon className="h-5 w-5" />{count > 0 && <span className="absolute -right-3 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">{count > 99 ? "99+" : count}</span>}</span><span className="max-w-full">{item.label}</span>
        </Link>;
      })}
    </div>
  </nav>;
}
