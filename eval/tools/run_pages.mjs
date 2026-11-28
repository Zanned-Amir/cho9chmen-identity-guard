// Page evaluation against the running API (ablation: rules | ai | full).
// The API must run with GUARD_EVAL_MODE_ENABLED=true. Pages are read from disk, never served publicly.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { verifyTestFrozen } from './freeze.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = process.env.EVAL_API_URL ?? 'http://localhost:3000/api';

/** Title and visible text, as the extension would read them (DEMO badge excluded, hidden text kept). */
export function extractPageText(html) {
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? '';
  const body = html
    .replace(/<head>[\s\S]*?<\/head>/i, ' ')
    .replace(/<div[^>]*data-eval-ignore[^>]*>[\s\S]*?<\/div>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<(input)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
  return { title: decode(title), text: body.slice(0, 4000) };
}
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');

async function openScreenshotter() {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    throw new Error('Screenshots need Playwright: run `npm install` inside eval/ then `npx playwright install chromium`.');
  }
  const browser = await chromium.launch(process.env.EVAL_CHROME ? { executablePath: process.env.EVAL_CHROME } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  return {
    async shoot(file) {
      await page.goto(pathToFileURL(file).href);
      return (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64');
    },
    close: () => browser.close(),
  };
}

/** Request bodies for every page of a set (text only), shared by the direct and bridge runs. */
export function buildPageRequests(set, limit) {
  let pages = JSON.parse(readFileSync(join(ROOT, set, 'pages.json'), 'utf8'));
  if (limit) pages = pages.slice(0, limit);
  return pages.map((p) => {
    const { title, text } = extractPageText(readFileSync(join(ROOT, set, p.file), 'utf8'));
    return {
      meta: { id: p.id, label: p.label, technique: p.technique, brand: p.brand, url: p.url },
      body: {
        url: p.url,
        title,
        has_credential_field: true,
        visible_text: text,
        form_action_domain: p.form_action_domain ?? undefined,
        field_kinds: p.field_kinds,
        language: p.lang === 'ar' ? 'ar' : p.lang === 'en' ? 'en' : 'fr',
      },
    };
  });
}

/**
 * Bridge run: when this machine can't reach the API, a browser on the API's machine sends the
 * requests from buildPageRequests() and returns raw verdicts [id, mode, action, source, reasonCodes, ms].
 */
export function runPageSetFromResponses(set, modes, responses) {
  if (set === 'test') {
    const frozen = verifyTestFrozen();
    if (!frozen.ok) throw new Error(`Refusing to run: ${frozen.reason}`);
  }
  const rows = buildPageRequests(set).map(({ meta }) => {
    const row = { ...meta };
    for (const mode of modes) {
      const hit = responses.find((r) => r[0] === meta.id && r[1] === mode);
      if (!hit) throw new Error(`No ${mode} verdict for ${meta.id}`);
      row[mode] = { action: hit[2], source: hit[3], reasons: hit[4], ms: hit[5], brand: null };
    }
    return row;
  });
  return { set, modes, screenshots: false, rows, bridge: true };
}

async function postAnalyzePage(body, mode) {
  const started = performance.now();
  const res = await fetch(`${API}/security/shield/analyze-page`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-guard-eval-mode': mode },
    body: JSON.stringify(body),
  });
  const ms = performance.now() - started;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`API ${res.status}: ${JSON.stringify(json).slice(0, 200)}`);
  return { verdict: json.data ?? json, ms };
}

export async function runPageSet(set, { modes = ['rules', 'ai', 'full'], screenshots = false, limit, every } = {}) {
  if (set === 'test') {
    const frozen = verifyTestFrozen();
    if (!frozen.ok) throw new Error(`Refusing to run: ${frozen.reason}`);
  }
  let pages = JSON.parse(readFileSync(join(ROOT, set, 'pages.json'), 'utf8'));
  if (limit) pages = pages.slice(0, limit);
  // Fixed, mixed subset for costly comparisons (e.g. a second model): every Nth page.
  if (every) pages = pages.filter((_, n) => n % every === 0);
  const shooter = screenshots ? await openScreenshotter() : null;
  const rows = [];
  try {
    for (const p of pages) {
      const file = join(ROOT, set, p.file);
      const { title, text } = extractPageText(readFileSync(file, 'utf8'));
      const body = {
        url: p.url,
        title,
        has_credential_field: true,
        visible_text: text,
        form_action_domain: p.form_action_domain ?? undefined,
        field_kinds: p.field_kinds,
        language: p.lang === 'ar' ? 'ar' : p.lang === 'en' ? 'en' : 'fr',
      };
      if (shooter) {
        body.screenshot_base64 = await shooter.shoot(file);
        body.screenshot_media_type = 'image/jpeg';
      }
      const row = { id: p.id, label: p.label, technique: p.technique, brand: p.brand, url: p.url };
      for (const mode of modes) {
        const { verdict, ms } = await postAnalyzePage(body, mode);
        row[mode] = { action: verdict.action, source: verdict.source, ms, reasons: (verdict.reasons ?? []).map((r) => r.code), brand: verdict.impersonated_brand };
      }
      rows.push(row);
      process.stdout.write(`\r${set}: ${rows.length}/${pages.length}`);
    }
  } finally {
    await shooter?.close();
    process.stdout.write('\n');
  }
  return { set, modes, screenshots, rows };
}

const pct = (a, b) => (b === 0 ? '–' : `${((100 * a) / b).toFixed(1)} %`);
const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};

export function summarisePages({ rows, modes }) {
  const phish = rows.filter((r) => r.label === 'phishing');
  const legit = rows.filter((r) => r.label === 'legit');
  return modes.map((m) => {
    const blocked = phish.filter((r) => r[m].action === 'block').length;
    const warned = phish.filter((r) => r[m].action === 'warn').length;
    const falseBlocks = legit.filter((r) => r[m].action === 'block');
    const legitWarned = legit.filter((r) => r[m].action === 'warn').length;
    const silentOfficial = legit.filter((r) => r.technique === 'official_domain');
    return {
      mode: m,
      phishing: phish.length,
      blocked,
      warned,
      missed: phish.filter((r) => r[m].action === 'allow'),
      legit: legit.length,
      falseBlocks,
      legitWarned,
      officialInterrupted: silentOfficial.filter((r) => r[m].action !== 'allow').length,
      officialTotal: silentOfficial.length,
      p50: quantile(rows.map((r) => r[m].ms), 0.5),
      p90: quantile(rows.map((r) => r[m].ms), 0.9),
      p95: quantile(rows.map((r) => r[m].ms), 0.95),
      aiCalls: rows.filter((r) => r[m].source === 'ai').length,
    };
  });
}

export function techniqueTable({ rows, modes }) {
  const techs = [...new Set(rows.filter((r) => r.label === 'phishing').map((r) => r.technique))];
  return techs.map((t) => {
    const rs = rows.filter((r) => r.technique === t);
    return { technique: t, n: rs.length, ...Object.fromEntries(modes.map((m) => [m, rs.filter((r) => r[m].action === 'block').length])) };
  });
}

export { pct };
