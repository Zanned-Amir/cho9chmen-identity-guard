import ipaddr from 'ipaddr.js';

/**
 * IP parsing and CIDR matching for the backoffice network gate.
 *
 * A thin wrapper over `ipaddr.js` — the same library Express itself uses
 * behind `trust proxy`, so the address handling here agrees with the
 * framework's. This module exists only to sand off three sharp edges the
 * library leaves exposed, each of which would otherwise be a bug in a
 * security check:
 *
 *  1. `parse` throws on anything malformed, and a gate that throws on bad
 *     input fails open or 500s instead of simply refusing.
 *  2. `match` throws when the two sides are different families, so
 *     checking an IPv4 client against an IPv6 range crashes rather than
 *     returning false.
 *  3. A zone index (`fe80::1%eth0`) — which a link-local client really
 *     can present — is a parse error, not a recognised address.
 */

export interface CidrRange {
  /** The original text, kept for log and error messages. */
  source: string;
  parsed: [ipaddr.IPv4 | ipaddr.IPv6, number];
}

/**
 * Canonical form of an address, or null if it isn't one.
 *
 * `ipaddr.process` unwraps the IPv4-mapped IPv6 form (`::ffff:203.0.113.4`,
 * which is how a dual-stack Node socket reports an IPv4 client) down to
 * plain IPv4 — without that, the same machine would match or miss
 * depending on how the server happened to bind its socket.
 */
export function normalizeIp(value: string): string | null {
  let candidate = value.trim().toLowerCase();
  if (!candidate) return null;

  // A zone index is meaningful to the host but not to an allowlist, and
  // ipaddr.js rejects the whole address if one is present.
  const zoneAt = candidate.indexOf('%');
  if (zoneAt !== -1) candidate = candidate.slice(0, zoneAt);

  try {
    return ipaddr.process(candidate).toString();
  } catch {
    return null;
  }
}

/**
 * Parses `203.0.113.4`, `203.0.113.0/24` or `2001:db8::/32`.
 *
 * A bare address is treated as a single host, so whoever maintains the
 * allowlist can write plain addresses without knowing CIDR notation.
 */
export function parseCidr(entry: string): CidrRange | null {
  const source = entry.trim();
  if (!source) return null;

  const addressPart = source.split('/')[0];

  // Two spellings ipaddr.js accepts that an allowlist must not.
  //
  // Leading zeros: it reads "01.2.3.4" as "1.2.3.4", but a leading zero
  // means octal to plenty of other tooling, so such an entry is far more
  // likely a typo than an intent.
  //
  // Short form: it reads "1.2.3" as the legacy "1.2.0.3" — so someone
  // who fat-fingers an octet off their office range gets a silently
  // different network than the one they meant to allow.
  if (addressPart.includes('.')) {
    const octets = addressPart.split('.');
    if (octets.length !== 4) return null;
    if (octets.some((octet) => /^0\d/.test(octet))) return null;
  }

  try {
    const parsed = source.includes('/')
      ? ipaddr.parseCIDR(source)
      : // A single address is a full-length prefix: /32 or /128.
        (() => {
          const address = ipaddr.process(source);
          const bits = address.kind() === 'ipv4' ? 32 : 128;
          return [address, bits] as [ipaddr.IPv4 | ipaddr.IPv6, number];
        })();

    return { source, parsed: toComparableRange(parsed) };
  } catch {
    return null;
  }
}

/**
 * Collapses an IPv4-mapped IPv6 range to its plain IPv4 equivalent.
 *
 * Client addresses are normalised to IPv4 by `normalizeIp`, so a range
 * written as `::ffff:203.0.113.0/120` would otherwise never match the
 * IPv4 clients it was clearly meant to cover. The first 96 bits are the
 * mapping prefix, so the IPv4 prefix length is what's left after them.
 */
function toComparableRange(
  range: [ipaddr.IPv4 | ipaddr.IPv6, number],
): [ipaddr.IPv4 | ipaddr.IPv6, number] {
  const [address, prefixLength] = range;

  if (address.kind() === 'ipv6') {
    const v6 = address as ipaddr.IPv6;
    if (v6.isIPv4MappedAddress() && prefixLength >= 96) {
      return [v6.toIPv4Address(), prefixLength - 96];
    }
  }

  return range;
}

/** True when `ip` falls inside `range`. A family mismatch is just false. */
export function ipInRange(ip: string, range: CidrRange): boolean {
  const normalized = normalizeIp(ip);
  if (!normalized) return false;

  try {
    return ipaddr.process(normalized).match(range.parsed);
  } catch {
    // Thrown when the address and the range are different families —
    // which is a legitimate "no", not an error worth propagating.
    return false;
  }
}
