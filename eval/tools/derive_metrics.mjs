// Derived metrics from the newest TEST-set run in results.md: precision, recall, F1, rates and
// 95 % Wilson intervals. No new evaluation run: it only recomputes from the published table.
// Usage: node tools/derive_metrics.mjs   (rewrites the "Derived metrics" section of results.md)
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../results.md', import.meta.url);
const md = readFileSync(FILE, 'utf8');
const START = '<!-- derived-metrics:start -->';
const END = '<!-- derived-metrics:end -->';
const clean = md.replace(new RegExp(`${START}[\\s\\S]*?${END}\\n*`), '');

// Newest TEST run that contains the page ablation table.
const runs = clean.split(/^## /m).filter((s) => s.startsWith('Run on the TEST set') && s.includes('| full |'));
if (!runs.length) throw new Error('No TEST run with a page ablation table in results.md');
// The reference run is the newest run on the whole test set with all three modes.
const meta = (r) => ({
  id: r.split('\n')[0].replace('Run on the TEST set: ', '').trim(),
  model: (r.match(/AI model \(guard policy\): `([^`]+)`/) ?? [])[1] ?? 'unknown',
  subset: (r.match(/every (\d+)th page only/) ?? [])[1] ? `every ${r.match(/every (\d+)th page only/)[1]}th page` : (/limited to the first/.test(r) ? 'limited' : 'all pages'),
  modes: ['rules', 'ai', 'full'].filter((m) => r.split('\n').some((l) => l.startsWith(`| ${m} |`))),
});
const reference = runs.find((r) => { const m = meta(r); return m.subset === 'all pages' && m.modes.length === 3; }) ?? runs[0];
const run = reference;
const runId = meta(run).id;

const rowOf = (r, mode) => {
  const line = r.split('\n').find((l) => l.startsWith(`| ${mode} |`));
  if (!line) return null;
  const c = line.split('|').map((x) => x.trim()).filter(Boolean);
  const frac = (s) => s.match(/(\d+) \/ (\d+)/).slice(1).map(Number);
  const [blocked, phish] = frac(c[1]);
  const [legitBlocked, legit] = frac(c[4]);
  const [officialHit, official] = frac(c[6]);
  return { mode, phish, blocked, warned: Number(c[2]), allowed: Number(c[3]), legit, legitBlocked,
    legitWarned: Number(c[5]), official, officialHit, aiCalls: Number(c[8]), p50: c[7].split('/')[0].trim() };
};
const row = (mode) => rowOf(run, mode);
const chatLine = run.split('\n').find((l) => /^\| \d+ \| \d+ \| \d+ \(/.test(l));
const cc = chatLine.split('|').map((x) => x.trim()).filter(Boolean);
const chat = { cases: Number(cc[0]), positives: Number(cc[1]), caught: Number(cc[2].split(' ')[0]),
  falseAlerts: Number(cc[3].split(' ')[0]), negatives: Number(cc[3].match(/\/ (\d+)/)[1]) };
// 95 % Wilson score interval: stays meaningful at 0 % and 100 % with small samples.
function wilson(k, n, z = 1.96) {
  if (!n) return [NaN, NaN];
  const p = k / n, d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}
const pct = (x) => `${(x * 100).toFixed(1)} %`;
const withCi = (k, n) => { const [lo, hi] = wilson(k, n); return `${k} / ${n} = **${pct(k / n)}** (95 % CI ${pct(lo)}–${pct(hi)})`; };

const modes = ['rules', 'ai', 'full'].map(row);
let out = `${START}\n## Derived metrics (computed from the TEST run of ${runId})\n\n`;
out += 'Computed by `eval/tools/derive_metrics.mjs` from the tables of that run. **No new evaluation was run.** ';
out += 'A page counts as "intercepted" when it is blocked or warned: the user is stopped before typing either way. Intervals are 95 % Wilson score intervals; with 42 phishing and 102 legitimate pages they are wide, and should be read as such.\n\n';
out += '| Mode | Block recall (phishing blocked) | Interception recall (blocked or warned) | Block precision | Block F1 | False-block rate (legit) | False-intervention rate (legit blocked or warned) | Official sites interrupted | AI calls per page |\n|---|---|---|---|---|---|---|---|---|\n';
for (const m of modes) {
  const precision = m.blocked / (m.blocked + m.legitBlocked);
  const recall = m.blocked / m.phish;
  const f1 = (2 * precision * recall) / (precision + recall);
  out += `| ${m.mode} | ${withCi(m.blocked, m.phish)} | ${withCi(m.blocked + m.warned, m.phish)} | ${pct(precision)} (${m.blocked} / ${m.blocked + m.legitBlocked}) | ${pct(f1)} | ${withCi(m.legitBlocked, m.legit)} | ${withCi(m.legitBlocked + m.legitWarned, m.legit)} | ${withCi(m.officialHit, m.official)} | ${m.aiCalls} / ${m.phish + m.legit} = ${pct(m.aiCalls / (m.phish + m.legit))} |\n`;
}
const chatPrecision = chat.caught / (chat.caught + chat.falseAlerts);
out += `\n**Code / card / ID guard (chats):** recall ${withCi(chat.caught, chat.positives)}; false-alert rate ${withCi(chat.falseAlerts, chat.negatives)}; precision ${pct(chatPrecision)} (${chat.caught} / ${chat.caught + chat.falseAlerts}). `;
out += 'A 100 % score on 52 cases is compatible with a true recall as low as the lower bound shown: it is not proof of perfection.\n';
// Every TEST run with a full-pipeline row: model comparison and run-to-run stability.
const all = runs.map((r) => ({ ...meta(r), full: rowOf(r, 'full') })).filter((x) => x.full);
if (all.length > 1) {
  out += `\n### Full pipeline across all test runs\n\n| Run | Model | Pages | Blocked | Warned | Let through | Legit blocked | Legit warned | Block precision | Latency p50 | AI calls |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
  for (const x of all) {
    const f = x.full; const prec = f.blocked / (f.blocked + f.legitBlocked);
    out += `| ${x.id} | \`${x.model}\` | ${x.subset} (${f.phish} phishing, ${f.legit} legit) | ${f.blocked} / ${f.phish} (${pct(f.blocked / f.phish)}) | ${f.warned} | ${f.allowed} | ${f.legitBlocked} / ${f.legit} | ${f.legitWarned} | ${pct(prec)} | ${f.p50} | ${f.aiCalls} |\n`;
  }
  const same = all.filter((x) => x.subset === 'all pages' && x.model === meta(run).model);
  if (same.length > 1) {
    const br = same.map((x) => x.full.blocked / x.full.phish), fb = same.map((x) => x.full.legitBlocked / x.full.legit);
    const through = same.map((x) => x.full.allowed);
    out += `\n**Run-to-run stability (${same.length} full-set runs, \`${meta(run).model}\`, no change between runs):** block recall ${pct(Math.min(...br))}–${pct(Math.max(...br))}; false-block rate ${pct(Math.min(...fb))}–${pct(Math.max(...fb))}; phishing let through ${Math.min(...through)}–${Math.max(...through)}.\n`;
  }
}
out += `${END}\n\n`;

// Place the section right after the newest TEST run it describes.
const at = clean.indexOf('## Run on the TEST set');
const next = clean.indexOf('\n## ', at + 5);
const updated = clean.slice(0, next + 1) + '\n' + out + clean.slice(next + 1);
writeFileSync(FILE, updated);
console.log(out);
