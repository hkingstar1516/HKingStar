// Agent orchestration, executed live: rule-based agents (no LLM) coordinate
// through a planner, call tools from a registry, run branches in parallel,
// get checked by a grounding critic that can send work back, and write to
// session memory. Every state change on the graph is a real execution event
// with its own timestamp and duration.
import { bus, tokenize, hashVec, cosine, svg, colors, onTheme, fmt, autoplay } from './util';

type Doc = { id: string; title: string; text: string };
type Metric = { project: string; value: string; label: string };
type State = 'idle' | 'waiting' | 'running' | 'done' | 'error' | 'skipped';
type Node = { id: string; label: string; kind: 'agent' | 'tool' | 'memory'; x: number; y: number; state: State; ms?: number; note?: string; out?: string };

export function initAgents(root: HTMLElement, docs: Doc[], metrics: Metric[]) {
  const graph = root.querySelector('svg.ag-graph') as SVGSVGElement;
  const log = root.querySelector('.ag-log') as HTMLOListElement;
  const answer = root.querySelector('.ag-answer') as HTMLElement;
  const input = root.querySelector('input.ag-q') as HTMLInputElement;
  const N: Node[] = [
    { id: 'planner', label: 'Planner', kind: 'agent', x: 110, y: 170, state: 'idle' },
    { id: 'case', label: 'Case retriever', kind: 'agent', x: 330, y: 80, state: 'idle' },
    { id: 'metric', label: 'Metrics retriever', kind: 'agent', x: 330, y: 260, state: 'idle' },
    { id: 'analyst', label: 'Analyst', kind: 'agent', x: 540, y: 170, state: 'idle' },
    { id: 'critic', label: 'Grounding critic', kind: 'agent', x: 730, y: 170, state: 'idle' },
    { id: 'writer', label: 'Writer', kind: 'agent', x: 900, y: 170, state: 'idle' },
    { id: 'tools', label: 'Tool registry', kind: 'tool', x: 440, y: 20, state: 'idle', note: 'search_cases · search_metrics · extract_numbers' },
    { id: 'mem', label: 'Session memory', kind: 'memory', x: 730, y: 320, state: 'idle' },
  ];
  const E: [string, string][] = [['planner', 'case'], ['planner', 'metric'], ['case', 'analyst'], ['metric', 'analyst'], ['analyst', 'critic'], ['critic', 'writer'], ['critic', 'case'], ['case', 'tools'], ['metric', 'tools'], ['analyst', 'tools'], ['writer', 'mem'], ['planner', 'mem']];
  const byId = new Map(N.map((n) => [n.id, n]));
  let hot: [string, string] | null = null;
  const memory: string[] = [];
  const HUE: Record<string, string> = { planner: '--accent', case: '--viz-blue', metric: '--viz-cyan', analyst: '--viz-amber', critic: '--viz-violet', writer: '--viz-green', tools: '--viz-amber', mem: '--viz-cyan' };
  function draw() {
    const c = colors();
    const cs = getComputedStyle(document.documentElement);
    const hv = (v: string) => cs.getPropertyValue(v).trim();
    graph.replaceChildren();
    const defs = svg('defs', {}, graph);
    const f = svg('filter', { id: 'ag-glow', x: '-30%', y: '-60%', width: '160%', height: '220%' }, defs);
    svg('feGaussianBlur', { stdDeviation: 4, result: 'b' }, f);
    const mg = svg('feMerge', {}, f); svg('feMergeNode', { in: 'b' }, mg); svg('feMergeNode', { in: 'SourceGraphic' }, mg);
    svg('rect', { x: 0, y: -10, width: 1000, height: 360, fill: hv('--canvas') }, graph);
    for (const [a, b] of E) {
      const A = byId.get(a)!, B = byId.get(b)!;
      const on = hot && ((hot[0] === a && hot[1] === b) || (hot[0] === b && hot[1] === a));
      const retry = a === 'critic' && b === 'case';
      const d = retry ? `M${A.x} ${A.y - 32} C${A.x - 60} ${A.y - 160} ${B.x + 60} ${B.y - 90} ${B.x + 75} ${B.y - 10}` : `M${A.x} ${A.y} C${(A.x + B.x) / 2} ${A.y} ${(A.x + B.x) / 2} ${B.y} ${B.x} ${B.y}`;
      const col = hv(HUE[b] ?? '--accent');
      const done = A.state === 'done' && (B.state === 'done' || B.state === 'running');
      svg('path', { d, fill: 'none', stroke: on || done ? col : c.strong, 'stroke-width': on ? 2.4 : done ? 1.6 : 1, 'stroke-opacity': on ? 1 : done ? 0.75 : 0.7, 'stroke-dasharray': retry || B.kind !== 'agent' || A.kind !== 'agent' ? '4 5' : '0', filter: on ? 'url(#ag-glow)' : '' }, graph);
      if (on) { const p = svg('circle', { r: 5, fill: col, filter: 'url(#ag-glow)' }, graph); svg('animateMotion', { dur: '0.5s', fill: 'freeze', path: hot![0] === a ? d : d, keyPoints: hot![0] === a ? '0;1' : '1;0', keyTimes: '0;1', calcMode: 'linear' }, p); }
    }
    const lab = svg('text', { x: 520, y: 46, 'font-size': 9.5, 'font-family': 'var(--font-mono)', fill: c.text3 }, graph); lab.textContent = 'retry if ungrounded';
    for (const n of N) {
      const w = n.kind === 'agent' ? 150 : 160, h = n.kind === 'agent' ? 62 : 48;
      const col = n.state === 'error' ? '#e5484d' : hv(HUE[n.id] ?? '--accent');
      const on = n.state === 'running' || n.state === 'done';
      const g = svg('g', { transform: `translate(${n.x - w / 2},${n.y - h / 2})`, class: `ag-node ag-${n.state}` }, graph);
      svg('rect', { width: w, height: h, rx: n.kind === 'memory' ? 22 : 10, fill: c.surface, stroke: col, 'stroke-opacity': on || n.state === 'error' ? 1 : 0.4, 'stroke-width': n.state === 'running' ? 2 : 1.2, filter: n.state === 'running' ? 'url(#ag-glow)' : '' }, g);
      if (n.kind === 'agent') svg('rect', { width: w, height: 4, rx: 2, fill: col, 'fill-opacity': on ? 1 : 0.35 }, g);
      svg('circle', { cx: 12, cy: 18, r: 4, fill: on ? col : 'none', stroke: col }, g);
      const t = svg('text', { x: 22, y: 22, 'font-size': 12, 'font-weight': 600, fill: c.text }, g); t.textContent = n.label;
      const s = svg('text', { x: 12, y: 40, 'font-size': 9.5, 'font-family': 'var(--font-mono)', fill: n.state === 'error' ? '#e5484d' : on ? col : c.text3 }, g);
      s.textContent = n.state === 'done' && n.ms != null ? `✓ done · ${n.ms < 0.1 ? '<0.1' : fmt(n.ms, 1)} ms` : n.kind === 'tool' && n.state === 'idle' ? '3 tools registered' : n.state === 'running' ? '● running…' : n.state === 'error' ? '✕ rejected' : n.state === 'skipped' ? '– branch skipped' : `○ ${n.state}`;
      if (n.kind === 'agent' && n.out) { const o = svg('text', { x: 12, y: 54, 'font-size': 9, fill: c.text3 }, g); o.textContent = n.out.slice(0, 28); }
    }
  }
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  function entry(who: string, what: string, ms?: number, status: 'done' | 'error' | 'info' = 'done') {
    const li = document.createElement('li');
    li.className = `ev ev-${status}`;
    li.innerHTML = `<span class="mono t">${new Date().toLocaleTimeString()}</span><span class="src label">${who}</span><span class="nm">${what}</span>${ms != null ? `<span class="st mono">${ms < 0.1 ? '<0.1' : fmt(ms, 2)} ms</span>` : ''}`;
    log.prepend(li);
    bus.emit({ source: 'Agents', name: `${who}: ${what}`, status, ms });
  }
  async function step<T>(id: string, fn: () => T, msg: (r: T) => string, from?: string): Promise<T> {
    const n = byId.get(id)!;
    if (from) { hot = [from, id]; draw(); await sleep(520); }
    n.state = 'running';
    hot = null;
    draw();
    await sleep(380);
    const t0 = performance.now();
    const r = fn();
    n.ms = performance.now() - t0;
    n.state = 'done';
    n.out = msg(r);
    entry(n.label, n.out, n.ms);
    draw();
    return r;
  }
  async function tool<T>(agent: string, name: string, fn: () => T, msg: (r: T) => string): Promise<T> {
    const t = byId.get('tools')!;
    hot = [agent, 'tools']; t.state = 'running'; draw();
    await sleep(420);
    const t0 = performance.now();
    const r = fn();
    const ms = performance.now() - t0;
    t.state = 'done'; t.ms = ms; hot = null;
    entry('Tool registry', `${name}() → ${msg(r)}`, ms);
    draw();
    return r;
  }
  const docTerms = docs.map((d) => tokenize(d.title + ' ' + d.text));
  const df = new Map<string, number>();
  docTerms.forEach((ts) => new Set(ts).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
  const idf = new Map([...df].map(([t, n]) => [t, Math.log((docs.length + 1) / (n + 1)) + 1]));
  const docVecs = docs.map((d, i) => ({ d, v: hashVec(docTerms[i], 1024, idf) }));
  async function run() {
    N.forEach((n) => { n.state = n.kind === 'agent' ? 'waiting' : 'idle'; n.ms = undefined; n.out = undefined; });
    log.replaceChildren();
    answer.textContent = '';
    draw();
    const q = input.value.trim() || 'Which project cut diagnosis time, and by how much?';
    const qt = tokenize(q);
    const wantsNumbers = /\b(how much|how many|by how|faster|time|percent|%|recall|memory|cut|reduce|metric|numbers?)\b/i.test(q);
    const plan = await step('planner', () => ({ branches: wantsNumbers ? ['case', 'metric'] : ['case'] }), (p) => `plan: ${p.branches.length === 2 ? 'case retriever ∥ metrics retriever (parallel)' : 'case retriever only (conditional branch: no numbers asked)'}`);
    if (!wantsNumbers) { byId.get('metric')!.state = 'skipped'; draw(); }
    let widen = 0;
    let cases: { d: Doc; s: number }[] = [];
    let mets: Metric[] = [];
    // parallel retrieval
    const caseTask = (async () => {
      await step('case', () => null, () => 'started', 'planner');
      cases = await tool('case', 'search_cases', () => { const v = hashVec(qt, 1024, idf); return docVecs.map((x) => ({ d: x.d, s: cosine(v, x.v) })).sort((a, b) => b.s - a.s).slice(0, 2 + widen); }, (r) => r.map((x) => `${x.d.title} (${fmt(x.s, 2)})`).join(', '));
    })();
    const metricTask = plan.branches.includes('metric') ? (async () => {
      await step('metric', () => null, () => 'started', 'planner');
      mets = await tool('metric', 'search_metrics', () => metrics.filter((m) => qt.some((t) => (m.label + ' ' + m.value).toLowerCase().includes(t))).slice(0, 4), (r) => `${r.length} metrics`);
    })() : Promise.resolve();
    await Promise.all([caseTask, metricTask]);
    let attempt = 0;
    for (;;) {
      const facts = await step('analyst', () => { const pool = cases.map((c) => c.d.title); return { pool, nums: mets.filter((m) => pool.includes(m.project)) }; }, (r) => `${r.nums.length} metrics belong to the retrieved projects`, attempt ? 'case' : 'case');
      await tool('analyst', 'extract_numbers', () => cases.flatMap((c) => c.d.text.match(/\d[\d.,]*\s?(?:%|ms|min|minutes|days|GB|MB|×|x)?/g) ?? []).slice(0, 6), (r) => r.join(' · ') || 'none');
      const ok = await step('critic', () => (wantsNumbers ? facts.nums.length > 0 : cases.length > 0), (g) => (g ? 'grounded: every number traces to a source' : 'ungrounded: no metric matches the retrieved projects'), 'analyst');
      if (ok || attempt >= 1) {
        if (!ok) { byId.get('critic')!.state = 'error'; entry('Grounding critic', 'still not backed by a source after the retry, so the answer sticks to what was found', undefined, 'error'); draw(); }
        const text = await step('writer', () => {
          const lines = cases.map((c) => `• ${c.d.title}: ${c.d.text.split('. ')[0]}.`);
          const nums = facts.nums.map((m) => `  – ${m.project}: ${m.value} ${m.label}`);
          return `Answer (assembled from sources, no LLM):\n${lines.join('\n')}${nums.length ? '\nMeasured:\n' + nums.join('\n') : ''}`;
        }, () => 'composed answer from cited sources', 'critic');
        answer.textContent = text;
        await step('mem', () => { memory.push(q); return memory.length; }, (k) => `stored question #${k} for this session`, 'writer');
        break;
      }
      // conditional retry branch: widen the search and go round again
      byId.get('critic')!.state = 'error';
      entry('Grounding critic', 'sending back to Case retriever with a wider search', undefined, 'error');
      draw();
      attempt++;
      widen = 3;
      hot = ['critic', 'case']; draw(); await sleep(600);
      cases = await tool('case', 'search_cases', () => { const v = hashVec(qt, 1024, idf); return docVecs.map((x) => ({ d: x.d, s: cosine(v, x.v) })).sort((a, b) => b.s - a.s).slice(0, 2 + widen); }, (r) => `${r.length} projects (widened)`);
    }
  }
  root.querySelector('[data-ag="run"]')!.addEventListener('click', () => void run());
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void run(); } });
  onTheme(draw);
  draw();
  new IntersectionObserver((es, io) => es.forEach((x) => { if (x.isIntersecting) { io.disconnect(); void run(); } }), { threshold: 0.3 }).observe(root);
  const tasks = ['How much did MOP Agent cut CI memory?', 'Which system simulates floods, and how fast?', 'How does BioAI work?', 'Which project reached 0.00% false positives?', 'Which project cut diagnosis time, and by how much?'];
  let ti = 0;
  autoplay(root, 13000, async () => { input.value = tasks[ti++ % tasks.length]; await run(); });
}
