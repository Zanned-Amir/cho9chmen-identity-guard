import { isRtl, t } from '../shared/i18n';
import type { GuardLanguage, GuardVerdict } from '../shared/types';
import type { SensitiveKind } from '../guard/sensitive-number';
import { GUARD_CSS } from './styles';

const SVG_NS = 'http://www.w3.org/2000/svg';

type Child = Node | string | null | false | undefined;

function el(tag: string, attrs: Record<string, string> = {}, children: Child[] = []): HTMLElement {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  for (const c of children) if (c) node.append(c);
  return node;
}

function svg(viewBox: string, size: number, paths: Record<string, string>[]): SVGSVGElement {
  const root = document.createElementNS(SVG_NS, 'svg');
  root.setAttribute('viewBox', viewBox);
  root.setAttribute('width', String(size));
  root.setAttribute('height', String(size));
  root.setAttribute('aria-hidden', 'true');
  for (const attrs of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v);
    root.append(p);
  }
  return root;
}

/** The Cho9chmen mark (same art as docs/brand). */
const brandMark = (size: number) =>
  svg('0 0 48 48', size, [
    { d: 'M11 5.5h26a3 3 0 0 1 3 3v12.8c0 10.7-6.6 18.7-16 22.7-9.4-4-16-12-16-22.7V8.5a3 3 0 0 1 3-3Z', fill: '#0D2853' },
    { d: 'M24 11a7.6 7.6 0 1 1 0 15.2A7.6 7.6 0 0 1 24 11Zm0 3.7a2.45 2.45 0 0 0-1.1 4.64l-.62 3.66h3.44l-.62-3.66A2.45 2.45 0 0 0 24 14.7Z', fill: '#F58219', 'fill-rule': 'evenodd' },
    { d: 'M29.2 18.6v6.6c0 5.9-3.1 9.6-8.4 10.9', fill: 'none', stroke: '#F58219', 'stroke-width': '4.8' },
  ]);

const alertIcon = (size: number) =>
  svg('0 0 24 24', size, [
    { d: 'M12 3 2.5 20h19L12 3Z', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linejoin': 'round' },
    { d: 'M12 10v4.5M12 17.2v.3', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' },
  ]);

let fontsLoaded = false;
/** Fonts are bundled in the extension: a remote font request would leak the page being visited. */
function loadGuardFonts() {
  if (fontsLoaded) return;
  fontsLoaded = true;
  const faces: [string, string, string][] = [
    ['C9 Instrument', 'fonts/InstrumentSans-SemiBold.ttf', '600'],
    ['C9 Instrument', 'fonts/InstrumentSans-Bold.ttf', '700'],
    ['C9 Inter', 'fonts/inter-latin-wght-normal.woff2', '400 700'],
    ['C9 Inter', 'fonts/inter-latin-ext-wght-normal.woff2', '400 700'],
    ['C9 Cairo', 'fonts/cairo-arabic-400-normal.woff2', '400'],
    ['C9 Cairo', 'fonts/cairo-arabic-600-normal.woff2', '600'],
    ['C9 Cairo', 'fonts/cairo-arabic-700-normal.woff2', '700'],
  ];
  for (const [family, file, weight] of faces) {
    const face = new FontFace(family, `url(${chrome.runtime.getURL(file)})`, { weight, display: 'swap' });
    document.fonts.add(face);
    face.load().catch(() => undefined);
  }
}

let shadow: ShadowRoot | null = null;

/** Closed shadow root: page scripts and CSS can't reach, hide or restyle the guard's UI. */
function guardRoot(): ShadowRoot {
  if (shadow?.host.isConnected) return shadow;
  loadGuardFonts();
  const host = document.createElement('cho9chmen-guard');
  host.style.cssText = 'all: initial; position: fixed; inset: 0 auto auto 0; width: 0; height: 0; z-index: 2147483647;';
  (document.body ?? document.documentElement).append(host);
  shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = GUARD_CSS;
  shadow.append(style);
  return shadow;
}

function mount(id: string, node: HTMLElement, language: GuardLanguage) {
  const root = guardRoot();
  unmount(id);
  node.dataset.c9 = id;
  node.classList.add('c9');
  node.setAttribute('dir', isRtl(language) ? 'rtl' : 'ltr');
  node.setAttribute('lang', language === 'aeb-Latn' ? 'aeb' : language);
  root.append(node);
}

export function unmount(id: string) {
  shadow?.querySelector(`[data-c9="${id}"]`)?.remove();
}

// ---------------------------------------------------------------- checking bar

export function showCheckingBar(language: GuardLanguage) {
  mount(
    'checking',
    el('div', { class: 'c9-bar', role: 'status', 'aria-live': 'polite' }, [
      el('span', { class: 'c9-spinner' }),
      el('div', {}, [t(language, 'checking'), el('small', {}, [t(language, 'checking_hint')])]),
    ]),
    language,
  );
}

export const hideCheckingBar = () => unmount('checking');

// ---------------------------------------------------------------- "got this wrong"

/** Text link that reports a mistake once, then turns into a thank-you line. */
function feedbackLink(language: GuardLanguage, onReport: () => Promise<boolean>): HTMLElement {
  const link = el('button', { class: 'c9-link c9-feedback', type: 'button' }, [t(language, 'feedback_mistake')]);
  link.addEventListener('click', async () => {
    link.setAttribute('disabled', '');
    const sent = await onReport();
    const note = el('p', { class: 'c9-note', role: 'status', dir: 'auto' }, [
      t(language, sent ? 'feedback_thanks' : 'feedback_failed'),
    ]);
    link.replaceWith(note);
  });
  return link;
}

// ---------------------------------------------------------------- block screen

function reasonText(language: GuardLanguage, code: string, label: string, verdict: GuardVerdict): string {
  // AI-written signals are already in the user's language; known rule codes get our own copy.
  if (code === 'ai_signal') return label;
  const params = { domain: verdict.domain, brand: verdict.impersonated_brand ?? '' };
  const text = t(language, `reason_${code}`, params);
  return text === `reason_${code}` ? label : text;
}

export function showBlockScreen(
  language: GuardLanguage,
  verdict: GuardVerdict,
  actions: {
    onRealSite: (domain: string) => void;
    onLeave: () => void;
    onContinue: () => void;
    onReportMistake: () => Promise<boolean>;
  },
) {
  const realDomain = verdict.official_domains[0] ?? null;
  const reasons = [
    ...verdict.reasons.map((r) => reasonText(language, r.code, r.label, verdict)),
    ...verdict.evidence,
  ].filter((r, i, all) => r && all.indexOf(r) === i);

  const primary = realDomain
    ? el('button', { class: 'c9-btn', type: 'button' }, [t(language, 'go_real_site')])
    : el('button', { class: 'c9-btn', type: 'button' }, [t(language, 'leave_page')]);
  primary.addEventListener('click', () => (realDomain ? actions.onRealSite(realDomain) : actions.onLeave()));

  const cont = verdict.allow_override ? el('button', { class: 'c9-link', type: 'button' }, [t(language, 'continue_anyway')]) : null;
  cont?.addEventListener('click', actions.onContinue);

  const overlay = el('div', { class: 'c9-overlay', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'c9-block-title' }, [
    el('div', { class: 'c9-card' }, [
      el('div', { class: 'c9-strip' }, [alertIcon(18), t(language, 'blocked_overline')]),
      el('div', { class: 'c9-body' }, [
        el('h2', { class: 'c9-title', id: 'c9-block-title', dir: 'auto' }, [verdict.headline ?? t(language, 'blocked_overline')]),
        verdict.explanation && el('p', { class: 'c9-text', dir: 'auto' }, [verdict.explanation]),
        el('div', { class: 'c9-compare' }, [
          el('div', { class: 'c9-compare-row' }, [
            el('span', {}, [t(language, 'this_page')]),
            el('span', { class: 'c9-domain bad' }, [verdict.domain]),
          ]),
          realDomain &&
            el('div', { class: 'c9-compare-row' }, [
              el('span', {}, [t(language, 'real_site')]),
              el('span', { class: 'c9-domain good' }, [realDomain]),
            ]),
        ]),
        reasons.length > 0 && el('p', { class: 'c9-label' }, [t(language, 'why_blocked')]),
        reasons.length > 0 && el('ul', { class: 'c9-list' }, reasons.slice(0, 6).map((r) => el('li', { dir: 'auto' }, [r]))),
        el('div', { class: 'c9-actions' }, [primary, cont]),
        el('div', { class: 'c9-feedback-row' }, [feedbackLink(language, actions.onReportMistake)]),
      ]),
      el('div', { class: 'c9-footer' }, [brandMark(20), t(language, 'protected_by')]),
    ]),
  ]);
  mount('block', overlay, language);
  primary.focus();
}

export const hideBlockScreen = () => unmount('block');

// ---------------------------------------------------------------- banners

function banner(
  id: string,
  language: GuardLanguage,
  parts: { overline: string; title: string; body: string | null; buttons: HTMLElement[] },
) {
  const node = el('div', { class: 'c9-banner', role: 'alert' }, [
    el('div', { class: 'c9-banner-head' }, [
      el('span', { class: 'c9-banner-icon' }, [alertIcon(18)]),
      el('div', {}, [el('div', { class: 'c9-overline' }, [parts.overline]), el('h2', { dir: 'auto' }, [parts.title])]),
    ]),
    parts.body && el('p', { dir: 'auto' }, [parts.body]),
    el('div', { class: 'c9-actions' }, parts.buttons),
  ]);
  mount(id, node, language);
}

export function showWarningBanner(
  language: GuardLanguage,
  verdict: GuardVerdict,
  onDismiss: () => void,
  onReportMistake: () => Promise<boolean>,
) {
  const ok = el('button', { class: 'c9-btn', type: 'button' }, [t(language, 'warn_continue')]);
  ok.addEventListener('click', () => {
    unmount('warning');
    onDismiss();
  });
  banner('warning', language, {
    overline: t(language, 'warn_overline'),
    title: verdict.headline ?? t(language, 'warn_title_default'),
    body: verdict.explanation,
    buttons: [feedbackLink(language, onReportMistake), ok],
  });
}

const CODE_COPY: Record<SensitiveKind, [string, string]> = {
  otp: ['code_otp_title', 'code_otp_body'],
  card: ['code_card_title', 'code_card_body'],
  national_id: ['code_id_title', 'code_id_body'],
};

export function showCodeBanner(language: GuardLanguage, kind: SensitiveKind, onDismiss: () => void) {
  const ok = el('button', { class: 'c9-btn', type: 'button' }, [t(language, 'code_dismiss')]);
  ok.addEventListener('click', () => {
    unmount('code');
    onDismiss();
  });
  const [title, body] = CODE_COPY[kind];
  banner('code', language, {
    overline: 'Cho9chmen',
    title: t(language, title),
    body: t(language, body),
    buttons: [ok],
  });
}

export const hideCodeBanner = () => unmount('code');
