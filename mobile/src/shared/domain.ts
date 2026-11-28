export function hostnameOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

export const matchesDomain = (domain: string, domains: string[]) =>
  domains.some((d) => domain === d || domain.endsWith(`.${d}`));

/** Accepts "betbank.example/login" or a full URL; returns an http(s) URL or null. */
export function normaliseUrl(input: string): string | null {
  const trimmed = input.trim();
  const found = trimmed.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? trimmed;
  const withScheme = /^https?:\/\//i.test(found) ? found : `https://${found}`;
  return hostnameOf(withScheme) ? withScheme : null;
}
