import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TurnstileService } from './turnstile.service';

@Module({
  // TurnstileService talks to Cloudflare's siteverify endpoint directly —
  // no official Node SDK exists for Turnstile, same reasoning as
  // PaymentsModule/FlouciService needing HttpModule for Flouci.
  imports: [HttpModule],
  providers: [TurnstileService],
  exports: [TurnstileService],
})
export class TurnstileModule {}
