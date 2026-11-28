import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { readBooleanEnv } from '../utils/env.util';
import { ipInRange, normalizeIp, parseCidr, type CidrRange } from '../utils/ip.util';

/** Cookie the bypass grant travels in. httpOnly, so page scripts can't read it. */
export const BACKOFFICE_BYPASS_COOKIE = 'backoffice_ip_bypass';

/**
 * Restricts the backoffice to a known set of networks.
 *
 * The admin surface is the highest-value target in the app: it can read
 * every customer, refund every order and mint every role. Requiring it to
 * be reached from the office network means a stolen password alone is no
 * longer enough — the attacker also has to be on your wire.
 *
 * Two ways in:
 *
 *  1. The request comes from an address on the allowlist file.
 *  2. The request carries a valid bypass grant, issued by
 *     `mintBypassToken` after someone typed the shared bypass code. This
 *     is the "I'm working from home today" door.
 *
 * Off by default (`BACKOFFICE_IP_GUARD_ENABLED`), so nothing changes for
 * anyone until it's deliberately switched on.
 *
 * The allowlist file accepts either shape, and entries may be single
 * addresses or CIDR ranges, v4 or v6:
 *
 *   ["203.0.113.4", "198.51.100.0/24"]
 *   { "allow": ["203.0.113.4", "2001:db8::/32"] }
 */
@Injectable()
export class BackofficeIpAccessService implements OnModuleInit {
  private readonly logger = new Logger(BackofficeIpAccessService.name);

  private enabled = false;
  private trustProxyHeader = false;
  private ranges: CidrRange[] = [];
  private bypassCode: string | null = null;
  private bypassSecret = '';
  private bypassTtlMs = 8 * 60 * 60 * 1000;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    this.enabled = readBooleanEnv(
      this.configService,
      'BACKOFFICE_IP_GUARD_ENABLED',
      false,
    );

    if (!this.enabled) return;

    // Off by default and it must stay that way: X-Forwarded-For is
    // attacker-controlled unless a proxy you own overwrites it. Trusting
    // it on a directly-exposed server would let anyone put an allowed
    // address in a header and walk straight through this gate.
    this.trustProxyHeader = readBooleanEnv(
      this.configService,
      'BACKOFFICE_IP_TRUST_PROXY',
      false,
    );

    const filePath = this.resolveFilePath();
    this.ranges = this.loadAllowlist(filePath);

    const code = this.configService.getOrThrow<string>(
      'BACKOFFICE_IP_BYPASS_CODE',
    );
    this.bypassCode = code && code.trim().length > 0 ? code.trim() : null;

    // Signing key for the grant cookie. Falls back to a per-boot random
    // value, which is safe (grants simply don't survive a restart) but
    // means a multi-instance deployment must set it explicitly or a grant
    // issued by one instance won't be honoured by the next.
    const configuredSecret = this.configService.getOrThrow<string>(
      'BACKOFFICE_IP_BYPASS_SECRET',
    );
    this.bypassSecret =
      configuredSecret.trim() || randomBytes(32).toString('hex');

    const ttlHours = Number(
      this.configService.getOrThrow<string>('BACKOFFICE_IP_BYPASS_TTL_HOURS'),
    );
    if (Number.isFinite(ttlHours) && ttlHours > 0) {
      this.bypassTtlMs = ttlHours * 60 * 60 * 1000;
    }

    this.logger.warn(
      `Backoffice IP gate ACTIVE — ${this.ranges.length} range(s) allowed (${filePath}); ` +
        `bypass code ${this.bypassCode ? 'configured' : 'NOT configured'}; ` +
        `proxy header ${this.trustProxyHeader ? 'trusted' : 'ignored'}`,
    );
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /** Whether anyone could use the bypass door at all. */
  hasBypassCode(): boolean {
    return this.bypassCode !== null;
  }

  allowedRangeCount(): number {
    return this.ranges.length;
  }

  /**
   * The caller's address.
   *
   * Reads the left-most X-Forwarded-For entry only when the deployment
   * says a trusted proxy is in front; otherwise it uses the socket, which
   * is the only address a client cannot lie about.
   */
  resolveClientIp(request: {
    ip?: string;
    headers?: Record<string, unknown>;
    socket?: { remoteAddress?: string };
  }): string | null {
    if (this.trustProxyHeader) {
      const header = request.headers?.['x-forwarded-for'];
      const raw = Array.isArray(header) ? header[0] : header;
      if (typeof raw === 'string' && raw.length > 0) {
        // Left-most entry is the original client; the rest are the hops.
        const first = raw.split(',')[0]?.trim();
        // A malformed header falls through to the socket rather than
        // failing the request: the socket address is always available and
        // is the safer of the two anyway.
        if (first) {
          const normalized = normalizeIp(first);
          if (normalized) return normalized;
        }
      }
    }

    const direct = request.ip ?? request.socket?.remoteAddress;
    return direct ? normalizeIp(direct) : null;
  }

  isIpAllowed(ip: string | null): boolean {
    if (!this.enabled) return true;
    if (!ip) return false;
    return this.ranges.some((range) => ipInRange(ip, range));
  }

  /**
   * Checks a typed bypass code in constant time.
   *
   * A plain `===` on a secret leaks its length and, in principle, its
   * prefix through timing. This costs nothing and removes the question.
   */
  verifyBypassCode(candidate: string | null | undefined): boolean {
    if (!this.bypassCode || !candidate) return false;

    // timingSafeEqual throws on a length mismatch, which would itself be
    // a length oracle — hash both sides to a fixed width first.
    const expected = createHmac('sha256', this.bypassSecret)
      .update(this.bypassCode)
      .digest();
    const actual = createHmac('sha256', this.bypassSecret)
      .update(candidate)
      .digest();

    return timingSafeEqual(expected, actual);
  }

  /**
   * A signed, expiring grant: `<expiresAt>.<hmac>`.
   *
   * Deliberately not a session or a DB row — it grants nothing on its
   * own. It only says "this browser answered the bypass challenge"; the
   * user still has to hold a valid staff session and the permissions for
   * whatever they then do.
   */
  mintBypassToken(): { token: string; maxAgeMs: number } {
    const expiresAt = Date.now() + this.bypassTtlMs;
    const signature = this.sign(String(expiresAt));
    return {
      token: `${expiresAt}.${signature}`,
      maxAgeMs: this.bypassTtlMs,
    };
  }

  verifyBypassToken(token: string | null | undefined): boolean {
    if (!token) return false;

    const separator = token.lastIndexOf('.');
    if (separator <= 0) return false;

    const expiresPart = token.slice(0, separator);
    const signature = token.slice(separator + 1);

    if (!/^\d+$/.test(expiresPart)) return false;
    if (Number(expiresPart) <= Date.now()) return false;

    const expected = Buffer.from(this.sign(expiresPart), 'hex');
    let actual: Buffer;
    try {
      actual = Buffer.from(signature, 'hex');
    } catch {
      return false;
    }

    if (actual.length !== expected.length) return false;
    return timingSafeEqual(expected, actual);
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.bypassSecret).update(payload).digest('hex');
  }

  private resolveFilePath(): string {
    const configured = this.configService.getOrThrow<string>(
      'BACKOFFICE_IP_ALLOWLIST_FILE',
    );

    // Same rule as PreProdAccessService: relative paths resolve from the
    // process working directory, so the path doesn't change between `src`
    // in development and `dist` in a built image.
    return isAbsolute(configured)
      ? configured
      : resolve(process.cwd(), configured);
  }

  private loadAllowlist(filePath: string): CidrRange[] {
    let raw: string;

    try {
      raw = readFileSync(filePath, 'utf8');
    } catch {
      // Fatal on purpose. Carrying on with an empty list would lock every
      // admin out of a running site with no obvious cause; failing the
      // boot puts the error where someone will actually read it.
      //
      // The remedy is spelled out because this fires at start-up, where
      // whoever sees it may not be whoever enabled the flag.
      throw new Error(
        `BACKOFFICE_IP_GUARD_ENABLED is true but the allowlist file could not be read: ${filePath}
` +
          `  Create it (copy backoffice-ip-allowlist.example.json next to it), ` +
          `point BACKOFFICE_IP_ALLOWLIST_FILE somewhere else, ` +
          `or set BACKOFFICE_IP_GUARD_ENABLED=false to turn the gate off.`,
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(
        `Backoffice IP allowlist file is not valid JSON: ${filePath}`,
      );
    }

    const entries = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { allow?: unknown })?.allow)
        ? (parsed as { allow: unknown[] }).allow
        : null;

    if (!entries) {
      throw new Error(
        `Backoffice IP allowlist must be an array of addresses, or an object with an "allow" array: ${filePath}`,
      );
    }

    const ranges: CidrRange[] = [];
    const rejected: string[] = [];

    for (const entry of entries) {
      if (typeof entry !== 'string' || entry.trim().length === 0) continue;
      const range = parseCidr(entry);
      if (range) ranges.push(range);
      else rejected.push(entry);
    }

    if (rejected.length > 0) {
      // Loud, and fatal: a typo'd range silently doing nothing is how an
      // allowlist ends up locking out the person it was meant to admit.
      throw new Error(
        `Backoffice IP allowlist contains ${rejected.length} unparseable entr${
          rejected.length === 1 ? 'y' : 'ies'
        } (${rejected.join(', ')}): ${filePath}`,
      );
    }

    if (ranges.length === 0) {
      throw new Error(
        `Backoffice IP allowlist contains no usable addresses: ${filePath}`,
      );
    }

    return ranges;
  }
}
