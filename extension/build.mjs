// Bundles the extension into dist/ (load it unpacked from chrome://extensions).
// GUARD_API_URL overrides the default API base at build time.
import { build, context } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const watch = process.argv.includes('--watch');
const apiUrl = process.env.GUARD_API_URL ?? 'http://localhost:3000/api';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
for (const [from, to] of [['manifest.json', 'dist/manifest.json'], ['_locales', 'dist/_locales'], ['static', 'dist']]) {
  cpSync(from, to, { recursive: true });
}

const options = {
  entryPoints: {
    'service-worker': 'src/background/service-worker.ts',
    content: 'src/content/index.ts',
    popup: 'src/popup/popup.ts',
  },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  minify: false,
  sourcemap: false,
  define: { __GUARD_API_URL__: JSON.stringify(apiUrl) },
  logLevel: 'info',
};

if (watch) {
  await (await context(options)).watch();
} else {
  await build(options);
}
