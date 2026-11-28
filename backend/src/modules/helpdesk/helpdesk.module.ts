import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TeamMember } from 'src/modules/identity/teams/entities/team-member.entity';
import { Team } from 'src/modules/identity/teams/entities/team.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { EMAIL_QUEUE } from 'src/modules/integrations/email/types/email.types';
import { NotificationModule } from 'src/modules/platform/notification/notification.module';
import { SlaPolicy } from './entities/sla-policy.entity';
import { TicketEvent } from './entities/ticket-event.entity';
import { TicketMessage } from './entities/ticket-message.entity';
import { TicketTag } from './entities/ticket-tag.entity';
import { Ticket } from './entities/ticket.entity';
import { HelpdeskConfigService } from './helpdesk-config.service';
import {
  AdminHelpdeskController,
  AgentTicketsController,
  CustomerTicketsController,
  OrganizationTicketsController,
} from './helpdesk.controllers';
import { HelpdeskCron } from './helpdesk.cron';
import { HelpdeskNotifier } from './helpdesk.notifier';
import { SlaService } from './sla.service';
import { TicketsService } from './tickets.service';

/**
 * Support tickets: customers open them, agents (staff in the `teams`
 * module) work them by team, with SLA deadlines, internal notes, image
 * attachments and a full event timeline.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Ticket,
      TicketMessage,
      TicketEvent,
      TicketTag,
      SlaPolicy,
      Team,
      TeamMember,
      User,
    ]),
    // FilesModule is global (registered in AppModule).
    NotificationModule,
    BullModule.registerQueue({ name: EMAIL_QUEUE }),
  ],
  controllers: [
    CustomerTicketsController,
    OrganizationTicketsController,
    AgentTicketsController,
    AdminHelpdeskController,
  ],
  providers: [TicketsService, SlaService, HelpdeskConfigService, HelpdeskNotifier, HelpdeskCron],
  exports: [TicketsService],
})
export class HelpdeskModule {}
