import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { PushDeviceService } from 'src/modules/integrations/push/push-device.service';
import { GuardNotifierService } from './guard-notifier.service';

const TEST_INTERVAL_MS = 30_000;

/**
 * Company notices on members' phones: the Cho9chmen app signs in with the member's company
 * account and registers its push token (POST /notifications/devices). The console sees a count.
 */
@Injectable()
export class GuardPushService {
  private readonly logger = new Logger(GuardPushService.name);
  private readonly lastTestAt = new Map<number, number>();

  constructor(
    private readonly devices: PushDeviceService,
    private readonly notifier: GuardNotifierService
  ) {}

  async countOrganizationPushDevices(org: Organization) {
    const members = await this.notifier.listCompanyMemberIds(org.id);
    const tokens = members.length > 0 ? await this.devices.getActiveTokensForUsers(members) : [];
    return { devices: tokens.length };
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
    const { devices } = await this.countOrganizationPushDevices(org);
    await this.notifier.notifyCompanyNotice(org.id, org.name, 'test');
    return { sent: devices, devices };
  }

  /** Employees hear about a block/warn change from their company, not from a surprise screen. */
  async notifyCompanyModeChange(org: Organization, before: string, after: string) {
    if (before === after) return;
    await this.notifier
      .notifyCompanyNotice(org.id, org.name, after === 'block' ? 'mode_block' : 'mode_warn')
      .catch((error: Error) => this.logger.warn(`Policy-change push failed: ${error.message}`));
  }
}
