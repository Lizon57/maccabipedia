// The `#` address of the page (T38).

/** The id an address (`#games-cup`) names, decoded; null for none or a malformed one (`#%`). */
export function hashId(hash: string): string | null {
  if (hash.length < 2) return null;
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
}
