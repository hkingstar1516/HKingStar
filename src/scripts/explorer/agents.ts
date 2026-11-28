// Agent orchestration, executed live: rule-based agents (no LLM) coordinate
// through a planner, call tools from a registry, run branches in parallel,
// get checked by a grounding critic that can send work back, and write to
// session memory. Every state change on the graph is a real execution event
// with its own timestamp and duration.
import { bus, tokenize, hashVec, cosine, svg, colors, onTheme, fmt } from './util';

type Doc = { id: string; title: string; text: string };
type Metric = { project: string; value: string; label: string };
type State = 'idle' | 'waiting' | 'running' | 'done' | 'error' | 'skipped';
type Node = { id: string; label: string; kind: 'agent' | 'tool' | 'memory'; x: number; y: number; state: State; ms?: number; note?: string };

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
  function draw() {
    const c = colors();
    graph.replaceChildren();
    for (const [a, b] of E) {
      const A = byId.get(a)!, B = byId.get(b)!;
      const on = hot && ((hot[0] === a && hot[1] === b) || (hot[0] === b && hot[1] === a));
      const d = a === 'critic' && b === 'case' ? `M${A.x} ${A.y - 22} C${A.x - 60} ${A.y - 150} ${B.x + 60} ${B.y - 80} ${B.x + 60} ${B.y}` : `M${A.x} ${A.y} L${B.x} ${B.y}`;
      svg('path', { d, fill: 'none', stroke: on ? c.accent : c.strong, 'stroke-width': on ? 2 : 1, 'stroke-dasharray': B.kind !== 'agent' || A.kind !== 'agent' ? '3 4' : a === 'critic' && b === 'case' ? '5 4' : '0' }, graph);
      if (on) { const p = svg('circle', { r: 4.5, fill: c.accent }, graph); svg('animateMotion', { dur: '0.5s', fill: 'freeze', path: hot![0] === a ? d : d }, p); }
    }
    const lab = svg('text', { x: 560, y: 66, 'font-size': 9.5, 'font-family': 'var(--font-mono)', fill: c.text3 }, graph); lab.textContent = 'retry if ungrounded';
    for (const n of N) {
      const w = n.kind === 'agent' ? 132 : 150, h = 46;
      const col = n.state === 'error' ? '#e5484d' : n.state === 'done' ? c.accent : n.state === 'running' ? c.text : c.strong;
      const g = svg('g', { transform: `translate(${n.x},${n.y})`, class: `ag-node ag-${n.state}` }, graph);
      svg('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: n.kind === 'memory' ? 18 : 8, fill: n.state === 'running' || n.state === 'done' ? c.accentSub : c.raised, stroke: col, 'stroke-width': n.state === 'running' ? 2 : 1 }, g);
      const t = svg('text', { 'text-anchor': 'middle', y: -3, 'font-size': 11.5, 'font-weight': 500, fill: c.text }, g); t.textContent = n.label;
      const s = svg('text', { 'text-anchor': 'middle', y: 12, 'font-size': 9, 'font-family': 'var(--font-mono)', fill: n.state === 'error' ? '#e5484d' : c.text3 }, g);
      s.textContent = n.state === 'done' && n.ms != null ? `done · ${n.ms < 0.1 ? '<0.1' : fmt(n.ms, 1)} ms` : n.kind === 'tool' && n.state === 'idle' ? '3 tools' : n.state;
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
    entry(n.label, msg(r), n.ms);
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
    N.forEach((n) => { n.state = n.kind === 'agent' ? 'waiting' : 'idle'; n.ms = undefined; });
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
        if (!ok) { byId.get('critic')!.state = 'error'; entry('Grounding critic', 'still ungrounded after retry — answer limited to sources', undefined, 'error'); draw(); }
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
}
