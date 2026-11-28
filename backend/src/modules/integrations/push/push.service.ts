import { Injectable, Logger } from '@nestjs/common';
import { PushProviderFactory } from './push-provider.factory';
import {
  DEFAULT_PUSH_PROVIDER,
  PUSH_TICKET_STATUSES,
  type PushProvider,
  type SendPushInput,
  type SendPushResult,
} from './types/push.types';

/**
 * Thin orchestrator, same role SmsService plays for SMS: resolves the
 * right gateway adapter via PushProviderFactory and calls it. No DB
 * persistence here on purpose — the device registry lives with the
 * notification domain (platform/notification/push), not with the
 * transport, so a second provider can be added without touching it.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(private readonly providerFactory: PushProviderFactory) {}

  async send(
    input: SendPushInput & { provider?: PushProvider },
  ): Promise<SendPushResult> {
    const provider = input.provider ?? DEFAULT_PUSH_PROVIDER;
    const strategy = this.providerFactory.getStrategy(provider);

    const result = await strategy.sendPush(input);

    const delivered = result.tickets.filter(
      (ticket) => ticket.status === PUSH_TICKET_STATUSES.OK,
    ).length;

    this.logger.log(
      `🔔 Push sent via ${provider} — ${delivered}/${result.tickets.length} accepted${input.reference ? ` (ref: ${input.reference})` : ''}`,
    );

    return result;
  }
}
