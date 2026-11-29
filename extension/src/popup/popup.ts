import { isRtl, resolveLanguage, t } from '../shared/i18n';
import type { GuardLanguage, GuardMessage, GuardSettings } from '../shared/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function send<T>(message: GuardMessage): Promise<T> {
  const answer = await chrome.runtime.sendMessage(message);
  if (!answer?.ok) throw new Error(answer?.error ?? 'error');
  return answer.result as T;
}

let reportState: 'sent' | 'failed' | null = null;

/** Domain of the active tab (host_permissions already expose its URL; no "tabs" permission). */
async function activeTabDomain(): Promise<string | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const url = new URL(tab?.url ?? '');
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.hostname : null;
  } catch {
    return null;
  }
}

async function renderReport(lang: GuardLanguage) {
  const button = $<HTMLButtonElement>('report-button');
  const domain = await activeTabDomain();
  button.disabled = domain === null || reportState === 'sent';
  if (domain === null) $('report-note').textContent = t(lang, 'popup_report_unavailable');
  button.onclick = async () => {
    if (!domain) return;
    button.disabled = true;
    try {
      // The block decision isn't known here; reporting from the popup means the page was let through.
      await send({ type: 'guard:feedback', domain, choice: 'should_block', verdictAction: 'allow' });
      reportState = 'sent';
      $('report-note').textContent = t(lang, 'popup_report_done', { domain });
    } catch {
      reportState = 'failed';
      button.disabled = false;
      $('report-note').textContent = t(lang, 'popup_report_unavailable');
    }
  };
}

function render(settings: GuardSettings) {
  const lang: GuardLanguage = resolveLanguage(settings.language, navigator.language);
  document.documentElement.lang = lang === 'aeb-Latn' ? 'aeb' : lang;
  document.body.dir = isRtl(lang) ? 'rtl' : 'ltr';

  $('status-text').textContent = settings.organizationName
    ? t(lang, 'popup_status_company', { company: settings.organizationName })
    : t(lang, 'popup_status_active');
  $('language-label').textContent = t(lang, 'popup_language');
  $('language-auto').textContent = t(lang, 'popup_language_auto');
  $<HTMLSelectElement>('language').value = settings.language;

  $('enroll-label').textContent = t(lang, 'popup_enroll_title');
  $<HTMLInputElement>('enroll-code').placeholder = t(lang, 'popup_enroll_placeholder');
  $('enroll-button').textContent = t(lang, 'popup_enroll_button');
  $('enroll-form').hidden = settings.enrollmentCode !== null;
  const leave = $('leave-company');
  leave.hidden = settings.enrollmentCode === null;
  leave.textContent = t(lang, 'popup_leave_company');
  $('enroll-error').textContent = t(lang, 'popup_enroll_error');

  $('trusted-label').textContent = t(lang, 'popup_trusted');
  const list = $('trusted');
  list.replaceChildren();
  if (settings.trustedDomains.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = t(lang, 'popup_trusted_none');
    list.append(li);
  }
  for (const domain of settings.trustedDomains) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = domain;
    name.dir = 'ltr';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = t(lang, 'popup_remove');
    remove.addEventListener('click', async () => {
      render(await send<GuardSettings>({
        type: 'guard:save-settings',
        settings: { trustedDomains: settings.trustedDomains.filter((d) => d !== domain) },
      }));
    });
    li.append(name, remove);
    list.append(li);
  }

  $('report-label').textContent = t(lang, 'popup_report_title');
  $('report-button').textContent = t(lang, 'popup_report_button');
  if (!reportState) $('report-note').textContent = t(lang, 'popup_report_hint');
  void renderReport(lang);

  $('api-label').textContent = t(lang, 'popup_api');
  $<HTMLInputElement>('api-url').value = settings.apiBase;
  $('api-save').textContent = t(lang, 'popup_save');
  $('privacy').textContent = t(lang, 'popup_privacy');
}

$<HTMLSelectElement>('language').addEventListener('change', async (e) => {
  const language = (e.target as HTMLSelectElement).value as GuardSettings['language'];
  render(await send<GuardSettings>({ type: 'guard:save-settings', settings: { language } }));
});

$('enroll-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = $<HTMLInputElement>('enroll-code').value;
  $('enroll-error').hidden = true;
  try {
    render(await send<GuardSettings>({ type: 'guard:enroll', code }));
  } catch (error) {
    const settings = await send<GuardSettings>({ type: 'guard:get-settings' });
    const lang = resolveLanguage(settings.language, navigator.language);
    $('enroll-error').textContent = t(lang, String(error).includes('409') ? 'popup_enroll_limit' : 'popup_enroll_error');
    $('enroll-error').hidden = false;
  }
});

$('leave-company').addEventListener('click', async () => {
  render(await send<GuardSettings>({
    type: 'guard:save-settings',
    settings: { enrollmentCode: null, organizationName: null, companyDomains: [] },
  }));
});

$('api-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const apiBase = $<HTMLInputElement>('api-url').value.trim().replace(/\/$/, '');
  render(await send<GuardSettings>({ type: 'guard:save-settings', settings: { apiBase } }));
});

void send<GuardSettings>({ type: 'guard:get-settings' }).then(render);
