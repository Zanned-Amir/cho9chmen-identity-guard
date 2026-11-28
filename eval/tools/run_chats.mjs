// Chat-guard evaluation: node --experimental-strip-types tools/run_chats.mjs dev|test
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyTestFrozen } from './freeze.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { detectSensitiveNumber } = await import('../../extension/src/guard/sensitive-number.ts');

export function runChatSet(set) {
  if (set === 'test') {
    const frozen = verifyTestFrozen();
    if (!frozen.ok) throw new Error(`Refusing to run: ${frozen.reason}`);
  }
  const cases = readFileSync(join(ROOT, set, 'chats.jsonl'), 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l));
  const rows = cases.map((c) => {
    const started = performance.now();
    const got = detectSensitiveNumber({ typed: c.typed, context: c.context });
    return { ...c, got, ms: performance.now() - started };
  });
  const tp = rows.filter((r) => r.expected && r.got).length;
  const fn = rows.filter((r) => r.expected && !r.got);
  const fp = rows.filter((r) => !r.expected && r.got);
  const tn = rows.filter((r) => !r.expected && !r.got).length;
  const wrongKind = rows.filter((r) => r.expected && r.got && r.got !== r.expected);
  const byLang = {};
  for (const r of rows) {
    const l = (byLang[r.lang] ??= { pos: 0, caught: 0, neg: 0, falseAlerts: 0 });
    if (r.expected) { l.pos++; if (r.got) l.caught++; } else { l.neg++; if (r.got) l.falseAlerts++; }
  }
  const p95 = rows.map((r) => r.ms).sort((a, b) => a - b)[Math.floor(rows.length * 0.95)];
  return { set, total: rows.length, tp, tn, fn, fp, wrongKind, byLang, p95 };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = runChatSet(process.argv[2] ?? 'dev');
  const pos = r.tp + r.fn.length, neg = r.tn + r.fp.length;
  console.log(`${r.set}: ${r.total} cases · caught ${r.tp}/${pos} · false alerts ${r.fp.length}/${neg} · wrong kind ${r.wrongKind.length} · p95 ${r.p95.toFixed(3)} ms`);
  for (const x of r.fn) console.log(`  MISS  ${x.id} [${x.lang}] expected ${x.expected}: ${JSON.stringify(x.typed)} ctx=${JSON.stringify(x.context)}`);
  for (const x of r.fp) console.log(`  FALSE ${x.id} [${x.lang}] got ${x.got}: ${JSON.stringify(x.typed)} ctx=${JSON.stringify(x.context)}`);
  for (const x of r.wrongKind) console.log(`  KIND  ${x.id} expected ${x.expected} got ${x.got}: ${JSON.stringify(x.typed)}`);
}
