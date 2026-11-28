import { InjectQueue } from '@nestjs/bullmq';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import {
  EMAIL_QUEUE,
  EMAIL_SUBJECTS,
  EMAIL_TEMPLATES,
  type EmailMetadata,
  type GuardCompanyAlertEmailContext,
} from 'src/modules/integrations/email/types/email.types';
import { Repository } from 'typeorm';
import { ALERT_WEBHOOK_URL } from './dto/shield-admin.dto';
import { OrganizationGuardSettings } from './entities/organization-guard-settings.entity';
import { GuardKeyVaultService } from './guard-key-vault.service';
import { GuardNotifierService } from './guard-notifier.service';

/** At most one alert per fake domain per company per hour; later detections are summed into the next one. */
const ALERT_INTERVAL_MS = 60 * 60_000;
const TEST_INTERVAL_MS = 30_000;
const MAX_TRACKED = 5_000;
const WEBHOOK_TIMEOUT_MS = 5_000;

interface PendingAlert {
  count: number;
  /** Detections since the API started (for the console's "recent imitations"). */
  total: number;
  imitatedDomain: string;
  firstSeenAt: Date;
  lastSeenAt: Date;
  lastSentAt: number | null;
}

interface AlertPayload {
  organizationName: string;
  fakeDomain: string;
  imitatedDomain: string;
  count: number;
  firstSeenAt: Date;
  isTest: boolean;
  /** What employees saw on the fake page. */
  action: 'block' | 'warn';
}

/**
 * "A page is imitating your company" alerts for the security team.
 * Privacy rule: an alert carries the fake domain, what it imitates and a count.
 * Never an employee, a device, an IP or the page URL. Counters live in memory only.
 */
@Injectable()
export class GuardAlertService {
  private readonly logger = new Logger(GuardAlertService.name);
  private readonly pending = new Map<string, PendingAlert>();
  private readonly lastTestAt = new Map<number, number>();

  constructor(
    @InjectRepository(OrganizationGuardSettings)
    private readonly orgSettings: Repository<OrganizationGuardSettings>,
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue<EmailMetadata>,
    private readonly vault: GuardKeyVaultService,
    private readonly notifier: GuardNotifierService,
    private readonly config: ConfigService
  ) {}

  /** Called for every warn/block whose imitated brand is a company's own login. Never throws. */
  async recordCompanyImitation(
    organizationId: number,
    organizationName: string,
    fakeDomain: string,
    imitatedDomain: string,
    action: 'block' | 'warn'
  ) {
    try {
      const key = `${organizationId}|${fakeDomain}`;
      const now = Date.now();
      let entry = this.pending.get(key);
      if (!entry) {
        if (this.pending.size >= MAX_TRACKED) {
          const oldest = this.pending.keys().next().value;
          if (oldest) this.pending.delete(oldest);
        }
        entry = {
          count: 0,
          total: 0,
          imitatedDomain,
          firstSeenAt: new Date(now),
          lastSeenAt: new Date(now),
          lastSentAt: null,
        };
        this.pending.set(key, entry);
      }
      entry.count += 1;
      entry.total += 1;
      entry.lastSeenAt = new Date(now);
      if (entry.lastSentAt !== null && now - entry.lastSentAt < ALERT_INTERVAL_MS) return;

      const count = entry.count;
      entry.count = 0;
      entry.lastSentAt = now;
      await this.deliverCompanyAlert(organizationId, {
        organizationName,
        fakeDomain,
        imitatedDomain,
        count,
        firstSeenAt: entry.firstSeenAt,
        isTest: false,
        action,
      });
    } catch (error) {
      // Alerts must never break protection.
      this.logger.warn(`Company alert failed: ${(error as Error).message}`);
    }
  }

  /** Fake domains imitating this company since the API started: addresses and counts only. */
  listRecentCompanyImitations(organizationId: number) {
    const prefix = `${organizationId}|`;
    return [...this.pending.entries()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, entry]) => ({
        fake_domain: key.slice(prefix.length),
        imitated_domain: entry.imitatedDomain,
        detections: entry.total,
        first_seen_at: entry.firstSeenAt.toISOString(),
        last_seen_at: entry.lastSeenAt.toISOString(),
        alerted: entry.lastSentAt !== null,
      }))
      .sort((a, b) => b.last_seen_at.localeCompare(a.last_seen_at))
      .slice(0, 20);
  }

  /** "Send a test alert" button in the enterprise console. */
  async sendTestCompanyAlert(org: Organization) {
    const last = this.lastTestAt.get(org.id) ?? 0;
    if (Date.now() - last < TEST_INTERVAL_MS) {
      throw new HttpException(
        'Wait a few seconds before sending another test',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
    this.lastTestAt.set(org.id, Date.now());
    const settings = await this.findAlertSettings(org.id);
    const imitated = settings?.login_domains[0] ?? 'mail.company.example';
    return this.deliverCompanyAlert(org.id, {
      organizationName: org.name,
      fakeDomain: `${imitated.split('.')[0]}-login-verify.example`,
      imitatedDomain: imitated,
      count: 1,
      firstSeenAt: new Date(),
      isTest: true,
      action: 'block',
    });
  }

  async connectOrganizationAlertWebhook(org: Organization, url: string) {
    const clean = url.trim();
    if (!ALERT_WEBHOOK_URL.test(clean)) {
      throw new HttpException('Unsupported webhook URL', HttpStatus.BAD_REQUEST);
    }
    const parsed = new URL(clean);
    const hint = `${parsed.hostname}/…${clean.slice(-4)}`;
    await this.orgSettings.update(
      { organization_id: org.id },
      { alert_webhook_encrypted: this.vault.encryptSecret(clean), alert_webhook_hint: hint }
    );
    return { alert_webhook_hint: hint };
  }

  async disconnectOrganizationAlertWebhook(org: Organization) {
    await this.orgSettings.update(
      { organization_id: org.id },
      { alert_webhook_encrypted: null, alert_webhook_hint: null }
    );
    return { alert_webhook_hint: null };
  }

  private findAlertSettings(organizationId: number) {
    return this.orgSettings
      .createQueryBuilder('s')
      .addSelect('s.alert_webhook_encrypted')
      .where('s.organization_id = :organizationId', { organizationId })
      .getOne();
  }

  private async deliverCompanyAlert(organizationId: number, alert: AlertPayload) {
    // The console bell gets every alert, whether or not email/webhook are set up.
    void this.notifier.notifyCompanyImitation({
      organization_id: organizationId,
      fake_domain: alert.fakeDomain,
      imitated_domain: alert.imitatedDomain,
      detections: alert.count,
      is_test: alert.isTest,
      action: alert.action,
    });
    const settings = await this.findAlertSettings(organizationId);
    const result = { email: false, webhook: false };
    if (!settings) return result;

    if (settings.alert_email) {
      const frontendUrl = this.config.get<string>('FRONTEND_URL') ?? '';
      await this.emailQueue.add(
        EMAIL_TEMPLATES.guardCompanyAlert,
        {
          template: EMAIL_TEMPLATES.guardCompanyAlert,
          to: settings.alert_email,
          subject: EMAIL_SUBJECTS.guardCompanyAlert,
          context: {
            lang: settings.default_language === 'en' ? 'en' : 'fr',
            username: alert.organizationName,
            organizationName: alert.organizationName,
            fakeDomain: alert.fakeDomain,
            imitatedDomain: alert.imitatedDomain,
            blockCount: alert.count,
            firstSeenAt: alert.firstSeenAt.toISOString(),
            consoleLink: `${frontendUrl}/org/protection`,
            isTest: alert.isTest,
          } satisfies GuardCompanyAlertEmailContext,
        },
        { removeOnComplete: true }
      );
      result.email = true;
    }

    const webhook = settings.alert_webhook_encrypted
      ? this.vault.decryptSecret(settings.alert_webhook_encrypted)
      : null;
    if (webhook)
      result.webhook = await this.postAlertWebhook(webhook, alert, settings.default_language);
    return result;
  }

  private async postAlertWebhook(url: string, alert: AlertPayload, language: string) {
    // Re-checked at send time: only Slack / Teams hosts, https, no redirects (no SSRF).
    if (!ALERT_WEBHOOK_URL.test(url)) return false;
    const text = this.formatAlertText(alert, language);
    const body = new URL(url).hostname.endsWith('.logic.azure.com')
      ? {
          type: 'message',
          attachments: [
            {
              contentType: 'application/vnd.microsoft.card.adaptive',
              content: {
                type: 'AdaptiveCard',
                version: '1.4',
                body: [{ type: 'TextBlock', text, wrap: true }],
              },
            },
          ],
        }
      : { text };
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      });
      if (!response.ok) this.logger.warn(`Alert webhook answered ${response.status}`);
      return response.ok;
    } catch (error) {
      this.logger.warn(`Alert webhook failed: ${(error as Error).message}`);
      return false;
    }
  }

  private formatAlertText(alert: AlertPayload, language: string) {
    const test = alert.isTest;
    if (language === 'en') {
      return [
        `${test ? '[TEST] ' : ''}🛡️ Cho9chmen: a page is imitating the ${alert.organizationName} sign-in`,
        `Fake address: ${alert.fakeDomain} (imitates ${alert.imitatedDomain})`,
        `Detections since last alert: ${alert.count}`,
        'No employee names or browsing data are included.',
      ].join('\n');
    }
    return [
      `${test ? '[TEST] ' : ''}🛡️ Cho9chmen : une page imite la connexion de ${alert.organizationName}`,
      `Fausse adresse : ${alert.fakeDomain} (imite ${alert.imitatedDomain})`,
      `Détections depuis la dernière alerte : ${alert.count}`,
      "Aucun nom d'employé ni donnée de navigation n'est inclus.",
    ].join('\n');
  }
}
