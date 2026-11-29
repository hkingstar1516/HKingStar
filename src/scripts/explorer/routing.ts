// Workflow routing map: a batch of questions built from this site's real
// case-study data is run through the agents' routing rules in the browser
// (classify → retrieve → verify → retry → deliver). The ribbons show how the
// batch actually split — primary, metrics and fallback paths — not invented
// percentages.
import { tokenize, hashVec, cosine, svg, colors, onTheme, bus, reduceMotion } from './util';

type Doc = { id: string; title: string; text: string };
type Metric = { project: string; value: string; label: string };
type Path = 'primary' | 'secondary' | 'fallback';

export function initRouting(root: HTMLElement, docs: Doc[], metrics: Metric[]) {
  const fig = root.querySelector('svg.rt-svg') as SVGSVGElement;
  const legend = root.querySelector('.rt-legend') as HTMLElement;
  const samples = root.querySelector('.rt-samples') as HTMLElement;
  const terms = docs.map((d) => tokenize(d.title + ' ' + d.text));
  const df = new Map<string, number>();
  terms.forEach((ts) => new Set(ts).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
  const idf = new Map([...df].map(([t, n]) => [t, Math.log((docs.length + 1) / (n + 1)) + 1]));
  const vecs = terms.map((t) => hashVec(t, 1024, idf));

  // Questions generated from real data: one per metric, one per project, one per shared technology.
  const qs: string[] = [
    ...metrics.map((m) => `How much did ${m.project} improve ${m.label}?`),
    ...docs.map((d) => `How does ${d.title} work?`),
    ...['LangGraph', 'Qdrant', 'Neo4j', 'Kafka', 'vLLM', 'MCP', 'ChromaDB', 'Unreal Engine 5'].map((t) => `Which system uses ${t}?`),
  ];
  type R = { q: string; path: Path; retried: boolean; grounded: boolean; ms: number };
  let results: R[] = [];

  function route(q: string): R {
    const t0 = performance.now();
    const qt = tokenize(q);
    const wantsNumbers = /\b(how much|how many|improve|cut|faster|percent|recall|memory|time)\b/i.test(q);
    const qv = hashVec(qt, 1024, idf);
    const ranked = vecs.map((v, i) => ({ d: docs[i], s: cosine(qv, v) })).sort((a, b) => b.s - a.s);
    const grounded = (k: number) => {
      const top = ranked.slice(0, k).map((x) => x.d.title);
      if (wantsNumbers) return metrics.some((m) => top.includes(m.project) && qt.some((t) => m.label.toLowerCase().includes(t)));
      return ranked[0].s > 0.12 && qt.some((t) => ranked.slice(0, k).some((x) => x.d.text.toLowerCase().includes(t)));
    };
    const first = grounded(2);
    const second = first || grounded(5);
    return { q, path: !first ? 'fallback' : wantsNumbers ? 'secondary' : 'primary', retried: !first, grounded: second, ms: performance.now() - t0 };
  }
  function run() {
    const t0 = performance.now();
    results = qs.map(route);
    bus.emit({ source: 'Routing', name: `${results.length} questions routed`, status: 'done', ms: performance.now() - t0, detail: `${results.filter((r) => r.retried).length} needed the fallback path` });
    draw();
  }
  function draw() {
    const c = colors();
    const cs = getComputedStyle(document.documentElement);
    const pc: Record<Path, [string, string]> = { primary: [cs.getPropertyValue('--viz-blue').trim(), cs.getPropertyValue('--viz-violet').trim()], secondary: [cs.getPropertyValue('--viz-cyan').trim(), cs.getPropertyValue('--viz-blue').trim()], fallback: [cs.getPropertyValue('--viz-amber').trim(), c.accent] };
    fig.replaceChildren();
    const n = results.length || 1;
    const count = (p: Path) => results.filter((r) => r.path === p).length;
    const limited = results.filter((r) => !r.grounded).length;
    const stages = ['Intake', 'Classify', 'Retrieve', 'Verify', 'Deliver'];
    const X = stages.map((_, i) => 70 + i * 205);
    const H = 300, scale = (H - 70) / n;
    const defs = svg('defs', {}, fig);
    const glow = svg('filter', { id: 'rt-glow', x: '-20%', y: '-50%', width: '140%', height: '200%' }, defs);
    svg('feGaussianBlur', { stdDeviation: 4, result: 'b' }, glow);
    const merge = svg('feMerge', {}, glow); svg('feMergeNode', { in: 'b' }, merge); svg('feMergeNode', { in: 'SourceGraphic' }, merge);
    (['primary', 'secondary', 'fallback'] as Path[]).forEach((p) => { const g = svg('linearGradient', { id: `rt-${p}`, x1: 0, x2: 1, y1: 0, y2: 0 }, defs); svg('stop', { offset: 0, 'stop-color': pc[p][0] }, g); svg('stop', { offset: 1, 'stop-color': pc[p][1] }, g); });
    // Lane offsets per stage: paths split after Classify, fallback separates at Verify and rejoins at Deliver.
    const cnt = { primary: count('primary'), secondary: count('secondary'), fallback: count('fallback') };
    const lanes: Record<Path, number[]> = { primary: [], secondary: [], fallback: [] };
    stages.forEach((_, i) => {
      let y = 40;
      const order: Path[] = ['primary', 'secondary', 'fallback'];
      const gap = i === 0 || i === 4 ? 0 : 22;
      for (const p of order) {
        const w = cnt[p] * scale;
        const off = i === 3 && p === 'fallback' ? 26 : 0;
        lanes[p][i] = y + off + w / 2;
        y += w + gap + off;
      }
    });
    (['primary', 'secondary', 'fallback'] as Path[]).forEach((p) => {
      if (!cnt[p]) return;
      const w = cnt[p] * scale;
      let d = `M${X[0]} ${lanes[p][0]}`;
      for (let i = 1; i < X.length; i++) { const mx = (X[i - 1] + X[i]) / 2; d += ` C${mx} ${lanes[p][i - 1]} ${mx} ${lanes[p][i]} ${X[i]} ${lanes[p][i]}`; }
      svg('path', { d, fill: 'none', stroke: `url(#rt-${p})`, 'stroke-width': Math.max(2, w), 'stroke-opacity': 0.28, filter: 'url(#rt-glow)' }, fig);
      svg('path', { d, fill: 'none', stroke: `url(#rt-${p})`, 'stroke-width': Math.max(1.5, w * 0.35), 'stroke-opacity': 0.9 }, fig);
      if (!reduceMotion()) {
        const fl = svg('path', { d, fill: 'none', stroke: c.text, 'stroke-width': 1.2, 'stroke-dasharray': '2 14', 'stroke-opacity': 0.7, class: 'rt-flow' }, fig);
        svg('animate', { attributeName: 'stroke-dashoffset', from: 0, to: -32, dur: '0.9s', repeatCount: 'indefinite' }, fl);
      }
      stages.forEach((_, i) => {
        if (i === 0 || (i === 4 && p !== 'primary')) return;
        const pct = Math.round((cnt[p] / n) * 100);
        const t = svg('text', { x: X[i] + 10, y: lanes[p][i] - Math.max(2, w) / 2 - 6, 'font-size': 11, 'font-family': 'var(--font-mono)', fill: pc[p][0] }, fig);
        t.textContent = `${pct}%`;
      });
    });
    stages.forEach((s, i) => {
      svg('line', { x1: X[i], y1: 24, x2: X[i], y2: H + 4, stroke: c.border, 'stroke-dasharray': '2 4' }, fig);
      const t = svg('text', { x: X[i], y: 16, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 500, fill: c.text }, fig); t.textContent = s;
    });
    const dc = svg('circle', { cx: X[4], cy: lanes.primary[4], r: 14, fill: c.raised, stroke: c.ok, 'stroke-width': 1.6 }, fig); void dc;
    const tick = svg('path', { d: `M${X[4] - 6} ${lanes.primary[4]} l4 4 l8 -9`, fill: 'none', stroke: c.ok, 'stroke-width': 2, 'stroke-linecap': 'round' }, fig); void tick;
    legend.innerHTML = (['primary', 'secondary', 'fallback'] as Path[]).map((p) => `<span><i style="background:linear-gradient(90deg,${pc[p][0]},${pc[p][1]})"></i>${p === 'primary' ? 'Primary: answered from the case studies' : p === 'secondary' ? 'Secondary: the metrics branch ran alongside' : 'Fallback: the checker sent it back for a wider search'} <span class="mono">${cnt[p]} · ${Math.round((cnt[p] / n) * 100)}%</span></span>`).join('')
      + `<span class="label">${n} real questions · ${limited} still ungrounded after retry · avg ${(results.reduce((a, r) => a + r.ms, 0) / n).toFixed(2)} ms each</span>`;
    samples.innerHTML = (['primary', 'secondary', 'fallback'] as Path[]).map((p) => `<div><p class="label">${p}</p><ul>${results.filter((r) => r.path === p).slice(0, 3).map((r) => `<li>${r.q}${!r.grounded ? ' <span class="label">(ungrounded)</span>' : ''}</li>`).join('')}</ul></div>`).join('');
  }
  root.querySelector('[data-rt="run"]')!.addEventListener('click', run);
  onTheme(draw);
  new IntersectionObserver((es, io) => es.forEach((x) => { if (x.isIntersecting) { io.disconnect(); run(); } }), { threshold: 0.2 }).observe(root);
}
