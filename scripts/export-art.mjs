// Writes the project diagrams as flat SVG files (for the Figma design file)
// and an HTML contact sheet of the live versions, for visual review.
// Usage: node scripts/export-art.mjs <out-dir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { art, heroArt, renderArt, HEX } from '../src/lib/art.mjs';

const out = process.argv[2];
if (!out) throw new Error('usage: node scripts/export-art.mjs <out-dir>');
mkdirSync(out, { recursive: true });
const all = { hero: heroArt, ...art };
const vars = Object.entries(HEX).map(([k, v]) => `--${k}:${v}`).join(';');
let sheet = `<!doctype html><meta charset="utf-8"><style>:root{${vars};--font-sans:Geist,Inter,sans-serif;--font-mono:'Geist Mono',monospace}body{margin:0;background:#09090B;display:grid;grid-template-columns:repeat(3,480px);gap:16px;padding:16px}figure{margin:0;background:#111114;border:1px solid #222228}figcaption{color:#71717A;font:11px monospace;padding:4px 8px}svg{display:block;width:100%}</style>`;
for (const [id, spec] of Object.entries(all)) {
  writeFileSync(join(out, `${id}.svg`), renderArt(spec, { mode: 'figma' }));
  sheet += `<figure>${renderArt(spec, { mode: 'web', uid: id })}<figcaption>${id}</figcaption></figure>`;
}
writeFileSync(join(out, 'sheet.html'), sheet);
console.log(`wrote ${Object.keys(all).length} diagrams to ${out}`);
