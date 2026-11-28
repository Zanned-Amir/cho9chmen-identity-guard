import type { FieldKind } from '../shared/types';

// Attributes and labels only: the field's value is never read here.
const OTP_HINT = /\b(otp|one.?time|2fa|totp|sms.?code|verification.?code|code.?(sms|de.?v[ée]rification|re[çc]u|confirmation))\b|رمز|كود/i;
const CARD_HINT = /\b(card.?number|cardnumber|cc.?num|num[ée]ro.?de.?carte|cvv|cvc|csc|expir)/i;
const ID_HINT = /\b(cin|national.?id|id.?card|identity.?card|carte.?d.?identit)|بطاقة التعريف/i;

function describeField(input: HTMLInputElement): string {
  const label = input.labels?.[0]?.textContent ?? '';
  return [input.name, input.id, input.placeholder, input.getAttribute('aria-label'), label].join(' ');
}

/** The kind of identity a field asks for, or null for an ordinary field. */
export function classifyField(el: EventTarget | null): FieldKind | null {
  if (!(el instanceof HTMLInputElement) || el.disabled || el.readOnly) return null;
  const type = el.type.toLowerCase();
  if (type === 'password') return 'password';
  if (!['text', 'tel', 'number', 'email', ''].includes(type)) return null;
  const autocomplete = (el.autocomplete || el.getAttribute('autocomplete') || '').toLowerCase();
  if (autocomplete.includes('one-time-code')) return 'otp';
  if (/cc-(number|csc|exp)/.test(autocomplete)) return 'card';
  if (type === 'email') return null;
  const text = describeField(el);
  if (CARD_HINT.test(text)) return 'card';
  if (OTP_HINT.test(text)) return 'otp';
  if (ID_HINT.test(text)) return 'national_id';
  return null;
}

export function findSensitiveFields(root: ParentNode = document): HTMLInputElement[] {
  return [...root.querySelectorAll('input')].filter((el) => classifyField(el) !== null);
}
