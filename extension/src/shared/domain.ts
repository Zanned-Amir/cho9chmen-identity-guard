/** Hostname without "www.", lowercase; null for non-web URLs. */
export function hostnameOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** domain equals or is a subdomain of one of the given domains. */
export function matchesDomain(domain: string, domains: string[]): boolean {
  return domains.some((d) => domain === d || domain.endsWith(`.${d}`));
}
