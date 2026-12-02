/** Legacy or another account's cached location must never become a selection. */
export function ownsSelectedLocation(cachedOwner: string | null, currentOwner: string): boolean {
  return cachedOwner !== null && cachedOwner === currentOwner;
}

/** Only the account restored at app opening can receive automatic GPS selection. */
export function shouldAutoDetectLocation(phone: string | null, restoredPhone: string | null): boolean {
  return phone !== null && restoredPhone !== null && phone === restoredPhone;
}