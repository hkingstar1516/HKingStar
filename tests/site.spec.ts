import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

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
  for (const route of ['', 'resume/']) {
    test(`${theme} /${route} renders and passes axe`, async ({ page }) => {
      await setTheme(page, theme);
      // Reduced motion skips reveal/typing, so axe measures final colours and text.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);

      const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }

  test(`${theme} case study dialog opens, passes axe and closes`, async ({ page }) => {
    await setTheme(page, theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('');
    await page.getByRole('button', { name: 'ARGUS Autonomous Agentic-AI Cyber-Defence Platform' }).click();
    const dialog = page.getByRole('dialog', { name: 'ARGUS Autonomous Agentic-AI Cyber-Defence Platform' });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/#project-argus-agentic-cyber-defence$/);

    const results = await new AxeBuilder({ page }).include('dialog[open]').withTags(TAGS).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
}

test('single page has every section', async ({ page }) => {
  await page.goto('');
  for (const id of ['about', 'experience', 'projects', 'results', 'skills', 'research', 'contact']) {
    await expect(page.locator(`section#${id}`)).toHaveCount(1);
  }
  await expect(page.locator('dialog.cs-dialog')).toHaveCount(12);
});

test('deep link opens a case study', async ({ page }) => {
  await page.goto('#project-mop-agent-llm-evaluation');
  await expect(page.getByRole('dialog', { name: 'MOP Agent Automated LLM Evaluation & Testing in GitLab CI/CD with Promptfoo' })).toBeVisible();
});

test('every internal link and the resume PDF resolve', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const route of ['', 'resume/']) {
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
  expect([...seen].some((u) => u.endsWith('/resume.pdf'))).toBe(true);
});

test('project filter narrows the grid', async ({ page }) => {
  await page.goto('');
  const all = await page.locator('[data-filters]:visible').count();
  await page.getByRole('button', { name: 'AI Security' }).click();
  const filtered = await page.locator('[data-filters]:visible').count();
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThan(all);
  await expect(page.getByRole('button', { name: 'AI Security' })).toHaveAttribute('aria-pressed', 'true');
});

test('theme toggle switches and persists', async ({ page }) => {
  await setTheme(page, 'dark');
  await page.goto('');
  await page.getByRole('button', { name: 'Switch colour theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

for (const theme of ['dark', 'light'] as const) {
  test(`${theme} ask panel answers from page content and passes axe`, async ({ page }) => {
    await setTheme(page, theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('');
    await page.locator('.tile', { hasText: 'Projects' }).click();
    const dlg = page.getByRole('dialog', { name: 'Ask about Keyur' });
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('.msg.bot h3').last()).toHaveText('Projects');

    await dlg.getByLabel('Your question').fill('climate flood simulation');
    await dlg.getByRole('button', { name: 'Send question' }).click();
    await expect(dlg.locator('.msg.bot h3').last()).toContainText('GSA-SIP');

    const results = await new AxeBuilder({ page }).include('#ask').withTags(TAGS).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

    // An answer's action opens the matching case study.
    await dlg.getByRole('button', { name: 'Open case study' }).last().click();
    await expect(page.getByRole('dialog', { name: /GSA-SIP/ })).toBeVisible();
  });
}

test('hero ask bar opens the panel with an answer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('');
  await page.locator('#hero-ask').fill('how can I contact him');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.locator('#ask .msg.bot h3').last()).toHaveText('Contact');
});

for (const theme of ['dark', 'light'] as const) {
  test(`${theme} system design tabs switch and pass axe`, async ({ page }) => {
    await setTheme(page, theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('#project-argus-agentic-cyber-defence');
    const dlg = page.getByRole('dialog', { name: /ARGUS/ });
    await expect(dlg).toBeVisible();
    const tablist = dlg.getByRole('tablist', { name: 'System design views' });
    await expect(tablist.getByRole('tab')).toHaveCount(6);
    await tablist.getByRole('tab', { name: 'Workflow' }).click();
    await expect(dlg.getByRole('tabpanel', { name: 'Workflow' })).toBeVisible();
    await expect(dlg.getByText('A novel web attack, held and judged')).toBeVisible();
    await tablist.getByRole('tab', { name: 'Workflow' }).press('ArrowRight');
    await expect(dlg.getByRole('tabpanel', { name: 'Pipelines' })).toBeVisible();
    for (const name of ['Data', 'Tools', 'Models', 'Agents']) {
      await tablist.getByRole('tab', { name }).click();
      const results = await new AxeBuilder({ page }).include('dialog[open]').withTags(TAGS).analyze();
      expect(results.violations.map((v) => `${name} ${v.id}: ${v.nodes.length}`)).toEqual([]);
    }
  });
}
