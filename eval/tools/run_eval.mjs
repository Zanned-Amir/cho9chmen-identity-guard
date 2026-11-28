// Runs the whole evaluation and writes eval/results.md.
//   node --experimental-strip-types tools/run_eval.mjs dev|test [--screenshots] [--no-pages] [--limit N] [--every N] [--modes rules,ai,full] [--model <id>]
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runChatSet } from './run_chats.mjs';
import { runPageSet, runPageSetFromResponses, buildPageRequests, summarisePages, techniqueTable, pct } from './run_pages.mjs';
import { verifyTestFrozen } from './freeze.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const set = args.find((a) => a === 'dev' || a === 'test') ?? 'dev';
const screenshots = args.includes('--screenshots');
const limitArg = args.indexOf('--limit');
const limit = limitArg >= 0 ? Number(args[limitArg + 1]) : undefined;

const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const modesArg = flag('--modes')?.split(',');

// Bridge step 1: write the requests for a browser on the API machine, then stop.
if (flag('--bridge-out')) {
  writeFileSync(flag('--bridge-out'), JSON.stringify(buildPageRequests(set, limit)));
  console.log(`wrote ${set} requests to ${flag('--bridge-out')}`);
  process.exit(0);
}

const chats = runChatSet(set);
let pages = null;
let pageError = null;
if (!args.includes('--no-pages')) {
  try {
    pages = flag('--bridge-in')
      ? runPageSetFromResponses(set, modesArg ?? ['rules'], JSON.parse(readFileSync(flag('--bridge-in'), 'utf8')))
      : await runPageSet(set, { screenshots, limit, every: Number(flag('--every')) || undefined, ...(modesArg ? { modes: modesArg } : {}) });
  } catch (e) {
    pageError = e.message;
  }
}

const frozen = verifyTestFrozen();
const now = new Date().toISOString();
const lines = [];
lines.push(`## Run on the ${set.toUpperCase()} set: ${now}`, '');
lines.push(`- Test-set hash: \`${frozen.combined}\` (${frozen.ok ? 'intact' : 'CHANGED'})`);
lines.push(`- Screenshots sent to the AI: ${screenshots ? 'yes' : 'no (text only)'}${limit ? ` · limited to the first ${limit} pages` : ''}${flag('--every') ? ` · every ${flag('--every')}th page only` : ''}`);
if (pages?.bridge) lines.push('- Page requests sent from a browser on the API machine (bridge run); latency is measured in that browser.');
if (modesArg) lines.push(`- Modes run: ${modesArg.join(', ')}`);
// The API reads its model from the guard policy, so the runner is told which one was set.
if (flag('--model')) lines.push(`- AI model (guard policy): \`${flag('--model')}\``);
lines.push('');

lines.push('### Code / card / ID guard (on-device, no AI)', '');
const pos = chats.tp + chats.fn.length;
const neg = chats.tn + chats.fp.length;
lines.push(`| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |`, `|---|---|---|---|---|---|`);
lines.push(`| ${chats.total} | ${pos} | ${chats.tp} (${pct(chats.tp, pos)}) | ${chats.fp.length} / ${neg} (${pct(chats.fp.length, neg)}) | ${chats.wrongKind.length} | ${chats.p95.toFixed(3)} ms |`, '');
lines.push('| Language | Caught | False alerts |', '|---|---|---|');
for (const [lang, v] of Object.entries(chats.byLang)) lines.push(`| ${lang} | ${v.caught} / ${v.pos} | ${v.falseAlerts} / ${v.neg} |`);
lines.push('');
for (const x of chats.fn) lines.push(`- **Miss** ${x.id} (${x.lang}): expected ${x.expected} for \`${x.typed}\``);
for (const x of chats.fp) lines.push(`- **False alert** ${x.id} (${x.lang}): ${x.got} on \`${x.typed}\``);
lines.push('');

lines.push('### Credential firewall on pages (ablation)', '');
if (!pages) {
  lines.push(`Not run: ${pageError ?? 'skipped with --no-pages'}.`, '');
} else {
  const s = summarisePages(pages);
  lines.push('| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |');
  lines.push('|---|---|---|---|---|---|---|---|---|');
  for (const m of s) {
    lines.push(`| ${m.mode} | ${m.blocked} / ${m.phishing} (${pct(m.blocked, m.phishing)}) | ${m.warned} | ${m.missed.length} | ${m.falseBlocks.length} / ${m.legit} (${pct(m.falseBlocks.length, m.legit)}) | ${m.legitWarned} | ${m.officialInterrupted} / ${m.officialTotal} | ${m.p50.toFixed(0)} / ${m.p90.toFixed(0)} / ${m.p95.toFixed(0)} ms | ${m.aiCalls} |`);
  }
  lines.push('', '**Blocked by technique**', '', `| Technique | Pages | ${pages.modes.join(' | ')} |`, `|---|---|${pages.modes.map(() => '---').join('|')}|`);
  for (const t of techniqueTable(pages)) lines.push(`| ${t.technique} | ${t.n} | ${pages.modes.map((m) => t[m]).join(' | ')} |`);
  lines.push('');
  const full = s.find((m) => m.mode === 'full') ?? s.at(-1);
  if (full.mode !== 'full') lines.push(`_The full pipeline was not run; misses and false blocks below are for ${full.mode} mode._`, '');
  lines.push(`**Misses (${full.mode}):**`);
  for (const r of full.missed) lines.push(`- ${r.id} ${r.technique} (${r.brand}) \`${r.url}\`: reasons ${JSON.stringify(r[full.mode].reasons)}`);
  if (full.missed.length === 0) lines.push('- none');
  lines.push('', `**False blocks (${full.mode}):**`);
  for (const r of full.falseBlocks) lines.push(`- ${r.id} ${r.technique} \`${r.url}\`: reasons ${JSON.stringify(r[full.mode].reasons)}`);
  if (full.falseBlocks.length === 0) lines.push('- none');
  lines.push('');
  writeFileSync(join(ROOT, `${set}-pages-raw.json`), JSON.stringify(pages, null, 1));
}

const file = join(ROOT, 'results.md');
const header = '# Evaluation results\n\nGenerated only by `eval/tools/run_eval.mjs`. Do not edit numbers by hand; every number in the report, slides and video comes from here.\n\n';
const previous = existsSync(file) ? readFileSync(file, 'utf8').replace(header, '') : '';
writeFileSync(file, header + lines.join('\n') + '\n' + previous);
console.log(lines.join('\n'));
