import { HttpException, HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { PushService } from 'src/modules/integrations/push/push.service';
import { In, Repository } from 'typeorm';
import type { RegisterGuardPushDeviceDto } from './dto/guard-push.dto';
import { GuardPushDevice } from './entities/guard-push-device.entity';
import { GuardConfigService } from './guard-config.service';

const TEST_INTERVAL_MS = 30_000;
const REGISTER_RATE_LIMIT = 20; // per IP per minute

type Notice = { title: string; body: string };
type NoticeKind = 'test' | 'mode_block' | 'mode_warn';

// Plain notices about the company's own settings: never a URL, a domain or anything about a person.
const NOTICES: Record<string, Record<NoticeKind, Notice>> = {
  fr: {
    test: {
      title: 'Cho9chmen',
      body: '{org} : les notifications de votre entreprise fonctionnent.',
    },
    mode_block: {
      title: 'Protection renforcée',
      body: '{org} bloque désormais les fausses pages de connexion avant toute saisie.',
    },
    mode_warn: {
      title: 'Protection mise à jour',
      body: '{org} affiche désormais un avertissement au lieu de bloquer les pages suspectes.',
    },
  },
  en: {
    test: { title: 'Cho9chmen', body: '{org}: your company notifications are working.' },
    mode_block: {
      title: 'Protection strengthened',
      body: '{org} now blocks fake login pages before anything is typed.',
    },
    mode_warn: {
      title: 'Protection updated',
      body: '{org} now shows a warning instead of blocking suspicious pages.',
    },
  },
  ar: {
    test: { title: 'الشقشمان', body: '{org}: إشعارات مؤسستك تعمل.' },
    mode_block: {
      title: 'حماية مشدّدة',
      body: '{org} تحجب الآن صفحات الدخول المزيفة قبل كتابة أي شيء.',
    },
    mode_warn: {
      title: 'تحديث الحماية',
      body: '{org} تعرض الآن تحذيرًا بدل حجب الصفحات المشبوهة.',
    },
  },
  'aeb-Latn': {
    test: { title: 'Cho9chmen', body: '{org}: notifications mta3 charikatek yekhdmou.' },
    mode_block: {
      title: 'Protection wallet a9wa',
      body: '{org} walet tblokki el pages mzayfa 9bal ma tekteb 7atta 7aja.',
    },
    mode_warn: {
      title: 'Protection tbaddlet',
      body: '{org} walet t3atik avertissement fi blaset ma tblokki.',
    },
  },
};

@Injectable()
export class GuardPushService {
  private readonly logger = new Logger(GuardPushService.name);
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  private readonly lastTestAt = new Map<number, number>();

  constructor(
    @InjectRepository(GuardPushDevice) private readonly devices: Repository<GuardPushDevice>,
    private readonly config: GuardConfigService,
    private readonly push: PushService
  ) {}

  /** Called by the app when an employee joins a company (or reopens the app while enrolled). */
  async registerGuardPushDevice(dto: RegisterGuardPushDeviceDto, ip: string) {
    this.enforceRateLimit(ip);
    const org = this.config.findOrganizationByEnrollmentCode(dto.code);
    if (!org) throw new NotFoundException('Unknown enrollment code');
    await this.devices.upsert(
      { token: dto.token, organization_id: org.organization_id, language: dto.language ?? 'fr' },
      ['token']
    );
    return { registered: true };
  }

  async unregisterGuardPushDevice(token: string, ip: string) {
    this.enforceRateLimit(ip);
    await this.devices.delete({ token });
    return { registered: false };
  }

  async countOrganizationPushDevices(org: Organization) {
    return { devices: await this.devices.count({ where: { organization_id: org.id } }) };
  }

  async sendTestCompanyPush(org: Organization) {
    const last = this.lastTestAt.get(org.id) ?? 0;
    if (Date.now() - last < TEST_INTERVAL_MS) {
      throw new HttpException(
        'Wait a few seconds before sending another test',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
    this.lastTestAt.set(org.id, Date.now());
    return this.notifyOrganizationDevices(org, 'test');
  }

  /** Employees hear about a block/warn change from their company, not from a surprise screen. */
  async notifyCompanyModeChange(org: Organization, before: string, after: string) {
    if (before === after) return;
    await this.notifyOrganizationDevices(org, after === 'block' ? 'mode_block' : 'mode_warn').catch(
      (error: Error) => this.logger.warn(`Policy-change push failed: ${error.message}`)
    );
  }

  private async notifyOrganizationDevices(org: Organization, kind: NoticeKind) {
    const devices = await this.devices.find({ where: { organization_id: org.id } });
    if (devices.length === 0) return { sent: 0, devices: 0 };

    const byLanguage = new Map<string, string[]>();
    for (const d of devices) {
      const lang = NOTICES[d.language] ? d.language : 'fr';
      byLanguage.set(lang, [...(byLanguage.get(lang) ?? []), d.token]);
    }

    let sent = 0;
    const dead: string[] = [];
    for (const [lang, tokens] of byLanguage) {
      const notice = NOTICES[lang][kind];
      const result = await this.push.send({
        tokens,
        title: notice.title,
        body: notice.body.replace('{org}', org.name),
        data: { kind: `company_${kind}` },
        reference: `shield.company_${kind}:${org.id}`,
      });
      for (const ticket of result.tickets) {
        if (ticket.status === 'ok') sent++;
        if (ticket.isUnregistered) dead.push(ticket.token);
      }
    }
    // Uninstalled apps: forget their tokens instead of retrying forever.
    if (dead.length > 0) await this.devices.delete({ token: In(dead) });
    return { sent, devices: devices.length };
  }

  private enforceRateLimit(ip: string) {
    const now = Date.now();
    const entry = this.hits.get(ip);
    if (!entry || entry.resetAt < now) {
      this.hits.set(ip, { count: 1, resetAt: now + 60_000 });
      if (this.hits.size > 10_000) this.hits.clear();
      return;
    }
    entry.count++;
    if (entry.count > REGISTER_RATE_LIMIT) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
  }
}
