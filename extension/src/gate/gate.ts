import { isRtl, resolveLanguage, t } from '../shared/i18n';
import type { GuardMessage, GuardSettings } from '../shared/types';

// Enterprise edition: shown instead of every page until a company code is set.
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const requested = decodeURIComponent(location.hash.slice(1));
const target = /^https?:\/\//i.test(requested) ? requested : null;

async function send<T>(message: GuardMessage): Promise<T> {
  const answer = await chrome.runtime.sendMessage(message);
  if (!answer?.ok) throw new Error(answer?.error ?? 'error');
  return answer.result as T;
}

void send<GuardSettings>({ type: 'guard:get-settings' }).then((settings) => {
  const lang = resolveLanguage(settings.language, navigator.language);
  document.documentElement.lang = lang === 'aeb-Latn' ? 'aeb' : lang;
  document.body.dir = isRtl(lang) ? 'rtl' : 'ltr';
  $('gate-title').textContent = t(lang, 'gate_title');
  $('gate-body').textContent = t(lang, 'gate_body');
  $<HTMLInputElement>('gate-code').placeholder = t(lang, 'popup_enroll_placeholder');
  $('gate-button').textContent = t(lang, 'popup_enroll_button');
  $('gate-error').textContent = t(lang, 'popup_enroll_error');
  $('gate-help').textContent = t(lang, 'gate_help');
  if (target) $('gate-target').textContent = target;
  // Already enrolled (e.g. code pushed by policy meanwhile): go on.
  if (settings.enrollmentCode && target) location.replace(target);
});

$('gate-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('gate-error').hidden = true;
  try {
    await send<GuardSettings>({ type: 'guard:enroll', code: $<HTMLInputElement>('gate-code').value });
    location.replace(target ?? 'https://cho9chmen.tech/install');
  } catch (error) {
    const settings = await send<GuardSettings>({ type: 'guard:get-settings' });
    const lang = resolveLanguage(settings.language, navigator.language);
    $('gate-error').textContent = t(lang, String(error).includes('409') ? 'popup_enroll_limit' : 'popup_enroll_error');
    $('gate-error').hidden = false;
  }
});
