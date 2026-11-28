import { hostnameOf } from '@/shared/domain';

/** Fictional demo domains served by eval/demo/serve.mjs on the laptop (phones can't resolve them). */
export const DEMO_HOSTS = [
  'betbank.example',
  'www.betbank.example',
  'betbank-verification.xyz',
  'secure-auth-gateway.net',
  'sms.example',
  'chat.example',
  'forum-dev-tunisie.com',
];

/** URL actually loaded in the WebView: demo hosts go to the demo server, everything else as is. */
export function toLoadUrl(url: string, demoServer: string): string {
  const host = hostnameOf(url);
  if (!demoServer || !host || !DEMO_HOSTS.includes(host)) return url;
  const u = new URL(url);
  const sep = u.search ? '&' : '?';
  return `${demoServer.replace(/\/$/, '')}${u.pathname}${u.search}${sep}__host=${host}`;
}

/** URL to show and check: the fictional address, not the demo server's. */
export function toDisplayUrl(loadedUrl: string, demoServer: string): string {
  if (!demoServer || !loadedUrl.startsWith(demoServer.replace(/\/$/, ''))) return loadedUrl;
  const u = new URL(loadedUrl);
  const host = u.searchParams.get('__host');
  if (!host) return loadedUrl;
  u.searchParams.delete('__host');
  return `http://${host}${u.pathname}${u.search}`;
}
