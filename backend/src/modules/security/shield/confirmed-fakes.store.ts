/** In-memory copy of the confirmed fake domains, read by the rule engine on every check. */
let confirmed = new Map<string, { imitated_brand: string | null }>();
let version = 0;

export function setConfirmedFakeDomains(rows: { domain: string; imitated_brand: string | null }[]) {
  confirmed = new Map(rows.map((r) => [r.domain, { imitated_brand: r.imitated_brand }]));
  version += 1;
}

/** Exact domain or any subdomain of a confirmed fake. */
export function findConfirmedFakeDomain(domain: string) {
  for (const [fake, info] of confirmed) {
    if (domain === fake || domain.endsWith(`.${fake}`)) return { domain: fake, ...info };
  }
  return null;
}

/** Bumped on every change, so cached verdicts from before a confirmation are not reused. */
export const confirmedFakesVersion = () => version;
