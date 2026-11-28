import { NOTIFICATION_TEMPLATES_TYPES } from '../types/notification.types';

const str = (data: Record<string, unknown>, key: string): string =>
  typeof data[key] === 'string' ? (data[key] as string) : '';

/**
 * Builds a short, plain-text SMS body from the same (type, data) pair
 * `notify()` already receives for the in-app feed — mirrors the frontend's
 * own formatNotification (features/notifications/format.ts), which does
 * the identical "turn NotificationPayloadMap[T] into human text" job for
 * the bell/feed UI. No new data has to flow from callers: a domain
 * service that already calls `notify({ type, data, ... })` for the in-app
 * channel gets a working SMS body for free just by adding
 * `channel: NOTIFICATION_CHANNELS.SMS` to the same call.
 *
 * Each one answers the two questions a phone notification has room for:
 * what happened, and whether the reader has to do anything.
 *
 * Kept deliberately short (SMS is billed per ~160-char segment) — no
 * links, no "cordialement" sign-off the way emails have. An unmapped type
 * falls back to `data.message` or the raw type string, same fallback the
 * frontend uses, so a future notification type never crashes SMS sending —
 * it just sends a less polished body until a case is added here.
 */
export function resolveSmsBody(
  type: string,
  data: Record<string, unknown>,
): string {
  switch (type) {
    case NOTIFICATION_TEMPLATES_TYPES.AUTH_LOGIN_DETECTED: {
      const device = str(data, 'device');
      return `Connexion à votre compte${device ? ` depuis ${device}` : ''}. Si ce n'était pas vous, changez votre mot de passe.`;
    }
    case NOTIFICATION_TEMPLATES_TYPES.AUTH_PASSWORD_CHANGED:
      return "Votre mot de passe a été modifié. Si vous n'êtes pas à l'origine de ce changement, contactez-nous.";
    case NOTIFICATION_TEMPLATES_TYPES.AUTH_M2FA_ENABLED:
      return 'La double authentification est activée. Votre compte est mieux protégé.';

    case NOTIFICATION_TEMPLATES_TYPES.SYSTEM_ALERT:
    case NOTIFICATION_TEMPLATES_TYPES.SYSTEM_MAINTENANCE:
      return str(data, 'message') || 'Alerte système.';

    case NOTIFICATION_TEMPLATES_TYPES.BACKOFFICE_NEW_ACTIVITY:
      return `${str(data, 'actor_name') || 'Un administrateur'} a modifié ${str(data, 'entity_type') || 'une ressource'}.`;

    default:
      return str(data, 'message') || type;
  }
}
