import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { SmsService } from './sms.service';
import { SmsWorker } from './sms.worker';
import { SmsProviderFactory } from './sms-provider.factory';
import { TwilioService } from './service/twilio.service';
import { SMS_QUEUE } from './types/sms.types';
import { AppConfigModule } from 'src/modules/platform/app-config/app-config.module';

@Module({
  imports: [
    // No HttpModule — TwilioService talks to Twilio via the official `twilio`
    // SDK, not a raw HttpService call, so there's no HTTP client to provide
    // here (unlike PaymentsModule/FlouciService, which do need HttpModule
    // since Flouci has no official Node SDK to reach for instead).
    BullModule.registerQueue({
      name: SMS_QUEUE,
    }),
    AppConfigModule,
  ],
  providers: [SmsService, SmsWorker, SmsProviderFactory, TwilioService],
  // A caller that wants to send synchronously injects SmsService directly.
  // A caller that wants to enqueue (fire-and-forget, retried by BullMQ)
  // registers SMS_QUEUE in its own module's imports and @InjectQueue(SMS_QUEUE)
  // itself — same pattern OrdersModule already uses for EMAIL_QUEUE
  // (BullMQ queue registration is per-module, not something this module
  // can export once for everyone).
  exports: [SmsService],
})
export class SmsModule {}
