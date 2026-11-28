/**
 * On-device code / card / ID-number check for the "Ma tab3ath 7atta code!" guard.
 * Runs entirely in the browser: the typed text never leaves this function, only the kind does.
 * Shared by the extension and the mobile protected browser (keep the rules in this one file).
 * Plain TypeScript (no enums): eval/ runs it with `node --experimental-strip-types`.
 */

export type SensitiveKind = 'otp' | 'card' | 'national_id';

export interface SensitiveNumberInput {
  /** What the user is typing or pasting (chat box, form field). */
  typed: string;
  /** Last message received in the conversation, when known (e.g. "ab3athli el code"). */
  context?: string | null;
}

// Arabic-Indic (U+0660) and Eastern Arabic-Indic (U+06F0) digits → ASCII.
const toAsciiDigits = (text: string) =>
  text.replace(/[٠-٩۰-۹]/g, (ch) => String((ch.charCodeAt(0) & 0xf) % 10));

const CODE_WORDS = /\b(code|codes|kod|otp|2fa|pin|one[- ]time)\b|رمز|الرمز|كود|الكود/i;
// "code" that is not a secret: postal code, wifi, promo, door ("bab"), highway code, code review.
const NOT_SECRET_CODE = /\b(postal|postale|zip|wifi|wi-fi|promo|porte|bab|route|review)\b|البريدي/i;
const ID_WORDS = /\b(cin|identity card|id card|national id|id number)\b|carte d['’]identit|بطاقة التعريف|ب\.ت\.و|الهوية/i;

const LABEL_BEFORE = /(page|room|salle|chambre|bus|n°|#|commande|order|invoice|facture|dossier|tracking|flight|vol|version|ligne|chapitre)\s*:?\s*$/i;
const UNIT_AFTER = /^\s*(dt|tnd|dinars?|millimes?|%|h\b|h\d|min\b|km|kg|degr|followers|دينار|د\.?ت)/i;

/** Digit runs, allowing single spaces or dashes between groups ("482 913", "5555-5555-…"). */
const DIGIT_RUN = /\d(?:[ -]?\d)*/g;

export function luhnCheck(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return digits.length > 0 && sum % 10 === 0;
}

/** "Asks for a code" signal: a code word that isn't a postal/wifi/promo/door code. */
function mentionsSecretCode(text: string): boolean {
  return CODE_WORDS.test(text) && !NOT_SECRET_CODE.test(text);
}

interface DigitRun {
  digits: string;
  groups: string[];
  before: string;
  after: string;
}

function findDigitRuns(text: string): DigitRun[] {
  const runs: DigitRun[] = [];
  for (const match of text.matchAll(DIGIT_RUN)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const prev = text[start - 1] ?? '';
    const next = text[end] ?? '';
    // Part of a word ("cafe2026", "A5582K", "TN59…") or of a decimal/date/time ("87.500", "12/05", "14:30").
    if (/[\p{L}.,/:]/u.test(prev) || /[\p{L}.,/:]/u.test(next)) continue;
    // International phone number.
    if (prev === '+' || /\b00$/.test(text.slice(0, start).trimEnd())) continue;
    runs.push({
      digits: match[0].replace(/[ -]/g, ''),
      groups: match[0].split(/[ -]/),
      before: text.slice(Math.max(0, start - 20), start),
      after: text.slice(end, end + 12),
    });
  }
  return runs;
}

/** 8 digits written like a Tunisian phone number: "22 123 456" (2-3-3) or "20 20 20 20" (2-2-2-2). */
const isPhoneShaped = (run: DigitRun) =>
  run.digits.length === 8 && (run.groups.join('-').match(/^\d{2}-\d{3}-\d{3}$/) !== null || run.groups.length === 4);

export function detectSensitiveNumber({ typed, context }: SensitiveNumberInput): SensitiveKind | null {
  const text = toAsciiDigits(typed);
  const ctx = toAsciiDigits(context ?? '');
  const runs = findDigitRuns(text).filter(
    (r) => !LABEL_BEFORE.test(r.before) && !UNIT_AFTER.test(r.after),
  );
  if (runs.length === 0) return null;

  if (runs.some((r) => r.digits.length >= 13 && r.digits.length <= 19 && luhnCheck(r.digits))) {
    return 'card';
  }

  // The typed text decides when it talks about a code; otherwise the incoming message does.
  const codeAsked = CODE_WORDS.test(text) ? mentionsSecretCode(text) : mentionsSecretCode(ctx);
  const idAsked = ID_WORDS.test(text) || ID_WORDS.test(ctx);
  const onlyNumber = (r: DigitRun) => text.replace(/[^\d]/g, '') === r.digits && !/\p{L}/u.test(text);

  const codeLike = runs.filter((r) => r.digits.length >= 4 && r.digits.length <= 8 && !isPhoneShaped(r));
  if (codeAsked && codeLike.length > 0) return 'otp';
  if (idAsked && runs.some((r) => r.digits.length === 8)) return 'national_id';
  // A bare 6-digit number pasted alone is almost always a one-time code.
  if (codeLike.some((r) => r.digits.length === 6 && onlyNumber(r))) return 'otp';
  return null;
}
