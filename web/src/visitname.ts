const CARD = /\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i;
/** The postcard in /@name/<card>, or null. */
export const visitCard = (path: string): string | null => CARD.exec(path)?.[1].toLowerCase() ?? null;
/** Whose map an address asks for: the username in /@name, '' when it cannot be one, null when it is not a visit. */
export function visitName(path: string): string | null {
  const m = /^\/(?:@|%40)(.*?)\/?$/i.exec(path.replace(CARD, ''));
  if (!m) return null;
  const name = m[1].toLowerCase();
  return /^[a-z0-9_]{3,20}$/.test(name) ? name : '';
}
