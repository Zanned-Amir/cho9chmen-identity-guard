import { Injectable, Logger } from '@nestjs/common';
import { SmsProviderFactory } from './sms-provider.factory';
import {
  DEFAULT_SMS_PROVIDER,
  SendSmsInput,
  SendSmsResult,
  type SmsProvider,
} from './types/sms.types';

/**
 * Thin orchestrator, same role EmailService plays for email: resolves the
 * right gateway adapter via SmsProviderFactory and calls it. No DB
 * persistence here on purpose — unlike PaymentsService (which must keep a
 * PaymentTransaction audit trail because money is involved),
 * SMS is a notification channel like email/Telegram, not a money flow, so
 * it follows their lighter "log and move on" shape instead.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(private readonly providerFactory: SmsProviderFactory) {}

  async send(
    input: SendSmsInput & { provider?: SmsProvider },
  ): Promise<SendSmsResult> {
    const provider = input.provider ?? DEFAULT_SMS_PROVIDER;
    const strategy = this.providerFactory.getStrategy(provider);

    const result = await strategy.sendSms(input);

    this.logger.log(
      `📱 SMS sent via ${provider} to ${input.to} (status: ${result.status}${input.reference ? `, ref: ${input.reference}` : ''})`,
    );

    return result;
  }
}
