import { BadRequestException, Injectable } from '@nestjs/common';
import { ExpoPushService } from './service/expo-push.service';
import {
  PUSH_PROVIDERS,
  type PushProvider,
  type PushProviderStrategy,
} from './types/push.types';

/**
 * Resolves a concrete push gateway adapter by provider key — same
 * factory/strategy shape as SmsProviderFactory
 * (integrations/sms/sms-provider.factory.ts).
 *
 * Adding FCM/APNs directly means: write `service/fcm.service.ts`
 * implementing PushProviderStrategy, add it to the constructor +
 * `this.strategies` map below, register it as a provider in
 * push.module.ts. Nothing else in the app changes.
 */
@Injectable()
export class PushProviderFactory {
  private readonly strategies: Partial<
    Record<PushProvider, PushProviderStrategy>
  >;

  constructor(private readonly expoPushService: ExpoPushService) {
    this.strategies = {
      [PUSH_PROVIDERS.EXPO]: this.expoPushService,
    };
  }

  getStrategy(provider: PushProvider): PushProviderStrategy {
    const strategy = this.strategies[provider];
    if (!strategy) {
      throw new BadRequestException(`Unsupported push provider: ${provider}`);
    }
    return strategy;
  }
}
