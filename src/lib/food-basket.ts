import { useSyncExternalStore } from "react";
import type { Dish } from "./food";

// The food basket, kept for this app run so the Food "Cart" tab can reopen it.
// Prices here are only for display; the server re-reads them when ordering.
export type BasketLine = { key: string; dish: Dish; qty: number; addons: string[] };
export type FoodBasket = { kitchenId: string | null; lines: BasketLine[] };

const KEY = "qk_food_basket";
const EMPTY: FoodBasket = { kitchenId: null, lines: [] };
let state: FoodBasket | null = null;
const listeners = new Set<() => void>();

function read(): FoodBasket {
  if (state) return state;
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as FoodBasket | null;
    state = raw && Array.isArray(raw.lines) ? raw : EMPTY;
  } catch { state = EMPTY; }
  return state;
}

export function setFoodBasket(next: FoodBasket) {
  state = next.lines.length ? next : EMPTY;
  try { if (state.lines.length) sessionStorage.setItem(KEY, JSON.stringify(state)); else sessionStorage.removeItem(KEY); } catch { /* unavailable */ }
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useFoodBasket(): FoodBasket {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const foodBasketCount = (b: FoodBasket) => b.lines.reduce((s, l) => s + l.qty, 0);
