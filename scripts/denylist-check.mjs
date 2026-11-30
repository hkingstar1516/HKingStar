#!/usr/bin/env node
// Fails the build if any denylisted term appears in source or built output.
// Terms come from the CONTENT_DENYLIST environment variable (a GitHub Actions
// secret), comma-separated, so the list itself never appears in the public repo.
// Matching is case-insensitive and on word boundaries.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';

const raw = process.env.CONTENT_DENYLIST ?? '';
const terms = raw
  .split(',')
  .map((t) => t.trim())
  .filter(Boolean);

if (terms.length === 0) {
  console.warn('denylist: CONTENT_DENYLIST is empty — skipping (set the repository secret to enforce).');
  process.exit(0);
}

const roots = process.argv.slice(2).length ? process.argv.slice(2) : ['src', 'dist', 'public'];
const TEXT = new Set(['.html', '.xml', '.txt', '.md', '.mdx', '.astro', '.ts', '.tsx', '.jsx', '.js', '.mjs', '.json', '.css', '.svg']);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = terms.map((t) => ({ t, re: new RegExp(`(^|[^\\p{L}\\p{N}])${escape(t)}(?=$|[^\\p{L}\\p{N}])`, 'iu') }));

async function* walk(dir) {
  let entries;
  try {
    entries = await readdir(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    const s = await stat(p);
    if (s.isDirectory()) yield* walk(p);
    else if (TEXT.has(extname(name).toLowerCase())) yield p;
  }
}

let hits = 0;
for (const root of roots) {
  for await (const file of walk(root)) {
    const lines = (await readFile(file, 'utf8')).split('\n');
    lines.forEach((line, i) => {
      for (const { t, re } of patterns) {
        if (re.test(line)) {
          hits++;
          // Print the location but not the term, so CI logs never echo the list.
          console.error(`denylist: match #${terms.indexOf(t) + 1} in ${file}:${i + 1}`);
        }
      }
    });
  }
}

if (hits > 0) {
  console.error(`denylist: ${hits} match(es) found — fix before publishing.`);
  process.exit(1);
}
console.log(`denylist: clean (${terms.length} terms checked).`);
