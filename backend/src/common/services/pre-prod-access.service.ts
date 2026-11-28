import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';

import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';

/**
 * Gates who may sign in or sign up on a pre-production deployment.
 *
 * The pre-prod server runs the same build as production against real-ish
 * data, so it must not be open to whoever finds the URL. When
 * `PRE_PROD_ACCESS_ENABLED` is true, only the e-mail addresses listed in
 * the allowlist file can authenticate — everyone else is refused at the
 * door, before any account is created or any session is issued.
 *
 * Off by default: development and production are unaffected unless the
 * flag is explicitly set, so this can ship without touching either.
 *
 * The allowlist file accepts either shape:
 *
 *   ["tester@example.com", "qa@example.com"]
 *   { "emails": ["tester@example.com", "qa@example.com"] }
 */
@Injectable()
export class PreProdAccessService implements OnModuleInit {
  private readonly logger = new Logger(PreProdAccessService.name);

  private enabled = false;
  private allowedEmails = new Set<string>();

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    this.enabled =
      this.configService.get<boolean>('PRE_PROD_ACCESS_ENABLED') === true;

    if (!this.enabled) return;

    const filePath = this.resolveFilePath();
    this.allowedEmails = this.loadAllowlist(filePath);

    this.logger.warn(
      `Pre-production access gate ACTIVE — ${this.allowedEmails.size} e-mail(s) allowed (${filePath})`,
    );
  }

  /** True only while the gate is on; useful for surfacing the mode. */
  isEnabled(): boolean {
    return this.enabled;
  }

  /** How many testers are currently allowed in. */
  allowedCount(): number {
    return this.allowedEmails.size;
  }

  isEmailAllowed(email: string | null | undefined): boolean {
    if (!this.enabled) return true;
    if (!email) return false;
    return this.allowedEmails.has(this.normalize(email));
  }

  /**
   * Throws when the gate is on and this address isn't on the list. Call it
   * at every way in — password login, registration, and OAuth — so the
   * gate can't be walked around by picking a different door.
   */
  assertEmailAllowed(email: string | null | undefined): void {
    if (this.isEmailAllowed(email)) return;

    this.logger.warn(
      `Pre-production access refused for "${email ?? '(no e-mail)'}"`,
    );

    throw AppException.forbidden(ERROR_CODE.PRE_PROD_ACCESS_RESTRICTED);
  }

  private normalize(email: string): string {
    return email.trim().toLowerCase();
  }

  private resolveFilePath(): string {
    const configured =
      this.configService.get<string>('PRE_PROD_ALLOWLIST_FILE') ??
      'pre-prod-allowlist.json';

    // Relative paths resolve from the process working directory (the
    // project root), not __dirname — otherwise the path would differ
    // between `src` in development and `dist` in a built image.
    return isAbsolute(configured) ? configured : resolve(process.cwd(), configured);
  }

  private loadAllowlist(filePath: string): Set<string> {
    let raw: string;

    try {
      raw = readFileSync(filePath, 'utf8');
    } catch {
      // Deliberately fatal. The alternative — carrying on with an empty
      // list — would either lock everyone out or, worse if the check were
      // ever loosened, quietly let everyone in. A misconfigured gate
      // should stop the boot, not guess.
      throw new Error(
        `PRE_PROD_ACCESS_ENABLED is true but the allowlist file could not be read: ${filePath}`,
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(
        `Pre-production allowlist file is not valid JSON: ${filePath}`,
      );
    }

    const entries = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { emails?: unknown })?.emails)
        ? ((parsed as { emails: unknown[] }).emails)
        : null;

    if (!entries) {
      throw new Error(
        `Pre-production allowlist file must be an array of e-mails, or an object with an "emails" array: ${filePath}`,
      );
    }

    const emails = entries
      .filter((entry): entry is string => typeof entry === 'string')
      .map((entry) => this.normalize(entry))
      .filter((entry) => entry.length > 0);

    if (emails.length === 0) {
      throw new Error(
        `Pre-production allowlist file contains no e-mail addresses: ${filePath}`,
      );
    }

    return new Set(emails);
  }
}
