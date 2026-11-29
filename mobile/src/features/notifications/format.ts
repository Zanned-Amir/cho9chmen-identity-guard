import type { FeedNotification } from '@/features/auth/api';

export type Tone = 'block' | 'warn' | 'info';

const str = (data: Record<string, unknown> | null, key: string) => {
  const value = data?.[key];
  return typeof value === 'string' ? value : '';
};

/** Same wording as the push sent by the API (platform/notification/utils/push-body-resolver.utils.ts). */
export function formatNotification(n: FeedNotification): { title: string; body: string; tone: Tone } {
  switch (n.type) {
    case 'guard.company_imitation': {
      const warned = str(n.data, 'action') === 'warn';
      const test = n.data?.is_test === true;
      const count = Number(n.data?.detections ?? 1);
      return {
        title: `${test ? '[Test] ' : ''}${warned ? 'Page suspecte signalée' : 'Fausse page bloquée'}`,
        body: `${str(n.data, 'fake_domain')} imite ${str(n.data, 'imitated_domain') || 'votre page de connexion'}${
          count > 1 ? ` · ${count} détections` : ''
        }`,
        tone: warned ? 'warn' : 'block',
      };
    }
    case 'guard.member_protected': {
      const warned = str(n.data, 'action') === 'warn';
      const brand = str(n.data, 'imitated_brand');
      return {
        title: warned ? 'Rod belek ! Page suspecte' : 'Rod belek ! Fausse page bloquée',
        body: `${str(n.data, 'fake_domain')}${brand ? ` imite ${brand}` : ''} · sur votre navigateur`,
        tone: warned ? 'warn' : 'block',
      };
    }
    case 'guard.company_notice': {
      const kind = str(n.data, 'kind');
      return {
        title: kind === 'test' ? 'Notification de test' : 'Protection mise à jour',
        body:
          kind === 'mode_block'
            ? 'Votre entreprise bloque désormais les fausses pages de connexion.'
            : kind === 'mode_warn'
              ? 'Votre entreprise affiche désormais un avertissement au lieu de bloquer.'
              : 'Les notifications fonctionnent sur ce téléphone.',
        tone: 'info',
      };
    }
    default:
      return { title: 'Notification', body: str(n.data, 'message'), tone: 'info' };
  }
}

export const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
