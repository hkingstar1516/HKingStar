import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const routes = [
  '',
  'work/',
  'work/argus-agentic-cyber-defence/',
  'work/mop-agent-llm-evaluation/',
  'work/vita-medical-simulation-platform/',
  'experience/',
  'research/',
  'about/',
  'resume/',
  'contact/',
];

async function setTheme(page: Page, theme: 'dark' | 'light') {
  await page.addInitScript((t) => {
    try {
      // Seed only once, so a later reload keeps whatever the page stored.
      if (!localStorage.getItem('theme')) localStorage.setItem('theme', t);
    } catch {
      /* ignore */
    }
  }, theme);
}

for (const theme of ['dark', 'light'] as const) {
  for (const route of routes) {
    test(`${theme} /${route} renders and passes axe`, async ({ page }) => {
      await setTheme(page, theme);
      // Reduced motion skips scroll-reveal, so axe measures final colours, not mid-fade ones.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
}

test('every internal link resolves', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const route of routes) {
    await page.goto(route);
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => (a as HTMLAnchorElement).href));
    for (const href of hrefs) {
      const u = new URL(href);
      if (u.origin !== new URL(page.url()).origin) continue;
      u.hash = '';
      if (seen.has(u.href)) continue;
      seen.add(u.href);
      const res = await request.get(u.href);
      expect(res.status(), u.href).toBe(200);
    }
  }
  expect(seen.size).toBeGreaterThan(20);
});

test('work filter narrows the grid', async ({ page }) => {
  await page.goto('work/');
  const all = await page.locator('[data-filters]:visible').count();
  await page.getByRole('button', { name: 'AI Security' }).click();
  const filtered = await page.locator('[data-filters]:visible').count();
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThan(all);
  await expect(page.getByRole('button', { name: 'AI Security' })).toHaveAttribute('aria-pressed', 'true');
});

test('command palette opens and navigates', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard shortcut is a desktop affordance');
  await page.goto('');
  await page.keyboard.press('Control+k');
  const input = page.getByRole('combobox');
  await expect(input).toBeVisible();
  await input.fill('argus');
  await input.press('Enter');
  await expect(page).toHaveURL(/argus-agentic-cyber-defence/);
});

test('theme toggle switches and persists', async ({ page }) => {
  await setTheme(page, 'dark');
  await page.goto('');
  await page.getByRole('button', { name: 'Switch colour theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
