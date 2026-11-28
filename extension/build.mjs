// Bundles the extension (load it unpacked from chrome://extensions).
//   GUARD_API_URL   API base (default http://localhost:3000/api)
//   GUARD_EDITION   personal (default) | enterprise
//   GUARD_OUT_DIR   output folder (default dist)
// Personal: light protection (official registry, team-confirmed fakes, rules; only the URL and title are sent).
// Enterprise: full pipeline with AI, and the browser is blocked until a company code is set.
import { build, context } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const watch = process.argv.includes('--watch');
const apiUrl = process.env.GUARD_API_URL ?? 'http://localhost:3000/api';
const edition = process.env.GUARD_EDITION === 'enterprise' ? 'enterprise' : 'personal';
const out = process.env.GUARD_OUT_DIR ?? 'dist';

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const [from, to] of [['_locales', `${out}/_locales`], ['static', out]]) {
  cpSync(from, to, { recursive: true });
}

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
if (edition === 'enterprise') {
  manifest.name = '__MSG_ext_name_enterprise__';
  // Redirects every page to the gate until a company code is set (before the page loads).
  manifest.permissions = [...manifest.permissions, 'declarativeNetRequest'];
  manifest.web_accessible_resources = [
    ...manifest.web_accessible_resources,
    { resources: ['gate.html'], matches: ['<all_urls>'] },
  ];
} else {
  rmSync(`${out}/gate.html`, { force: true });
}
writeFileSync(`${out}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);

const entryPoints = {
  'service-worker': 'src/background/service-worker.ts',
  content: 'src/content/index.ts',
  popup: 'src/popup/popup.ts',
  ...(edition === 'enterprise' ? { gate: 'src/gate/gate.ts' } : {}),
};

const options = {
  entryPoints,
  outdir: out,
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  minify: false,
  sourcemap: false,
  define: { __GUARD_API_URL__: JSON.stringify(apiUrl), __GUARD_EDITION__: JSON.stringify(edition) },
  logLevel: 'info',
};

console.log(`Cho9chmen extension, ${edition} edition → ${out} (API ${apiUrl})`);
if (watch) {
  await (await context(options)).watch();
} else {
  await build(options);
}
