#!/usr/bin/env node
// Prints the /resume page to public/resume.pdf (A4, light theme).
// Run after `npm run build`: `npm run resume:pdf`, then rebuild so the PDF ships.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const port = 4329;
const base = (process.env.BASE_PATH || '/HKingStar/portfolio').replace(/\/$/, '');
const url = `http://localhost:${port}${base}/resume/`;

const server = spawn('npx', ['astro', 'preview', '--port', String(port)], { stdio: 'ignore' });
const stop = () => server.kill('SIGTERM');

async function waitForServer(tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* server not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`preview server did not start at ${url}`);
}

try {
  await waitForServer();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.addInitScript(() => {
    try {
      localStorage.setItem('theme', 'light');
    } catch {
      /* ignore */
    }
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.fonts.ready);
  const out = join(process.cwd(), 'public', 'resume.pdf');
  await page.pdf({ path: out, format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } });
  await browser.close();
  console.log(`resume: wrote ${out}`);
} finally {
  stop();
}
