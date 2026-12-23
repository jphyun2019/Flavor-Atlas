/** Whose map an address asks for: the username in /@name, '' when it cannot be one, null when it is not a visit. */
export function visitName(path: string): string | null {
  const m = /^\/(?:@|%40)(.*?)\/?$/i.exec(path);
  if (!m) return null;
  const name = m[1].toLowerCase();
  return /^[a-z0-9_]{3,20}$/.test(name) ? name : '';
}
