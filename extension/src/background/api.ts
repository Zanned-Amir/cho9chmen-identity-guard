import type { FeedbackChoice, GuardAction, GuardVerdict } from '../shared/types';

/** The API wraps payloads as { data, server_meta }. */
async function postJson<T>(url: string, body: unknown, headers: Record<string, string>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`API ${res.status}`);
  return (json.data ?? json) as T;
}

export function postCheckPage(apiBase: string, body: unknown, headers: Record<string, string>) {
  return postJson<GuardVerdict>(`${apiBase}/security/shield/check-page`, body, headers);
}

export function postAnalyzePage(apiBase: string, body: unknown, headers: Record<string, string>) {
  return postJson<GuardVerdict>(`${apiBase}/security/shield/analyze-page`, body, headers);
}

export interface EnrollAnswer {
  organization_name: string;
  mode: 'block' | 'warn';
  allow_override: boolean;
  default_language: string | null;
  login_domains: string[];
  /** Set when a member's personal code was used: this browser's own token, sent on every check. */
  device_token?: string;
}

export function postEnroll(apiBase: string, code: string, deviceLabel?: string) {
  return postJson<EnrollAnswer>(
    `${apiBase}/security/shield/enroll`,
    { code, ...(deviceLabel ? { device_label: deviceLabel } : {}) },
    {},
  );
}

export async function fetchOfficialDomains(apiBase: string): Promise<string[]> {
  const res = await fetch(`${apiBase}/security/shield/brands`);
  if (!res.ok) throw new Error(`API ${res.status}`);
  const json = await res.json();
  const brands = (json.data ?? json) as { official_domains: string[] }[];
  return brands.flatMap((b) => b.official_domains);
}

export function postFeedback(apiBase: string, domain: string, choice: FeedbackChoice, verdictAction: GuardAction) {
  return postJson<{ received: boolean }>(
    `${apiBase}/security/shield/feedback`,
    { domain, choice, verdict_action: verdictAction },
    {},
  );
}

/** "Continue anyway" on a block screen: a company counter, nothing about the page or the user. */
export function postOverride(apiBase: string, headers: Record<string, string>) {
  return postJson<{ received: boolean }>(`${apiBase}/security/shield/override`, { verdict_action: 'block' }, headers);
}
