import { classifyField, findSensitiveFields } from '../guard/fields';
import { detectSensitiveNumber, type SensitiveKind } from '../guard/sensitive-number';
import { hostnameOf } from '../shared/domain';
import type { GuardLanguage, GuardMessage, GuardVerdict, PageContext, PageFacts } from '../shared/types';
import {
  hideBlockScreen,
  hideCheckingBar,
  hideCodeBanner,
  showBlockScreen,
  showCheckingBar,
  showCodeBanner,
  showWarningBanner,
} from './ui';

const CODE_CHECK_DELAY_MS = 250;

let language: GuardLanguage = 'fr';
let context: PageContext | null = null;
let verdict: GuardVerdict | null = null;
let pending: Promise<GuardVerdict | null> | null = null;
let overridden = false;
let warningShown = false;
let dismissedCodeKind: SensitiveKind | null = null;

async function sendGuardMessage<T>(message: GuardMessage): Promise<T | null> {
  try {
    const answer = await chrome.runtime.sendMessage(message);
    return answer?.ok ? (answer.result as T) : null;
  } catch {
    return null; // extension reloaded or worker unavailable
  }
}

const isBlocked = () => verdict?.action === 'block' && !overridden;
const typingPaused = () => pending !== null || isBlocked();

// ---------------------------------------------------------------- credential firewall

/** URL, title, field kinds, form target and visible text. Field values are never read. */
function collectPageFacts(field: HTMLInputElement): PageFacts {
  let formActionDomain: string | null = null;
  const action = field.form?.getAttribute('action');
  if (action) formActionDomain = hostnameOf(new URL(action, location.href).href);
  const kinds = [...new Set(findSensitiveFields().map((f) => classifyField(f)).filter((k) => k !== null))];
  return {
    url: location.href,
    title: document.title,
    fieldKinds: kinds,
    formActionDomain,
    visibleText: (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 4000),
  };
}

/** Reports "this site is legitimate" for the current domain; true when the API took it. */
async function reportGuardMistake(v: GuardVerdict): Promise<boolean> {
  const answer = await sendGuardMessage<{ received: boolean }>({
    type: 'guard:feedback',
    domain: v.domain || location.hostname,
    choice: 'legitimate',
    verdictAction: v.action,
  });
  return answer?.received === true;
}

function applyVerdict(v: GuardVerdict) {
  verdict = v;
  if (v.action === 'block' && !overridden) {
    // Clear anything a password manager may have autofilled (writing, never reading).
    for (const f of findSensitiveFields()) f.value = '';
    (document.activeElement as HTMLElement | null)?.blur();
    showBlockScreen(language, v, {
      onRealSite: (domain) => void sendGuardMessage({ type: 'guard:open-real-site', domain }),
      onLeave: () => history.length > 1 ? history.back() : location.replace('about:blank'),
      onContinue: () => {
        overridden = true;
        hideBlockScreen();
        void sendGuardMessage({ type: 'guard:override' });
      },
      onReportMistake: () => reportGuardMistake(v),
    });
  } else if (v.action === 'warn' && !warningShown) {
    warningShown = true;
    showWarningBanner(language, v, () => undefined, () => reportGuardMistake(v));
  }
}

function ensureVerdict(field: HTMLInputElement) {
  if (verdict || pending || context?.official || context?.trusted) return;
  showCheckingBar(language);
  pending = sendGuardMessage<GuardVerdict>({ type: 'guard:check-page', page: collectPageFacts(field) });
  pending
    .then((v) => {
      pending = null;
      hideCheckingBar();
      if (v) applyVerdict(v);
    })
    .catch(() => {
      pending = null;
      hideCheckingBar();
    });
}

document.addEventListener(
  'focusin',
  (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || !classifyField(field)) return;
    if (isBlocked() && verdict) {
      field.blur();
      applyVerdict(verdict);
      return;
    }
    ensureVerdict(field);
  },
  true,
);

/** Keeps characters out of sensitive fields while checking, and on blocked pages. */
function stopTyping(event: Event) {
  if (!classifyField(event.target) || !typingPaused()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
for (const type of ['beforeinput', 'paste', 'drop']) document.addEventListener(type, stopTyping, true);

document.addEventListener(
  'submit',
  (event) => {
    const form = event.target as HTMLFormElement;
    if (isBlocked() && findSensitiveFields(form).length > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (verdict) applyVerdict(verdict);
    }
  },
  true,
);

// ---------------------------------------------------------------- code / card / ID guard (on-device)

type Editable = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

function editableOf(target: EventTarget | null): Editable | null {
  if (target instanceof HTMLTextAreaElement) return target;
  if (target instanceof HTMLInputElement) {
    return ['text', 'search', 'tel', 'number', ''].includes(target.type) && !classifyField(target) ? target : null;
  }
  if (target instanceof HTMLElement && target.isContentEditable) return target;
  return null;
}

/** Recent conversation text near the input (e.g. "ab3athli el code elli jek"), used only on the device. */
function nearbyConversation(node: HTMLElement): string {
  let el: HTMLElement | null = node;
  for (let i = 0; i < 8 && el; i++) {
    el = el.parentElement;
    if (el && el.innerText.length > 300) break;
  }
  return (el?.innerText ?? '').slice(-600);
}

let codeTimer: number | undefined;
function checkTypedNumber(target: Editable, pasted?: string) {
  window.clearTimeout(codeTimer);
  codeTimer = window.setTimeout(() => {
    const typed = pasted ?? ('value' in target ? target.value : target.innerText);
    // Only the kind leaves this call; the text itself stays here.
    const kind = detectSensitiveNumber({ typed, context: nearbyConversation(target) });
    if (!kind) {
      dismissedCodeKind = null;
      hideCodeBanner();
    } else if (kind !== dismissedCodeKind) {
      showCodeBanner(language, kind, () => {
        dismissedCodeKind = kind;
      });
    }
  }, CODE_CHECK_DELAY_MS);
}

function onEditableInput(event: Event) {
  if (context?.official || context?.trusted) return;
  const target = editableOf(event.target);
  if (!target) return;
  const pasted = event instanceof ClipboardEvent ? (event.clipboardData?.getData('text') ?? undefined) : undefined;
  checkTypedNumber(target, pasted);
}
document.addEventListener('input', onEditableInput, true);
document.addEventListener('paste', onEditableInput, true);

// ---------------------------------------------------------------- start

void sendGuardMessage<PageContext>({ type: 'guard:page-context' }).then((ctx) => {
  if (!ctx) return;
  context = ctx;
  language = ctx.language;
  // A credential field may already be focused when the script starts.
  const active = document.activeElement;
  if (active instanceof HTMLInputElement && classifyField(active)) ensureVerdict(active);
});
