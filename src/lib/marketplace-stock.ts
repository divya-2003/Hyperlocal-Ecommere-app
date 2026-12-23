/** An uncounted product is unavailable for ordering, never an unlimited stock allowance. */
export function listingStockLimit(stock:number|null|undefined,maxPerOrder:number):number {
  if(stock==null || !Number.isFinite(stock) || stock<=0) return 0;
  return Math.min(Math.floor(stock),maxPerOrder);
}
