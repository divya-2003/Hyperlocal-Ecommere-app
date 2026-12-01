import { useCallback, useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ShoppingBasket, Shirt, Smartphone, UtensilsCrossed, Stethoscope, Sparkles, Wrench, Bike, Store } from "lucide-react";
import kartogoWordmark from "@/assets/kartogo-wordmark-transparent.png.asset.json";
import { isPortalPath, portalHomeTarget } from "@/lib/portal-mode";

/**
 * Opening sequence, shown once per browser session while the app boots
 * (auth restore + role detection happen behind it):
 *   1. the navy Kartogo brand splash with the wordmark,
 *   2. a clean white intro that shows Kartogo's services one by one in the
 *      centre of the screen (customers only — portals skip it),
 *   3. a fade into the home screen.
 * Role redirection itself lives in the routes — the splash only holds the
 * first paint so users never see the customer home flash before redirecting.
 */

type Service = { icon: LucideIcon; title: string; note: string; tile: string };

const SERVICES: Service[] = [
  { icon: ShoppingBasket, title: "Groceries", note: "Fresh groceries & daily essentials", tile: "bg-leaf text-leaf-foreground" },
  { icon: Shirt, title: "Fashion", note: "Clothes, footwear & accessories", tile: "bg-sec-beauty text-sec-dark-fg" },
  { icon: Smartphone, title: "Electronics", note: "Mobiles, earbuds & gadgets", tile: "bg-sec-home text-sec-dark-fg" },
  { icon: UtensilsCrossed, title: "Restaurants", note: "Hot meals from local kitchens", tile: "bg-sec-food text-sec-light-fg" },
  { icon: Stethoscope, title: "Health", note: "Doctors, clinics & lab tests", tile: "bg-sec-health text-sec-dark-fg" },
  { icon: Sparkles, title: "Beauty", note: "Salon, spa & makeup services", tile: "bg-sec-events text-sec-dark-fg" },
  { icon: Wrench, title: "Home services", note: "AC repair, plumbing & cleaning", tile: "bg-saffron text-saffron-foreground" },
  { icon: Bike, title: "Rides", note: "Bike and auto rides around town", tile: "bg-sec-rides text-sec-dark-fg" },
  { icon: Store, title: "And much more", note: "Furniture, events & local stores", tile: "bg-sec-shop text-sec-dark-fg" },
];

const BRAND_MS = 1800;     // navy wordmark splash
const BRAND_FADE_MS = 450; // navy → white crossfade
const STEP_MS = 560;       // time each service stays on screen
const OUT_MS = 500;        // white intro → home fade

type Phase = "brand" | "intro" | "out" | "gone";

/** When this app run's opening sequence began (null = not started yet). */
let sequenceStartedAt: number | null = null;

export function SplashScreen() {
  const [phase, setPhase] = useState<Phase>("brand");
  const [withIntro, setWithIntro] = useState(false);
  const [step, setStep] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  const finish = useCallback(() => {
    clearTimers();
    setPhase("out");
    timers.current.push(setTimeout(() => setPhase("gone"), OUT_MS));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Remounts in the same app run (dev double effects) resume the sequence
    // from where it is; only a new app run in this session skips it.
    if (sequenceStartedAt === null) {
      if (sessionStorage.getItem("qk_splash_shown")) { setPhase("gone"); return; }
      sessionStorage.setItem("qk_splash_shown", "1");
      sequenceStartedAt = Date.now();
    }
    const elapsed = Date.now() - sequenceStartedAt;
    const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, Math.max(0, ms - elapsed))); };

    // Partners and admins open straight into their portal, and visitors who
    // prefer reduced motion get the brand splash only — no moving intro.
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const portal = isPortalPath(window.location.pathname) || !!portalHomeTarget();
    const intro = !reducedMotion && !portal;
    setWithIntro(intro);

    if (!intro) {
      later(() => setPhase("out"), BRAND_MS);
      later(() => setPhase("gone"), BRAND_MS + OUT_MS);
      return clearTimers;
    }

    later(() => setPhase("intro"), BRAND_MS);
    SERVICES.forEach((_, i) => {
      if (i > 0) later(() => setStep(cur => Math.max(cur, i)), BRAND_MS + BRAND_FADE_MS + i * STEP_MS);
    });
    const introEnd = BRAND_MS + BRAND_FADE_MS + SERVICES.length * STEP_MS + 250;
    later(() => setPhase("out"), introEnd);
    later(() => setPhase("gone"), introEnd + OUT_MS);
    return clearTimers;
  }, []);

  if (phase === "gone") return null;

  const service = SERVICES[step] ?? SERVICES[0]!;
  const Icon = service.icon;
  const showIntroLayer = withIntro;

  return (
    <div
      data-testid="opening-sequence"
      className={`fixed inset-0 z-[100] transition-opacity ease-out ${phase === "out" ? "pointer-events-none opacity-0" : "opacity-100"}`}
      style={{ transitionDuration: `${OUT_MS}ms` }}
    >
      {/* 2. White service intro (sits under the brand splash until it fades) */}
      {showIntroLayer && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-card px-6 text-center">
          <div aria-hidden="true" className="flex flex-col items-center">
            <div key={step} className="relative animate-intro-icon">
              <div className={`relative grid h-24 w-24 place-items-center overflow-hidden rounded-[28px] shadow-pop ${service.tile}`}>
                <Icon className="h-12 w-12" strokeWidth={1.75} />
                <span className="intro-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/2" />
              </div>
            </div>
            <div key={`t-${step}`} className="mt-8 animate-intro-text">
              <div className="font-display text-xl font-extrabold tracking-tight text-foreground">{service.title}</div>
              <div className="mt-1 text-sm font-semibold text-muted-foreground">{service.note}</div>
            </div>
          </div>

          <p className="mt-10 max-w-xs text-base font-semibold leading-snug text-muted-foreground/80">
            Shop groceries, fashion, electronics, food, rides and more — all in one app
          </p>

          <div aria-hidden="true" className="mt-6 flex items-center gap-1.5">
            {SERVICES.map((s, i) => (
              <span key={s.title} className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? "w-5 bg-foreground/70" : "w-1.5 bg-foreground/15"}`} />
            ))}
          </div>

          {phase === "intro" && (
            <button
              type="button"
              onClick={finish}
              className="absolute right-4 top-4 rounded-full bg-secondary px-4 py-1.5 text-sm font-bold text-secondary-foreground"
            >
              Skip
            </button>
          )}
        </div>
      )}

      {/* 1. Navy brand splash */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 grid place-items-center bg-brand-navy transition-opacity ${
          phase === "brand" ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        style={{ transitionDuration: `${BRAND_FADE_MS}ms` }}
      >
        <div className="flex flex-col items-center px-6 text-center">
          <img src={kartogoWordmark.url} alt="Kartogo" className="h-auto w-full max-w-[320px] animate-splash-pop object-contain sm:max-w-[390px]" />
          <div className="mt-3 animate-splash-rise text-sm font-semibold text-brand-on-navy/80 [animation-delay:120ms]">
            Everything You Need, Delivered Fast
          </div>
        </div>
      </div>
    </div>
  );
}
