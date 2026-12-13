import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listMpCategoriesFn } from "@/lib/marketplace.functions";
import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useCatalog } from "@/lib/store";
import { catalogProductInShop, type HomeSection } from "@/lib/home-sections";

const TYPE_MS = 70;
const ERASE_MS = 35;
const HOLD_MS = 1400;

/** A fixed "Search for" prefix followed by a live-catalog name typed out inside double quotes. */
export function SearchPrompt({ section, placeholder }: { section: Exclude<HomeSection, "rides">; placeholder: string }) {
  const { products } = useCatalog();
  const categories = useQuery({ queryKey: ["mp-cats"], queryFn: () => listMpCategoriesFn(), staleTime: 300_000 });
  const choices = useMemo(() => {
    const names = section === "shop" ? products.filter(p => p.stock > 0 && catalogProductInShop(p, categories.data?.categories ?? [])).map(p => p.name) : [];
    const unique = [...new Set(names)].slice(0, 8);
    return unique.length ? unique : placeholder.replace(/^Search /, "").split(/, | & /);
  }, [products, section, placeholder, categories.data]);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(0);
  const [erasing, setErasing] = useState(false);
  // Visitors who prefer reduced motion get one full suggestion with no typing.
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setAnimate(!motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);
  const word = choices[index % choices.length] ?? "products";
  useEffect(() => {
    if (!animate) return;
    let delay = erasing ? ERASE_MS : TYPE_MS;
    if (!erasing && shown >= word.length) delay = HOLD_MS;
    const timer = window.setTimeout(() => {
      if (!erasing && shown < word.length) setShown(shown + 1);
      else if (!erasing) setErasing(true);
      else if (shown > 0) setShown(shown - 1);
      else { setErasing(false); setIndex(i => (i + 1) % choices.length); }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [animate, erasing, shown, word, choices.length]);
  const text = animate ? word.slice(0, shown) : word;
  return <div className="search-prompt flex min-h-11 min-w-0 flex-1 items-center rounded-lg border border-primary/20 bg-secondary transition-colors hover:border-primary/50 focus-within:ring-2 focus-within:ring-ring">
    <Link to={section === "food" ? "/food" : "/search"} search={section === "food" ? {} : { q: "", section }} aria-label={`Search ${section === "home" ? "home services" : section}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 px-3 text-sm">
      <Search className="mr-0.5 h-4 w-4 shrink-0 text-primary" />
      <span className="shrink-0 text-muted-foreground">Search for</span>
      <span className="flex min-w-0 flex-1 items-center font-semibold text-primary" aria-hidden="true" data-search-suggestion=""><span className="shrink-0">&ldquo;</span><span className="min-w-0 truncate">{text}{animate && <span className="search-caret" />}</span><span className="shrink-0">&rdquo;</span></span>
    </Link>
  </div>;
}
