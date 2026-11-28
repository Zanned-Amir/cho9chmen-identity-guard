import { Redirect, useLocalSearchParams } from 'expo-router';
import { ProtectedBrowser } from '@/features/browser/ProtectedBrowser';
import { normaliseUrl } from '@/shared/domain';

export default function BrowseRoute() {
  const { url } = useLocalSearchParams<{ url?: string }>();
  const target = url ? normaliseUrl(url) : null;
  if (!target) return <Redirect href="/" />;
  return <ProtectedBrowser key={target} initialUrl={target} />;
}
