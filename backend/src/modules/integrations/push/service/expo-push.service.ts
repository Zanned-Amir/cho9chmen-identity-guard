import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
import {
  PUSH_PROVIDERS,
  PUSH_TICKET_STATUSES,
  type PushProvider,
  type PushProviderStrategy,
  type PushTicket,
  type SendPushInput,
  type SendPushResult,
} from '../types/push.types';

/** The one Expo error code that means "this token is dead, stop sending to
 * it" rather than "try again later". Everything else is transient or a
 * payload problem, and is left for the caller to log and BullMQ to retry. */
const EXPO_UNREGISTERED_CODE = 'DeviceNotRegistered';

/**
 * Expo Push Service adapter, on the official `expo-server-sdk`.
 *
 * The SDK rather than a raw POST, for the same reason TwilioService uses
 * the `twilio` package (see SmsModule's own note): it owns the parts of
 * the protocol that are easy to get subtly wrong — chunking to Expo's
 * per-request message limit, the rate limiting Expo applies above it, and
 * token validation — and it keeps owning them when Expo changes the
 * endpoint.
 *
 * Expo's relay is what makes this the default provider: it fans out to
 * APNs and FCM on our behalf, so the staff app ships without an Apple
 * certificate or a Firebase service account.
 *
 * An access token is optional and only matters once "enhanced push
 * security" is enabled for the Expo account; unset, Expo accepts
 * unauthenticated sends for the project the tokens belong to.
 */
@Injectable()
export class ExpoPushService implements PushProviderStrategy {
  readonly provider: PushProvider = PUSH_PROVIDERS.EXPO;

  private readonly logger = new Logger(ExpoPushService.name);
  private readonly expo: Expo;

  constructor(private readonly config: ConfigService) {
    const accessToken = this.config.get<string>('EXPO_ACCESS_TOKEN');

    this.expo = new Expo({
      // Empty string is what an unset-but-declared env var arrives as, and
      // handing that to the SDK sends an `Authorization: Bearer ` header
      // that Expo rejects — so it has to become undefined, not "".
      accessToken: accessToken?.trim() ? accessToken.trim() : undefined,
    });

    this.logger.log(
      `Expo push ready — authenticated=${accessToken?.trim() ? 'yes' : 'no'}`,
    );
  }

  async sendPush(input: SendPushInput): Promise<SendPushResult> {
    // A token that never came from expo-notifications would make Expo
    // reject the request it travels in, taking every other device's
    // notification down with it — so it is dropped here instead.
    const tokens = input.tokens.filter((token) => Expo.isExpoPushToken(token));

    if (tokens.length === 0) {
      // Not an error: a staff member with no registered device is the
      // normal case for anyone who only ever uses the backoffice.
      return { tickets: [], raw: {} };
    }

    const messages: ExpoPushMessage[] = tokens.map((to) => ({
      to,
      title: input.title,
      body: input.body,
      data: input.data ?? {},
      sound: 'default',
      // Android needs a channel the app has already created, or the
      // notification arrives silently on API 26+. Matches the channel
      // mobile/staff/src/lib/notifications.ts registers at startup.
      channelId: 'default',
    }));

    const tickets: PushTicket[] = [];
    const rawChunks: unknown[] = [];

    // The SDK splits on Expo's own per-request limit, so a low-stock alert
    // going to the whole warehouse team is the right number of calls
    // without this code having to know what that number is.
    const chunks = this.expo.chunkPushNotifications(messages);

    // Sequential, not Promise.all: the SDK's rate limiting is per-instance
    // and firing every chunk at once is what earns a 429 from Expo.
    let cursor = 0;
    for (const chunk of chunks) {
      let chunkTickets: ExpoPushTicket[];

      try {
        chunkTickets = await this.expo.sendPushNotificationsAsync(chunk);
      } catch (error) {
        // Thrown, not swallowed: the caller is PushWorker, and letting
        // BullMQ retry a transient Expo outage is the point of queueing
        // pushes in the first place.
        throw new ServiceUnavailableException(
          `Expo push send failed${input.reference ? ` (ref: ${input.reference})` : ''}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }

      rawChunks.push(chunkTickets);

      // Tickets come back positionally, and `chunk` is a slice of
      // `messages` — so the token for ticket `i` is the one this chunk
      // started at plus `i`. Tracked with a cursor rather than re-reading
      // `chunk[i].to`, which the SDK types as string | string[].
      chunkTickets.forEach((ticket, index) => {
        const token = tokens[cursor + index];

        if (ticket.status === 'ok') {
          tickets.push({
            token,
            status: PUSH_TICKET_STATUSES.OK,
            providerTicketId: ticket.id,
          });
          return;
        }

        tickets.push({
          token,
          status: PUSH_TICKET_STATUSES.ERROR,
          error: ticket.message,
          isUnregistered: ticket.details?.error === EXPO_UNREGISTERED_CODE,
        });
      });

      cursor += chunk.length;
    }

    return { tickets, raw: { chunks: rawChunks } };
  }
}
