import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { APP_TIMEZONE } from 'src/common/constant/time.constant';
import { CronLockService } from 'src/common/services/cron-lock.service';
import { InvitationService } from './invitation.service';

@Injectable()
export class InvitationCron {
  private readonly logger = new Logger(InvitationCron.name);

  constructor(
    private readonly invitationService: InvitationService,
    private readonly cronLockService: CronLockService
  ) {}

  /**
   * Lists already hide overdue invitations; this makes their status say so,
   * for the organization's own list and the backoffice filters.
   * Hourly, so "expired" is never more than an hour late.
   */
  @Cron('0 * * * *', { timeZone: APP_TIMEZONE })
  async expireOverdueInvitations() {
    await this.cronLockService.runExclusive('invitation:expire_overdue', 60 * 5, async () => {
      const expired = await this.invitationService.expireOverdueInvitations();
      if (expired) this.logger.log(`Marked ${expired} overdue invitation(s) as expired`);
    });
  }
}
