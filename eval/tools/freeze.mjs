// Freezes eval/test (writes test/FROZEN.sha256) or verifies it: node tools/freeze.mjs [--verify]
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEST = join(ROOT, 'test');
const MANIFEST = join(TEST, 'FROZEN.sha256');

const listFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });

// Normalise line endings so a Windows checkout (CRLF) hashes the same as Linux.
const hashFile = (file) =>
  createHash('sha256').update(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).digest('hex');

export function computeTestHashes() {
  const files = listFiles(TEST)
    .filter((f) => f !== MANIFEST)
    .map((f) => relative(TEST, f).split('\\').join('/'))
    .sort();
  const lines = files.map((f) => `${hashFile(join(TEST, f))}  ${f}`);
  const combined = createHash('sha256').update(lines.join('\n')).digest('hex');
  return { lines, combined };
}

export function verifyTestFrozen() {
  if (!existsSync(MANIFEST)) return { ok: false, reason: 'test/FROZEN.sha256 is missing' };
  const expected = readFileSync(MANIFEST, 'utf8').replace(/\r\n/g, '\n').trim().split('\n');
  const combinedLine = expected.find((l) => l.startsWith('# combined '));
  const { lines, combined } = computeTestHashes();
  const ok = combinedLine === `# combined ${combined}`;
  return { ok, combined, reason: ok ? null : 'eval/test changed since it was frozen' };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--verify')) {
    const r = verifyTestFrozen();
    console.log(r.ok ? `test set intact (${r.combined})` : `NOT INTACT: ${r.reason}`);
    process.exit(r.ok ? 0 : 1);
  }
  if (existsSync(MANIFEST)) {
    console.error('test/FROZEN.sha256 already exists: the test set is frozen and must not be re-frozen.');
    process.exit(1);
  }
  const { lines, combined } = computeTestHashes();
  const header = `# Frozen held-out test set. Frozen at ${new Date().toISOString()}. Do not edit any file in eval/test.\n# combined ${combined}\n`;
  writeFileSync(MANIFEST, header + lines.join('\n') + '\n');
  console.log(`froze ${lines.length} files, combined ${combined}`);
}
