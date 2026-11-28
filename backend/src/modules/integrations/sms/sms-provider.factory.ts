import { BadRequestException, Injectable } from '@nestjs/common';
import { TwilioService } from './service/twilio.service';
import { SmsProvider, SmsProviderStrategy, SMS_PROVIDERS } from './types/sms.types';

/**
 * Resolves a concrete SMS gateway adapter by provider key — same
 * factory/strategy shape as PaymentProviderFactory
 * (sales/payments/payment-provider.factory.ts): callers ask for a
 * provider, get back something implementing the generic
 * SmsProviderStrategy interface, and never touch a concrete gateway's own
 * API shape directly.
 *
 * Adding a second gateway (e.g. a local Tunisian SMS aggregator) means:
 * write `service/<name>.service.ts` implementing SmsProviderStrategy, add
 * it to the constructor + `this.strategies` map below, register it as a
 * provider in sms.module.ts. Nothing else in the app changes.
 */
@Injectable()
export class SmsProviderFactory {
  private readonly strategies: Partial<Record<SmsProvider, SmsProviderStrategy>>;

  constructor(private readonly twilioService: TwilioService) {
    this.strategies = {
      [SMS_PROVIDERS.TWILIO]: this.twilioService,
    };
  }

  getStrategy(provider: SmsProvider): SmsProviderStrategy {
    const strategy = this.strategies[provider];
    if (!strategy) {
      throw new BadRequestException(`Unsupported SMS provider: ${provider}`);
    }
    return strategy;
  }
}
