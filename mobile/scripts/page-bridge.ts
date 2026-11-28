/**
 * Runs inside the protected browser's WebView, before each page loads.
 * Bundled by scripts/build-guard.mjs with the extension's guard rules (one source of truth).
 * It reports field kinds and the kind of a typed number to the app; never a typed value.
 */
import { classifyField, findSensitiveFields } from '../../extension/src/guard/fields';
import { detectSensitiveNumber } from '../../extension/src/guard/sensitive-number';

type GuardState = 'unknown' | 'pending' | 'allow' | 'warn' | 'block' | 'overridden';

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage(message: string): void };
    __cho9chmen?: { setGuardState(state: GuardState): void };
  }
}

(() => {
  if (window.__cho9chmen) return;
  let state: GuardState = 'unknown';
  const post = (message: object) => window.ReactNativeWebView?.postMessage(JSON.stringify(message));

  function collectPageFacts(field: HTMLInputElement) {
    let formActionDomain: string | null = null;
    const action = field.form?.getAttribute('action');
    if (action) {
      try {
        formActionDomain = new URL(action, location.href).hostname.replace(/^www\./, '');
      } catch {
        formActionDomain = null;
      }
    }
    const kinds = [...new Set(findSensitiveFields().map((f) => classifyField(f)).filter((k) => k !== null))];
    return {
      title: document.title,
      fieldKinds: kinds,
      formActionDomain,
      visibleText: (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 4000),
    };
  }

  window.__cho9chmen = {
    setGuardState(next) {
      state = next;
      if (next === 'block') {
        for (const f of findSensitiveFields()) f.value = ''; // write only, never read
        (document.activeElement as HTMLElement | null)?.blur();
      }
    },
  };

  document.addEventListener(
    'focusin',
    (event) => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement) || !classifyField(field)) return;
      if (state === 'block') {
        field.blur();
        post({ type: 'guard:blocked-focus' });
      } else if (state === 'unknown') {
        state = 'pending';
        post({ type: 'guard:credential-focus', page: collectPageFacts(field) });
      }
    },
    true,
  );

  const stopTyping = (event: Event) => {
    if (!classifyField(event.target) || (state !== 'pending' && state !== 'block')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  for (const type of ['beforeinput', 'paste', 'drop']) document.addEventListener(type, stopTyping, true);

  document.addEventListener(
    'submit',
    (event) => {
      if (state === 'block' && findSensitiveFields(event.target as HTMLFormElement).length > 0) {
        event.preventDefault();
        event.stopImmediatePropagation();
        post({ type: 'guard:blocked-focus' });
      }
    },
    true,
  );

  // Code / card / ID guard: only the kind leaves this function.
  let timer: number | undefined;
  const onEditable = (event: Event) => {
    const t = event.target;
    let typed: string | null = null;
    if (t instanceof HTMLTextAreaElement) typed = t.value;
    else if (t instanceof HTMLInputElement && ['text', 'search', 'tel', 'number', ''].includes(t.type) && !classifyField(t)) typed = t.value;
    else if (t instanceof HTMLElement && t.isContentEditable) typed = t.innerText;
    if (typed === null) return;
    const pasted = event instanceof ClipboardEvent ? event.clipboardData?.getData('text') : undefined;
    const node = t as HTMLElement;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      let ctx: HTMLElement | null = node;
      for (let i = 0; i < 8 && ctx; i++) {
        ctx = ctx.parentElement;
        if (ctx && ctx.innerText.length > 300) break;
      }
      const kind = detectSensitiveNumber({ typed: pasted ?? typed ?? '', context: (ctx?.innerText ?? '').slice(-600) });
      post({ type: 'guard:sensitive-number', kind });
    }, 250);
  };
  document.addEventListener('input', onEditable, true);
  document.addEventListener('paste', onEditable, true);
})();
