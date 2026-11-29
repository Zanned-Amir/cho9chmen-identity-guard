import { NOTIFICATION_TEMPLATES_TYPES } from '../types/notification.types';

const str = (data: Record<string, unknown>, key: string): string =>
  typeof data[key] === 'string' ? (data[key] as string) : '';

export interface PushBody {
  title: string;
  body: string;
  /** Delivered as the notification's `data` payload. `route` is an Expo
   * Router path the staff app pushes when the notification is tapped —
   * resolved here, on the side that knows what the ids mean, rather than
   * having the app re-derive a route from the type string. */
  data: Record<string, unknown>;
}

/**
 * Builds the (title, body, deep-link) triple for a push from the same
 * (type, data) pair `notify()` already receives for the in-app feed —
 * the push counterpart of resolveSmsBody.
 *
 * Push goes to the staff app, so write each message for someone who may
 * have to act on it: what happened and to which record, so it can be
 * triaged from the lock screen without opening the app.
 *
 * No new data has to flow from callers: a domain service already calling
 * `notify({ type, data, ... })` gets a working push by adding
 * `channel: NOTIFICATION_CHANNELS.PUSH` to the same call.
 *
 * An unmapped type falls back to `data.message` or the raw type string,
 * the same fallback the SMS resolver and the frontend formatNotification
 * use, so a future notification type never breaks push delivery.
 */
export function resolvePushBody(type: string, data: Record<string, unknown>): PushBody {
  switch (type) {
    // Cho9chmen: a page imitates the member's company. Fake address and count only, never who opened it.
    case NOTIFICATION_TEMPLATES_TYPES.GUARD_COMPANY_IMITATION: {
      const warned = str(data, 'action') === 'warn';
      const test = data.is_test === true;
      return {
        title: `${test ? '[Test] ' : ''}${warned ? 'Page suspecte signalée' : 'Fausse page bloquée'}`,
        body: `${str(data, 'fake_domain')} imite ${str(data, 'imitated_domain') || 'votre page de connexion'}${
          warned ? ' : un avertissement a été affiché.' : ' : la saisie a été bloquée.'
        }`,
        data: { type, route: '/notifications' },
      };
    }

    case NOTIFICATION_TEMPLATES_TYPES.GUARD_MEMBER_PROTECTED: {
      const warned = str(data, 'action') === 'warn';
      const brand = str(data, 'imitated_brand');
      return {
        title: warned ? 'Rod belek ! Page suspecte' : 'Rod belek ! Fausse page bloquée',
        body: `${str(data, 'fake_domain')}${brand ? ` imite ${brand}` : ''}${
          warned ? ' : ne saisissez rien si vous avez un doute.' : ' : la saisie a été bloquée sur votre navigateur.'
        }`,
        data: { type, route: '/notifications' },
      };
    }

    case NOTIFICATION_TEMPLATES_TYPES.GUARD_COMPANY_NOTICE: {
      const org = str(data, 'organization_name') || 'Votre entreprise';
      const kind = str(data, 'kind');
      return {
        title: kind === 'test' ? 'Cho9chmen' : 'Protection mise à jour',
        body:
          kind === 'test'
            ? `${org} : les notifications fonctionnent sur ce téléphone.`
            : kind === 'mode_block'
              ? `${org} bloque désormais les fausses pages de connexion avant toute saisie.`
              : `${org} affiche désormais un avertissement au lieu de bloquer.`,
        data: { type, route: '/notifications' },
      };
    }

    case NOTIFICATION_TEMPLATES_TYPES.BACKOFFICE_NEW_ACTIVITY:
      return {
        title: 'Activité backoffice',
        body: `${str(data, 'actor_name') || 'Un administrateur'} a modifié ${str(data, 'entity_type') || 'une ressource'}.`,
        data: { type, route: '/notifications' },
      };

    case NOTIFICATION_TEMPLATES_TYPES.SYSTEM_MAINTENANCE:
      return {
        title: 'Maintenance planifiée',
        body: str(data, 'message') || 'Une maintenance est planifiée.',
        data: { type, route: '/notifications' },
      };

    case NOTIFICATION_TEMPLATES_TYPES.SYSTEM_ALERT: {
      const level = str(data, 'level');
      return {
        title: level === 'critical' ? 'Alerte critique' : 'Alerte système',
        body: str(data, 'message') || 'Ouvrez l’application pour voir le détail.',
        data: { type, route: '/notifications' },
      };
    }

    case NOTIFICATION_TEMPLATES_TYPES.AUTH_LOGIN_DETECTED: {
      const device = str(data, 'device');
      return {
        title: 'Nouvelle connexion',
        body: device
          ? `Votre compte vient d'être utilisé depuis ${device}.`
          : `Votre compte vient d'être utilisé sur un nouvel appareil.`,
        data: { type, route: '/notifications' },
      };
    }

    case NOTIFICATION_TEMPLATES_TYPES.AUTH_PASSWORD_CHANGED:
      return {
        title: 'Mot de passe modifié',
        body: 'Votre mot de passe a été modifié.',
        data: { type, route: '/notifications' },
      };

    case NOTIFICATION_TEMPLATES_TYPES.AUTH_M2FA_ENABLED:
      return {
        title: 'Double authentification activée',
        body: 'Un code vous sera demandé à chaque connexion.',
        data: { type, route: '/notifications' },
      };

    default:
      return {
        title: 'Notification',
        body: str(data, 'message') || type,
        data: { type, route: '/notifications' },
      };
  }
}
