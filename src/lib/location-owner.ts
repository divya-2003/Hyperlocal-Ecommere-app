/** Legacy or another account's cached location must never become a selection. */
export function ownsSelectedLocation(cachedOwner: string | null, currentOwner: string): boolean {
  return cachedOwner !== null && cachedOwner === currentOwner;
}