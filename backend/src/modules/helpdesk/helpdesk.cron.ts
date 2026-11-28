import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { APP_TIMEZONE } from 'src/common/constant/time.constant';
import { CronLockService } from 'src/common/services/cron-lock.service';
import { HelpdeskNotifier } from './helpdesk.notifier';
import { SlaService } from './sla.service';
import { TicketsService } from './tickets.service';

@Injectable()
export class HelpdeskCron {
  private readonly logger = new Logger(HelpdeskCron.name);

  constructor(
    private readonly sla: SlaService,
    private readonly tickets: TicketsService,
    private readonly notifier: HelpdeskNotifier,
    private readonly cronLockService: CronLockService
  ) {}

  /** Deadlines that passed → sla_breached event + notice to the assignee (or team leads). */
  @Cron('*/5 * * * *', { timeZone: APP_TIMEZONE })
  async checkSla() {
    await this.cronLockService.runExclusive('helpdesk:sla', 60 * 4, async () => {
      const breaches = await this.sla.markBreaches();
      if (breaches.length) {
        this.logger.warn(`SLA: ${breaches.length} new breach(es)`);
        await this.notifier.slaBreached(breaches);
      }
    });
  }

  /** Resolved tickets nobody came back to → closed. */
  @Cron('0 * * * *', { timeZone: APP_TIMEZONE })
  async autoClose() {
    await this.cronLockService.runExclusive('helpdesk:auto_close', 60 * 10, async () => {
      const closed = await this.tickets.autoCloseResolved();
      if (closed) this.logger.log(`Auto-closed ${closed} resolved ticket(s)`);
    });
  }
}
