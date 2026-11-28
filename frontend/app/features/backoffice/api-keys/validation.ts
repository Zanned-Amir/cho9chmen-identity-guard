/**
 * Accepts a plain IPv4 or IPv6 address, nothing else.
 *
 * Deliberately not CIDR: ApiKeyGuard compares the caller's address to the
 * allowlist with an exact string match, so a range would silently never
 * match and the key would be refused from everywhere. Rejecting it here
 * is kinder than accepting a value that cannot work.
 */
export function validateIpAddress(entry: string): string | null {
  if (entry.includes("/")) {
    return "Les plages (CIDR) ne sont pas gérées : indiquez chaque adresse.";
  }

  const ipv4 =
    /^(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)){3}$/;
  if (ipv4.test(entry)) return null;

  // Loose IPv6: hex groups and colons, optionally compressed. Precise
  // enough to catch a typo, and the server validates again with @IsIP.
  const ipv6 = /^[0-9a-fA-F:]+$/;
  if (entry.includes(":") && ipv6.test(entry)) return null;

  return `« ${entry} » n'est pas une adresse IP valide.`;
}
