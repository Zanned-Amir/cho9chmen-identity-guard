import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PushService } from './push.service';
import { PushWorker } from './push.worker';
import { PushProviderFactory } from './push-provider.factory';
import { PushDeviceService } from './push-device.service';
import { ExpoPushService } from './service/expo-push.service';
import { PushDevice } from './entities/push-device.entity';
import { PUSH_QUEUE } from './types/push.types';
import { AppConfigModule } from 'src/modules/platform/app-config/app-config.module';

@Module({
  imports: [
    // No HttpModule — ExpoPushService talks to Expo through the official
    // `expo-server-sdk`, not a raw HttpService call, exactly as
    // TwilioService does for SMS. Nothing here needs an HTTP client
    // provided.
    TypeOrmModule.forFeature([PushDevice]),
    BullModule.registerQueue({ name: PUSH_QUEUE }),
    AppConfigModule,
  ],
  providers: [
    PushService,
    PushWorker,
    PushProviderFactory,
    PushDeviceService,
    ExpoPushService,
  ],
  // PushDeviceService is exported because the notification domain resolves
  // recipients into tokens, and the notification controller owns the
  // registration routes. Enqueuing works the same way as SMS: a caller
  // registers PUSH_QUEUE in its own module and @InjectQueue(PUSH_QUEUE).
  exports: [PushService, PushDeviceService],
})
export class PushModule {}
