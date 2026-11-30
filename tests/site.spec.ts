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

/** The projects library is an Astryx React island that hydrates near the viewport. */
async function libraryReady(page: Page) {
  await page.locator('#projects').scrollIntoViewIfNeeded();
  await page.locator('astro-island[component-url*="ProjectLibrary"]:not([ssr])').waitFor({ state: 'attached' });
}

for (const theme of ['dark', 'light'] as const) {
  for (const route of ['', 'resume/', 'explorer/']) {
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
    await libraryReady(page);
    // Astryx ClickableCard: the whole card surface opens the case study.
    await page.locator('#projects').getByRole('heading', { name: 'ARGUS', exact: true }).click();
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
  for (const id of ['top', 'projects', 'results', 'experience', 'skills', 'research', 'contact']) {
    await expect(page.locator(`section#${id}`)).toHaveCount(1);
  }
  await expect(page.locator('dialog.cs-dialog')).toHaveCount(13);
});

test('deep link opens a case study', async ({ page }) => {
  await page.goto('#project-mop-agent-llm-evaluation');
  await expect(page.getByRole('dialog', { name: 'MOP Agent Automated LLM Evaluation & Testing in GitLab CI/CD with Promptfoo' })).toBeVisible();
});

test('every internal link and the resume PDF resolve', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const route of ['', 'resume/', 'explorer/']) {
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
  await libraryReady(page);
  const cards = page.locator('#projects svg.art');
  const all = await cards.count();
  expect(all).toBe(13);
  await page.getByRole('button', { name: 'AI Security' }).click();
  await expect(page.getByRole('button', { name: 'AI Security' })).toHaveAttribute('aria-pressed', 'true');
  const filtered = await cards.count();
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThan(all);
  await expect(page.locator('#projects output')).toHaveText(`${filtered} project${filtered === 1 ? '' : 's'} shown`);
});

test('project search finds projects by technology and clears', async ({ page }) => {
  await page.goto('');
  await libraryReady(page);
  const cards = page.locator('#projects svg.art');
  await page.getByRole('searchbox', { name: 'Search projects' }).fill('Neo4j');
  await expect(page.locator('#projects').getByRole('button', { name: /^ARGUS / })).toBeAttached();
  const hits = await cards.count();
  expect(hits).toBeGreaterThan(0);
  expect(hits).toBeLessThan(13);
  await page.getByRole('searchbox', { name: 'Search projects' }).fill('zzz-no-such-thing');
  await expect(cards).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(cards).toHaveCount(13);
});

test('a project card opens its case study from the keyboard', async ({ page }) => {
  await page.goto('');
  await libraryReady(page);
  await page.locator('#projects').getByRole('button', { name: /^MOP Agent / }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: /^MOP Agent/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#projects').getByRole('button', { name: /^MOP Agent / })).toBeFocused();
});

test('theme toggle switches and persists', async ({ page }) => {
  await setTheme(page, 'dark');
  await page.goto('');
  await page.getByRole('button', { name: 'Switch colour theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('no chatbot UI remains', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('#ask, #hero-ask, #kb')).toHaveCount(0);
});

for (const theme of ['dark', 'light'] as const) {
  test(`${theme} request lifecycle player steps and passes axe`, async ({ page }) => {
    await setTheme(page, theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('#project-argus-agentic-cyber-defence');
    const dlg = page.getByRole('dialog', { name: /ARGUS/ });
    await expect(dlg).toBeVisible();
    const lc = dlg.locator('[data-lifecycle]');
    await expect(lc.locator('.d.on')).toContainText('Request');
    await lc.getByRole('button', { name: /^04 Fusion/ }).click();
    await expect(lc.locator('.d.on')).toContainText('Veto');
    await expect(lc.locator('.sl-step.on')).toHaveAttribute('data-step', '3');
    await expect(lc.locator('.sl-step.done')).toHaveCount(3);
    await expect(dlg.getByText('If it fails')).toBeVisible();
    // Data architecture lists every store with its database type.
    const dm = dlg.locator('figure.dm');
    await expect(dm.locator('svg.art')).toHaveAttribute('aria-label', /OpenSearch.*Kafka.*Neo4j.*Qdrant.*Redis.*OpenCTI/);
    await expect(dm.locator('.db-row')).toHaveCount(6);
    const results = await new AxeBuilder({ page }).include('dialog[open]').withTags(TAGS).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

for (const theme of ['dark', 'light'] as const) {
  test(`${theme} system design tabs switch and pass axe`, async ({ page }) => {
    await setTheme(page, theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('#project-argus-agentic-cyber-defence');
    const dlg = page.getByRole('dialog', { name: /ARGUS/ });
    await expect(dlg).toBeVisible();
    const tablist = dlg.getByRole('tablist', { name: 'System design views' });
    await expect(tablist.getByRole('tab')).toHaveCount(4);
    await tablist.getByRole('tab', { name: 'Pipelines' }).click();
    await expect(dlg.getByRole('tabpanel', { name: 'Pipelines' })).toBeVisible();
    await tablist.getByRole('tab', { name: 'Pipelines' }).press('ArrowRight');
    await expect(dlg.getByRole('tabpanel', { name: 'Tools' })).toBeVisible();
    for (const name of ['Tools', 'Models', 'Agents']) {
      await tablist.getByRole('tab', { name }).click();
      const results = await new AxeBuilder({ page }).include('dialog[open]').withTags(TAGS).analyze();
      expect(results.violations.map((v) => `${name} ${v.id}: ${v.nodes.length}`)).toEqual([]);
    }
  });
}

test('explorer demos execute for real', async ({ page }) => {
  // Ten real demos in one test, one of them loading an embedding model from a
  // CDN: under a full parallel run the default 30 s budget is too tight.
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('explorer/');
  // Neural network: training lowers the loss.
  const nn = page.locator('#nn');
  await nn.getByRole('button', { name: '1 epoch' }).click();
  const loss1 = Number(await nn.locator('.nn-info div:nth-child(2) dd').innerText());
  for (let i = 0; i < 30; i++) await nn.getByRole('button', { name: '1 epoch' }).click();
  const loss2 = Number(await nn.locator('.nn-info div:nth-child(2) dd').innerText());
  expect(loss2).toBeLessThan(loss1);
  // Transformer: causal mask hides the future (upper triangle).
  await page.locator('#transformer').scrollIntoViewIfNeeded();
  await expect(page.locator('.tf-heat rect.cell').first()).toBeVisible();
  await expect(page.locator('.tf-heat title', { hasText: 'masked (future)' }).first()).toBeAttached();
  // RAG: the query runs through every stage and returns cited results.
  await page.locator('#rag').scrollIntoViewIfNeeded();
  await page.locator('.rag-q').fill('false positives on one GPU');
  await page.locator('#rag').getByRole('button', { name: 'Run query' }).click();
  await expect(page.locator('.rag-results li').first()).toContainText('ARGUS', { timeout: 15000 });
  await expect(page.locator('.rag-node.st-done')).toHaveCount(8);
  // Agents: grounded answer from the right project.
  await page.locator('#agents').scrollIntoViewIfNeeded();
  await page.locator('.ag-q').fill('Which project cut diagnosis time, and by how much?');
  await page.getByRole('button', { name: 'Run agents' }).click();
  await expect(page.locator('.ag-answer')).toContainText('3–4 days', { timeout: 20000 });
  // A-MEM: the reference call path runs and search_agentic returns results.
  await page.locator('#memory').scrollIntoViewIfNeeded();
  await page.locator('.am-in').fill('I prefer the windows closed when it rains');
  await page.locator('[data-am="add"]').click();
  await expect(page.locator('.am-trace .fn', { hasText: 'retriever.add_document' }).last()).toBeVisible({ timeout: 30000 });
  await page.locator('[data-am="search"]').click();
  await expect(page.locator('.am-trace .fn', { hasText: 'search_agentic' }).last()).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.am-insp')).toContainText('is_neighbor');
  // Live events monitor received real events.
  expect(Number(await page.locator('[data-k="events"]').first().innerText())).toBeGreaterThan(5);
});

test('new explorer labs compute real results', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('explorer/');
  // Attention: softmax rows sum to 1; FlashAttention tiles match plain attention.
  const at = page.locator('#attention');
  await at.scrollIntoViewIfNeeded();
  await expect(at.locator('.at-calc')).toContainText('Σ weights = 1.000');
  await at.getByRole('button', { name: 'Run all tiles' }).click();
  const diff = Number(await at.locator('[data-fa-diff]').innerText());
  expect(diff).toBeLessThan(1e-9);
  // Inference: beam search produces detokenized text.
  const inf = page.locator('#inference');
  await inf.scrollIntoViewIfNeeded();
  await inf.locator('select.inf-strat').selectOption('beam');
  await inf.getByRole('button', { name: 'Generate' }).click();
  await expect(inf.locator('[data-inf-text]')).not.toBeEmpty({ timeout: 10000 });
  await expect(inf.locator('[data-gpu-fit]')).toContainText('Fits on');
  // Embeddings: distance² = 2 − 2·cos holds for the top hit.
  const em = page.locator('#embeddings');
  await em.scrollIntoViewIfNeeded();
  const check = await em.locator('[data-em-check]').innerText();
  const [, a, b] = check.match(/= (\d+\.\d+), and 2 − 2 × \d+\.\d+ = (\d+\.\d+)/)!;
  expect(Math.abs(Number(a) - Number(b))).toBeLessThan(0.002);
  // Data layer: second identical query is a cache hit.
  const dl = page.locator('#data');
  await dl.scrollIntoViewIfNeeded();
  await dl.getByRole('button', { name: 'Run query' }).click();
  await expect(dl.locator('.dl-fused li').first()).toBeVisible({ timeout: 15000 });
  await dl.getByRole('button', { name: 'Run query' }).click();
  await expect(dl.locator('.dl-cachelog')).toContainText('Cache hit', { timeout: 15000 });
  // MCP: handshake, tools/list, tools/call; unknown tool gives a protocol error.
  const mcp = page.locator('#mcp');
  await mcp.scrollIntoViewIfNeeded();
  await mcp.getByRole('button', { name: 'Run task' }).click();
  await expect(mcp.locator('.mcp-answer')).toContainText('Neo4j is used by', { timeout: 30000 });
  await expect(mcp.locator('.mcp-msg', { hasText: 'notifications/initialized' })).toBeVisible();
  await mcp.locator('select.mcp-tool').selectOption('not_a_real_tool');
  await mcp.getByRole('button', { name: 'Send tools/call' }).click();
  await expect(mcp.locator('.mcp-answer')).toContainText('-32602', { timeout: 10000 });
  // Training: three optimisers finish with a best checkpoint each.
  const tr = page.locator('#training');
  await tr.scrollIntoViewIfNeeded();
  await tr.getByRole('button', { name: 'Train all three' }).click();
  await expect(tr.locator('.trun-out tbody tr')).toHaveCount(3, { timeout: 30000 });
});

test('each case study runs its own data path and MCP server', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('#project-argus-agentic-cyber-defence');
  const dlg = page.locator('dialog[open]');
  const lab = dlg.locator('[data-pl-root]');
  await lab.scrollIntoViewIfNeeded();
  await expect(lab.locator('.pl-arch')).toContainText('Neo4j');
  await expect(lab.locator('.pl-ans li').first()).toBeVisible({ timeout: 20000 });
  await expect(lab.locator('.pl-ops')).toContainText('BM25 keyword search');
  await lab.locator('.mcp-task').fill('What databases does ARGUS use?');
  await lab.getByRole('button', { name: 'Run task' }).click();
  await expect(lab.locator('.mcp-answer')).toContainText('Attack graph (Neo4j)', { timeout: 30000 });
  const results = await new AxeBuilder({ page }).include('dialog[open] [data-pl-root]').withTags(TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});
