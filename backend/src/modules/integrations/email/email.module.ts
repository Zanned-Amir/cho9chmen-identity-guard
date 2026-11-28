import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { EmailWorker } from './email.worker';
import { AppConfigModule } from 'src/modules/platform/app-config/app-config.module';

@Module({
  imports: [AppConfigModule],
  providers: [EmailService, EmailWorker],
  exports: [EmailService],
})
export class EmailModule {}
