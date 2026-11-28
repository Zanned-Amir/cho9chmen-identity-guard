import ar from '../../_locales/ar/messages.json';
import en from '../../_locales/en/messages.json';
import fr from '../../_locales/fr/messages.json';
import darja from './darja.json';
import type { GuardLanguage, LanguageSetting } from './types';

type Table = Record<string, { message: string }>;
const TABLES: Record<GuardLanguage, Table> = { fr, en, ar, 'aeb-Latn': darja };

export type MessageKey = keyof typeof fr;

/** chrome.i18n can't switch language at runtime, so the same _locales tables are bundled. */
export function t(language: GuardLanguage, key: MessageKey | string, params: Record<string, string> = {}): string {
  const raw = TABLES[language][key]?.message ?? TABLES.fr[key]?.message ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => params[name] ?? '');
}

export function resolveLanguage(setting: LanguageSetting, browserLanguage: string): GuardLanguage {
  if (setting !== 'auto') return setting;
  const lang = browserLanguage.toLowerCase();
  if (lang.startsWith('ar')) return 'ar';
  if (lang.startsWith('en')) return 'en';
  return 'fr';
}

export const isRtl = (language: GuardLanguage) => language === 'ar';
