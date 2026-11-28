import { getShareExtensionKey } from 'expo-share-intent';

/**
 * System links into the app: "Open with Cho9chmen" on an http(s) link goes to the protected
 * browser; share intents land on home, where SharedLinkHandler opens the shared link.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes(`dataUrl=${getShareExtensionKey()}`)) return '/';
    if (/^https?:\/\//i.test(path)) return `/browse?url=${encodeURIComponent(path)}`;
    return path;
  } catch {
    return '/';
  }
}
