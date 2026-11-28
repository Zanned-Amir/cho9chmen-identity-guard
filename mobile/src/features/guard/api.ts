import type { GuardLanguage, GuardVerdict, PageFacts } from '@/shared/types';

export type FeedbackChoice = 'legitimate' | 'should_block';

async function postGuardJson<T>(url: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`API ${res.status}`);
  return (json.data ?? json) as T;
}

export async function fetchOfficialDomains(apiBase: string): Promise<string[]> {
  const res = await fetch(`${apiBase}/security/shield/brands`);
  if (!res.ok) throw new Error(`API ${res.status}`);
  const json = await res.json();
  return ((json.data ?? json) as { official_domains: string[] }[]).flatMap((b) => b.official_domains);
}

/**
 * Rules first (URL + title only); the page text is sent only if the rules don't decide.
 * No screenshot on mobile: WebView capture is unreliable, so the AI reads text only.
 */
export async function checkGuardPage(params: {
  apiBase: string;
  url: string;
  page: PageFacts;
  language: GuardLanguage;
  enrollmentCode: string | null;
}): Promise<GuardVerdict> {
  const headers: Record<string, string> = params.enrollmentCode ? { 'x-guard-enrollment': params.enrollmentCode } : {};
  const base = { url: params.url, title: params.page.title.slice(0, 300), has_credential_field: true, language: params.language };
  const quick = await postGuardJson<GuardVerdict>(`${params.apiBase}/security/shield/check-page`, base, headers);
  if (quick.action === 'block' || quick.source === 'allowlist') return quick;
  return postGuardJson<GuardVerdict>(
    `${params.apiBase}/security/shield/analyze-page`,
    {
      ...base,
      visible_text: params.page.visibleText.slice(0, 4000),
      form_action_domain: params.page.formActionDomain ?? undefined,
      field_kinds: params.page.fieldKinds,
    },
    headers,
  );
}

export interface EnrollAnswer {
  organization_name: string;
  login_domains: string[];
}

export const enrollGuard = (apiBase: string, code: string) =>
  postGuardJson<EnrollAnswer>(`${apiBase}/security/shield/enroll`, { code });

/** "Cho9chmen got this wrong": the bare domain, the verdict shown and the choice; nothing else. */
export const sendGuardFeedback = (
  apiBase: string,
  domain: string,
  choice: FeedbackChoice,
  verdictAction: GuardVerdict['action'],
) =>
  postGuardJson<{ received: boolean }>(`${apiBase}/security/shield/feedback`, {
    domain: domain.toLowerCase(),
    choice,
    verdict_action: verdictAction,
  });

/** "Continue anyway" on a block screen: one more in the company's daily counter. No page, no user. */
export const sendGuardOverride = (apiBase: string, enrollmentCode: string | null) =>
  postGuardJson<{ received: boolean }>(
    `${apiBase}/security/shield/override`,
    { verdict_action: 'block' },
    enrollmentCode ? { 'x-guard-enrollment': enrollmentCode } : {},
  );

/** Company notices on this phone: push token + company code + language, nothing else. */
export const registerCompanyPushDevice = (apiBase: string, code: string, token: string, language: GuardLanguage) =>
  postGuardJson<{ registered: boolean }>(`${apiBase}/security/shield/push-device`, { code, token, language });

export const unregisterCompanyPushDevice = (apiBase: string, token: string) =>
  postGuardJson<{ registered: boolean }>(`${apiBase}/security/shield/push-device/remove`, { token });
