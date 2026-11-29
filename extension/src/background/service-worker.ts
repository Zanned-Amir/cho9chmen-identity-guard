import { hostnameOf, matchesDomain } from '../shared/domain';
import { resolveLanguage, t } from '../shared/i18n';
import type { GuardMessage, GuardSettings, GuardVerdict, PageContext, PageFacts } from '../shared/types';
import { fetchOfficialDomains, postAnalyzePage, postCheckPage, postEnroll, postFeedback, postOverride } from './api';

declare const __GUARD_API_URL__: string;
/** Build flavour: "personal" (light: registry + team-confirmed fakes + rules, nothing sent but the URL and title)
 * or "enterprise" (full pipeline incl. AI, and the browser is blocked until a company code is set). */
declare const __GUARD_EDITION__: 'personal' | 'enterprise';
const ENTERPRISE = __GUARD_EDITION__ === 'enterprise';

const DEFAULT_SETTINGS: GuardSettings = {
  apiBase: __GUARD_API_URL__,
  language: 'auto',
  trustedDomains: [],
  enrollmentCode: null,
  organizationName: null,
  companyDomains: [],
};
const BRANDS_TTL_MS = 6 * 60 * 60_000;
const VERDICT_TTL_MS = 10 * 60_000;

// Verdicts live in memory only (no browsing history on disk). They vanish when the worker sleeps.
const verdictCache = new Map<string, { at: number; verdict: GuardVerdict }>();

async function getSettings(): Promise<GuardSettings> {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...DEFAULT_SETTINGS, ...(settings ?? {}) };
}

async function saveSettings(patch: Partial<GuardSettings>): Promise<GuardSettings> {
  const next = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ settings: next });
  verdictCache.clear();
  await updateEnterpriseGate(next);
  return next;
}

// ---------------------------------------------------------------- enterprise gate

const GATE_RULE_ID = 1;
// Still reachable without a code, so employees can get help and install instructions.
const GATE_OPEN_DOMAINS = ['cho9chmen.tech', 'localhost', '127.0.0.1'];

/**
 * Enterprise edition: no company code, no browsing. Every top-level page is redirected (before it loads)
 * to the extension's gate page, which keeps the requested address to return to after enrollment.
 */
async function updateEnterpriseGate(settings?: GuardSettings) {
  if (!ENTERPRISE) return;
  const current = settings ?? (await getSettings());
  const gate: chrome.declarativeNetRequest.Rule = {
    id: GATE_RULE_ID,
    priority: 1,
    action: {
      type: chrome.declarativeNetRequest.RuleActionType.REDIRECT,
      redirect: { regexSubstitution: `chrome-extension://${chrome.runtime.id}/gate.html#\\0` },
    },
    condition: {
      regexFilter: '^https?://.*',
      resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME],
      excludedRequestDomains: GATE_OPEN_DOMAINS,
    },
  };
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [GATE_RULE_ID],
    addRules: current.enrollmentCode ? [] : [gate],
  });
}

/** Official brand domains: refreshed from the API every 6 h, kept for offline use. */
async function getOfficialDomains(settings: GuardSettings): Promise<string[]> {
  const { brands } = await chrome.storage.local.get('brands');
  if (brands && Date.now() - brands.at < BRANDS_TTL_MS) return brands.domains;
  try {
    const domains = await fetchOfficialDomains(settings.apiBase);
    await chrome.storage.local.set({ brands: { at: Date.now(), domains } });
    return domains;
  } catch {
    return brands?.domains ?? [];
  }
}

const languageOf = (settings: GuardSettings) => resolveLanguage(settings.language, self.navigator.language);

function localVerdict(domain: string, action: GuardVerdict['action'], source: GuardVerdict['source']): GuardVerdict {
  return {
    action,
    source,
    domain,
    impersonated_brand: null,
    official_domains: [],
    reasons: [],
    evidence: [],
    headline: null,
    explanation: null,
    allow_override: true,
  };
}

async function captureScreenshot(windowId: number | undefined): Promise<string | null> {
  if (windowId === undefined) return null;
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 60 });
    return dataUrl.replace(/^data:image\/jpeg;base64,/, '');
  } catch {
    return null; // tab not visible or capture refused: the API still has the text
  }
}

async function checkGuardPage(page: PageFacts, sender: chrome.runtime.MessageSender): Promise<GuardVerdict> {
  const domain = hostnameOf(page.url);
  if (!domain) return localVerdict('', 'allow', 'trusted');
  const settings = await getSettings();
  const language = languageOf(settings);

  if (matchesDomain(domain, settings.trustedDomains)) return localVerdict(domain, 'allow', 'trusted');
  const official = await getOfficialDomains(settings);
  if (matchesDomain(domain, [...official, ...settings.companyDomains])) return localVerdict(domain, 'allow', 'allowlist');

  const cacheKey = `${domain}|${language}`;
  const cached = verdictCache.get(cacheKey);
  if (cached && Date.now() - cached.at < VERDICT_TTL_MS) return cached.verdict;

  const headers: Record<string, string> = settings.enrollmentCode ? { 'x-guard-enrollment': settings.enrollmentCode } : {};
  const base = { url: page.url, title: page.title.slice(0, 300), has_credential_field: true, language };
  try {
    // Rules first: instant, free, nothing but the URL and title leave the browser.
    const quick = await postCheckPage(settings.apiBase, base, headers);
    let verdict = quick;
    if (ENTERPRISE && quick.action !== 'block' && quick.source !== 'allowlist') {
      // Unknown domain with a credential field: only now are page text and a screenshot sent.
      const screenshot = await captureScreenshot(sender.tab?.windowId);
      verdict = await postAnalyzePage(
        settings.apiBase,
        {
          ...base,
          visible_text: page.visibleText.slice(0, 4000),
          form_action_domain: page.formActionDomain ?? undefined,
          field_kinds: page.fieldKinds,
          ...(screenshot ? { screenshot_base64: screenshot, screenshot_media_type: 'image/jpeg' } : {}),
        },
        headers,
      );
    }
    if (verdict.source !== 'rules_fallback') verdictCache.set(cacheKey, { at: Date.now(), verdict });
    return verdict;
  } catch {
    // Service unreachable: never silent on a credential page.
    return {
      ...localVerdict(domain, 'warn', 'offline'),
      headline: t(language, 'unverified_title'),
      explanation: t(language, 'unverified_body', { domain }),
      reasons: [{ code: 'unverified_credential_page', label: 'Unknown site asking for credentials' }],
    };
  }
}

async function getPageContext(sender: chrome.runtime.MessageSender): Promise<PageContext> {
  const settings = await getSettings();
  const domain = hostnameOf(sender.url ?? sender.tab?.url ?? '') ?? '';
  const official = await getOfficialDomains(settings);
  return {
    language: languageOf(settings),
    official: domain !== '' && matchesDomain(domain, [...official, ...settings.companyDomains]),
    trusted: domain !== '' && matchesDomain(domain, settings.trustedDomains),
  };
}

/** "Chrome · Windows": shown to the company admin in the member's device list. */
function deviceLabel() {
  const ua = self.navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Brave/.test(ua) ? 'Brave' : 'Chrome';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'ordinateur';
  return `${browser} · ${os}`;
}

async function enrollGuard(code: string) {
  const settings = await getSettings();
  const answer = await postEnroll(settings.apiBase, code.trim().toUpperCase(), deviceLabel());
  return saveSettings({
    // A personal code is single-use per device: keep the device token the API returned, not the code.
    enrollmentCode: answer.device_token ?? code.trim().toUpperCase(),
    organizationName: answer.organization_name,
    companyDomains: answer.login_domains,
    ...(answer.default_language && settings.language === 'auto'
      ? { language: answer.default_language as GuardSettings['language'] }
      : {}),
  });
}

/** Same shape the API accepts: a bare hostname, never a URL. */
const DOMAIN_PATTERN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

async function sendGuardFeedback(message: Extract<GuardMessage, { type: 'guard:feedback' }>) {
  const domain = message.domain.toLowerCase();
  if (!DOMAIN_PATTERN.test(domain)) throw new Error('invalid domain');
  const settings = await getSettings();
  return postFeedback(settings.apiBase, domain, message.choice, message.verdictAction);
}

async function sendGuardOverride() {
  const settings = await getSettings();
  const headers: Record<string, string> = settings.enrollmentCode ? { 'x-guard-enrollment': settings.enrollmentCode } : {};
  return postOverride(settings.apiBase, headers);
}

async function handleGuardMessage(message: GuardMessage, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (message.type) {
    case 'guard:check-page':
      return checkGuardPage(message.page, sender);
    case 'guard:page-context':
      return getPageContext(sender);
    case 'guard:open-real-site':
      if (sender.tab?.id !== undefined && /^[a-z0-9.-]+$/i.test(message.domain)) {
        await chrome.tabs.update(sender.tab.id, { url: `https://${message.domain}/` });
      }
      return null;
    case 'guard:trust-site': {
      const settings = await getSettings();
      const trusted = [...new Set([...settings.trustedDomains, message.domain])];
      return saveSettings({ trustedDomains: trusted });
    }
    case 'guard:get-settings':
      return getSettings();
    case 'guard:save-settings':
      return saveSettings(message.settings);
    case 'guard:enroll':
      return enrollGuard(message.code);
    case 'guard:feedback':
      return sendGuardFeedback(message);
    case 'guard:override':
      return sendGuardOverride();
  }
}

chrome.runtime.onMessage.addListener((message: GuardMessage, sender, sendResponse) => {
  handleGuardMessage(message, sender)
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error: Error) => sendResponse({ ok: false, error: error.message }));
  return true; // async response
});

/** IT can push the enrollment code through Chrome Enterprise policy (managed storage). */
async function applyManagedEnrollment() {
  try {
    const { enrollmentCode } = await chrome.storage.managed.get('enrollmentCode');
    if (typeof enrollmentCode !== 'string' || !enrollmentCode.trim()) return;
    const settings = await getSettings();
    if (settings.enrollmentCode !== enrollmentCode.trim().toUpperCase()) await enrollGuard(enrollmentCode);
  } catch {
    // No policy on this browser, or the API is unreachable: retried at next startup.
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void getSettings().then(getOfficialDomains);
  void updateEnterpriseGate().then(applyManagedEnrollment);
});
chrome.runtime.onStartup.addListener(() => void updateEnterpriseGate().then(applyManagedEnrollment));
chrome.storage.onChanged.addListener((_changes, area) => {
  if (area === 'managed') void applyManagedEnrollment();
});
