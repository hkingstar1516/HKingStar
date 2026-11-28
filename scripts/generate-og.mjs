#!/usr/bin/env node
// Renders the 1200×630 Open Graph image for the site into public/og/default.png.
// Run after changing the headline: `npm run og`.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const outDir = join(root, 'public', 'og');
const font = (p) => pathToFileURL(join(root, 'node_modules', p)).href;
const sans = font('@fontsource-variable/geist/files/geist-latin-wght-normal.woff2');
const mono = font('@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2');


const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function html({ eyebrow, title, sub, badge }) {
  const [label, color] = badge ?? [];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face{font-family:Sans;src:url(${sans}) format('woff2');font-weight:100 900}
  @font-face{font-family:'GMono';src:url(${mono}) format('woff2');font-weight:100 900}
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;background:#09090b;color:#f4f4f5;font-family:Sans;position:relative;overflow:hidden}
  .wrap{position:absolute;inset:64px 72px;display:flex;flex-direction:column}
  .top{display:flex;justify-content:space-between;align-items:center}
  .brand{display:flex;align-items:center;gap:16px;font-weight:600;font-size:26px}
  .mark{width:44px;height:44px;border-radius:10px;display:grid;place-items:center;color:#09090b;font:600 18px 'GMono',monospace;background:#f4f4f5}
  .badge{font:500 20px 'GMono',monospace;padding:8px 18px;border-radius:999px;border:1.5px solid ${color};color:${color}}
  .eyebrow{margin-top:auto;font:500 20px 'GMono',monospace;color:#a1a1aa;text-transform:uppercase;letter-spacing:.06em}
  h1{margin-top:18px;font-size:${title.length > 60 ? 54 : 64}px;line-height:1.08;letter-spacing:-.04em;font-weight:600;max-width:1000px}
  .sub{margin-top:22px;font:400 22px 'GMono',monospace;color:#8b8b94}
  .bar{position:absolute;left:72px;right:72px;bottom:36px;height:1px;background:#34343c}.bar:after{content:'';position:absolute;left:0;top:-1px;width:120px;height:3px;background:#f0652f}
  </style></head><body><div class="wrap">
  <div class="top"><div class="brand"><span class="mark">KH</span>Keyur Hirpara</div>${label ? `<span class="badge">${esc(label)}</span>` : ''}</div>
  <p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1><p class="sub">${esc(sub)}</p>
  </div><div class="bar"></div></body></html>`;
}

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });

async function shot(name, data) {
  await page.setContent(html(data), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(outDir, `${name}.png`) });
  console.log(`og: ${name}.png`);
}

await shot('default', {
  eyebrow: 'Senior Generative AI Engineer',
  title: 'I design and build agentic AI systems.',
  sub: 'Multi-agent systems · agentic memory · LLM evaluation · sovereign deployment',
});

await browser.close();
