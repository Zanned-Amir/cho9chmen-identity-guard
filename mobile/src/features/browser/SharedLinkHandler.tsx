import { router } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { useEffect } from 'react';
import { normaliseUrl } from '@/shared/domain';

/** "Share → Cho9chmen" from WhatsApp, SMS…: open the shared link in the protected browser. */
export function SharedLinkHandler() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  useEffect(() => {
    if (!hasShareIntent) return;
    const url = normaliseUrl(shareIntent.webUrl ?? shareIntent.text ?? '');
    resetShareIntent();
    if (url) router.push({ pathname: '/browse', params: { url } });
  }, [hasShareIntent, shareIntent, resetShareIntent]);
  return null;
}
