import { useSyncExternalStore } from "react";
import type { HomeSection } from "./home-sections";

// The section chosen in the global Section bar. One shared value so Home, the
// section top bar and the section bottom bar always agree.
const KEY = "qk_home_section";
const ALL: HomeSection[] = ["shop", "food", "health", "rides", "beauty", "home", "events"];
let current: HomeSection | null = null;
const listeners = new Set<() => void>();

function read(): HomeSection {
  if (current) return current;
  let saved: string | null = null;
  try { saved = sessionStorage.getItem(KEY); } catch { /* unavailable */ }
  current = ALL.includes(saved as HomeSection) ? (saved as HomeSection) : "shop";
  return current;
}

export function setHomeSection(next: HomeSection) {
  current = next;
  try { sessionStorage.setItem(KEY, next); } catch { /* unavailable */ }
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useHomeSection(): HomeSection {
  return useSyncExternalStore(subscribe, read, () => "shop");
}
