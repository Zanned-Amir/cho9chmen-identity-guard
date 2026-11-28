import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Twilio from 'twilio';
import type { Twilio as TwilioClient } from 'twilio';

import {
  SMS_MESSAGE_STATUSES,
  SMS_PROVIDERS,
  SendSmsInput,
  SendSmsResult,
  SmsProviderStrategy,
  type SmsProvider,
} from '../types/sms.types';

// Twilio's own status vocabulary -> ours. Anything not listed (sending,
// receiving, accepted, scheduled...) falls back to QUEUED, same
// "unmapped -> safe default" reasoning as FlouciService's own status map.
const TWILIO_STATUS_MAP = {
  queued: SMS_MESSAGE_STATUSES.QUEUED,
  sent: SMS_MESSAGE_STATUSES.SENT,
  delivered: SMS_MESSAGE_STATUSES.DELIVERED,
  failed: SMS_MESSAGE_STATUSES.FAILED,
  undelivered: SMS_MESSAGE_STATUSES.UNDELIVERED,
} as const;

/** Uses the official `twilio` SDK instead of a raw HttpService call (unlike
 * FlouciService, which talks to Flouci's REST API directly — there's no
 * official Flouci Node SDK to reach for). Twilio ships and maintains its
 * own client, so using it here means request signing, retries, and error
 * shapes are handled by code Twilio actually tests against their API,
 * instead of this app's own hand-rolled HTTP call. */
@Injectable()
export class TwilioService implements SmsProviderStrategy {
  readonly provider: SmsProvider = SMS_PROVIDERS.TWILIO;

  private readonly client: TwilioClient;
  private readonly fromNumber: string;

  constructor(private readonly config: ConfigService) {
    const accountSid = this.config.getOrThrow<string>('TWILIO_ACCOUNT_SID');
    const authToken = this.config.getOrThrow<string>('TWILIO_AUTH_TOKEN');

    this.fromNumber = this.config.getOrThrow<string>('TWILIO_FROM_NUMBER');
    const isEnabled = this.config.getOrThrow<boolean>('TWILIO_ENABLED');

    if (!isEnabled) {
      return; // don't init the client if Twilio is disabled — prevents accidental sends in dev/test
    }

    this.client = Twilio(accountSid, authToken);
  }

  async sendSms(input: SendSmsInput): Promise<SendSmsResult> {
    let message;
    try {
      message = await this.client.messages.create({
        to: input.to,
        from: this.fromNumber,
        body: input.body,
      });
    } catch (error: any) {
      // The SDK throws a RestException with Twilio's own code/message
      // (e.g. 21211 "invalid 'To' number") rather than a generic failure —
      // surface that instead of a bare SDK error.
      throw new BadRequestException(
        `Twilio: failed to send SMS${error?.message ? ` (${error.message})` : ''}`,
      );
    }

    const status =
      TWILIO_STATUS_MAP[message.status as keyof typeof TWILIO_STATUS_MAP] ??
      SMS_MESSAGE_STATUSES.QUEUED;

    return {
      providerMessageId: message.sid,
      status,
      raw: message.toJSON(),
    };
  }
}
