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
const inter = font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2');
const mono = font('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2');


const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function html({ eyebrow, title, sub, badge }) {
  const [label, color] = badge ?? [];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face{font-family:Inter;src:url(${inter}) format('woff2');font-weight:100 900}
  @font-face{font-family:Mono;src:url(${mono}) format('woff2');font-weight:500}
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;background:#0b1120;color:#f8fafc;font-family:Inter;position:relative;overflow:hidden;
    background-image:linear-gradient(rgba(148,163,184,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(148,163,184,.07) 1px,transparent 1px);background-size:40px 40px}
  .wrap{position:absolute;inset:64px 72px;display:flex;flex-direction:column}
  .top{display:flex;justify-content:space-between;align-items:center}
  .brand{display:flex;align-items:center;gap:16px;font-weight:600;font-size:26px}
  .mark{width:52px;height:52px;border:2px solid #22d3ee;border-radius:12px;display:grid;place-items:center;color:#22d3ee;font:500 20px Mono;background:rgba(34,211,238,.1)}
  .badge{font:500 20px Mono;padding:8px 18px;border-radius:999px;border:1.5px solid ${color};color:${color}}
  .eyebrow{margin-top:auto;font:500 22px Mono;color:#22d3ee;text-transform:uppercase;letter-spacing:.06em}
  h1{margin-top:18px;font-size:${title.length > 60 ? 54 : 64}px;line-height:1.08;letter-spacing:-.03em;font-weight:700;max-width:1000px}
  .sub{margin-top:22px;font:500 24px Mono;color:#94a3b8}
  .bar{position:absolute;left:0;right:0;bottom:0;height:8px;background:linear-gradient(90deg,#22d3ee,#4ade80)}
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
