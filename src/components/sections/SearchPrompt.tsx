import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listMpCategoriesFn } from "@/lib/marketplace.functions";
import { Link } from "@tanstack/react-router";
import { Pause, Play, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCatalog } from "@/lib/store";
import { catalogProductInShop, type HomeSection } from "@/lib/home-sections";

/** A fixed search prefix with motion confined to the live-catalog suggestion. */
export function SearchPrompt({ section, placeholder }: { section: Exclude<HomeSection, "rides">; placeholder: string }) {
  const { products } = useCatalog();
  const categories = useQuery({ queryKey: ["mp-cats"], queryFn: () => listMpCategoriesFn(), staleTime: 300_000 });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const choices = useMemo(() => {
    const names = section === "shop" ? products.filter(p => p.stock > 0 && catalogProductInShop(p, categories.data?.categories ?? [])).map(p => p.name) : [];
    return [...new Set(names)].slice(0, 8).length ? [...new Set(names)].slice(0, 8) : placeholder.replace(/^Search /, "").split(/, | & /);
  }, [products, section, placeholder, categories.data]);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const changed = () => { if (motion.matches) setPlaying(false); };
    motion.addEventListener("change", changed);
    return () => motion.removeEventListener("change", changed);
  }, []);
  useEffect(() => {
    if (!playing || choices.length < 2) return;
    const timer = window.setInterval(() => setIndex(i => (i + 1) % choices.length), 3000);
    return () => window.clearInterval(timer);
  }, [playing, choices.length]);
  return <div className="search-prompt flex min-h-11 min-w-0 flex-1 items-center rounded-lg border border-primary/20 bg-secondary transition-colors hover:border-primary/50 focus-within:ring-2 focus-within:ring-ring">
    <Link to={section === "food" ? "/food" : "/search"} search={section === "food" ? {} : { q: "", section }} aria-label={`Search ${section === "home" ? "home services" : section}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 text-sm">
      <Search className="h-4 w-4 shrink-0 text-primary" />
      <span className="shrink-0 text-muted-foreground">Search for</span>
      <span className="min-w-0 flex-1 overflow-hidden text-primary" aria-hidden="true" data-search-suggestion=""><span key={`${section}-${index}`} className={`block truncate font-semibold ${playing ? "search-slide" : ""}`}>{choices[index % choices.length] ?? "products"}</span></span>
    </Link>
    {choices.length > 1 && <Button variant="ghost" size="icon" className="mr-1 h-8 w-8 shrink-0 text-muted-foreground" aria-label={playing ? "Pause search suggestions" : "Play search suggestions"} title={playing ? "Pause search suggestions" : "Play search suggestions"} onClick={() => setPlaying(p => !p)}>{playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}</Button>}
  </div>;
}
