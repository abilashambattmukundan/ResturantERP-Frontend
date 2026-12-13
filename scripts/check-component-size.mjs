import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const ROOT = 'src';
const LIMIT = 700;
const violations = [];

async function visit(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) { await visit(path); continue; }
    if (!entry.name.endsWith('.tsx') || entry.name.endsWith('.test.tsx')) continue;
    const lines = (await readFile(path, 'utf8')).split(/\r?\n/).length;
    if (lines > LIMIT) violations.push({ path: relative('.', path), lines });
  }
}

await visit(ROOT);
if (violations.length) {
  console.error('Frontend component size limit exceeded (700 lines):');
  for (const item of violations) console.error(' - ' + item.path + ': ' + item.lines + ' lines');
  process.exitCode = 1;
} else console.log('Component size check passed: every TSX file is at or below 700 lines.');
