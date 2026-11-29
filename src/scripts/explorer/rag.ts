// Live RAG pipeline, executed in the browser on this site's own case studies.
// Every node lights up from real execution events with measured durations:
// parse → chunk → embed → index → (query) embed → hybrid retrieve → rerank →
// build context. The LLM step is not connected on a static site — the
// constructed prompt is shown instead. Educational: hashed TF-IDF vectors,
// not a neural embedding model.
import { bus, tokenize, hashVec, cosine, euclid, pca2, svg, colors, onTheme, fmt, autoplay } from './util';

type Doc = { id: string; title: string; text: string };
type Chunk = { id: number; doc: string; title: string; text: string; terms: string[]; vec?: Float32Array };
type Stage = { key: string; label: string; status: 'idle' | 'active' | 'done' | 'error' | 'skipped'; ms?: number; out?: string; t?: number };

export function initRAG(root: HTMLElement, docs: Doc[]) {
  const stages: Stage[] = [
    { key: 'parse', label: 'Parse', status: 'idle' },
    { key: 'chunk', label: 'Chunk', status: 'idle' },
    { key: 'embed', label: 'Embed', status: 'idle' },
    { key: 'index', label: 'Index', status: 'idle' },
    { key: 'qembed', label: 'Query embed', status: 'idle' },
    { key: 'retrieve', label: 'Hybrid retrieve', status: 'idle' },
    { key: 'rerank', label: 'Rerank', status: 'idle' },
    { key: 'context', label: 'Build context', status: 'idle' },
    { key: 'llm', label: 'LLM', status: 'idle' },
  ];
  const graph = root.querySelector('svg.rag-graph') as SVGSVGElement;
  const detail = root.querySelector('.rag-detail') as HTMLElement;
  const results = root.querySelector('.rag-results') as HTMLElement;
  const space = root.querySelector('svg.rag-space') as SVGSVGElement;
  const qInput = root.querySelector('input.rag-q') as HTMLInputElement;
  const failBox = root.querySelector('input.rag-fail') as HTMLInputElement;
  let chunks: Chunk[] = [];
  let idf = new Map<string, number>();
  let bm25: { df: Map<string, number>; avg: number } = { df: new Map(), avg: 1 };
  let selected = 0;
  let qvec: Float32Array | null = null;
  let hits: { c: Chunk; dense: number; sparse: number; rrf: number; rerank: number }[] = [];
  let packet = -1;

  // node-editor layout: ingest row on top, query row below; Index feeds retrieval
  const POS = [[16, 24], [200, 24], [384, 24], [568, 24], [16, 168], [200, 168], [384, 168], [568, 168], [752, 168]];
  const LINKS: [number, number][] = [[0, 1], [1, 2], [2, 3], [4, 5], [3, 5], [5, 6], [6, 7], [7, 8]];
  const HUE = ['--viz-blue', '--viz-blue', '--viz-violet', '--viz-cyan', '--viz-violet', '--viz-cyan', '--viz-amber', '--viz-green', '--accent'];
  const NW = 140, NH = 72;
  const edgePath = ([a, b]: [number, number]) => { const [x1, y1] = [POS[a][0] + NW, POS[a][1] + NH / 2], [x2, y2] = [POS[b][0], POS[b][1] + NH / 2]; const m = Math.max(40, (x2 - x1) / 2); return `M${x1} ${y1} C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}`; };
  function drawGraph() {
    const c = colors();
    const cs = getComputedStyle(document.documentElement);
    const hv = (v: string) => cs.getPropertyValue(v).trim();
    graph.replaceChildren();
    graph.setAttribute('viewBox', '0 0 910 262');
    const defs = svg('defs', {}, graph);
    const f = svg('filter', { id: 'rag-glow', x: '-20%', y: '-50%', width: '140%', height: '200%' }, defs);
    svg('feGaussianBlur', { stdDeviation: 3, result: 'b' }, f);
    const mg = svg('feMerge', {}, f); svg('feMergeNode', { in: 'b' }, mg); svg('feMergeNode', { in: 'SourceGraphic' }, mg);
    const pat = svg('pattern', { id: 'rag-grid', width: 22, height: 22, patternUnits: 'userSpaceOnUse' }, defs);
    svg('path', { d: 'M22 0H0V22', fill: 'none', stroke: c.border }, pat);
    svg('rect', { width: 910, height: 262, fill: hv('--canvas') }, graph);
    svg('rect', { width: 910, height: 262, fill: 'url(#rag-grid)' }, graph);
    const lab = (x: number, y: number, t: string) => { const e = svg('text', { x, y, 'font-size': 9, 'font-family': 'var(--font-mono)', fill: c.text3 }, graph); e.textContent = t; };
    lab(20, 14, 'INGEST · DOCUMENTS → INDEX'); lab(20, 158, 'QUERY · QUESTION → CONTEXT → LLM');
    LINKS.forEach(([a, b]) => {
      const d = edgePath([a, b]);
      const done = stages[a].status === 'done' && stages[b].status !== 'idle';
      const col = hv(HUE[b]);
      svg('path', { d, fill: 'none', stroke: done ? col : c.strong, 'stroke-width': done ? 2 : 1.2, 'stroke-opacity': done ? 0.9 : 0.8, filter: done ? 'url(#rag-glow)' : '' }, graph);
      if (packet === a) {
        const p = svg('circle', { r: 4, fill: col, filter: 'url(#rag-glow)' }, graph);
        const am = svg('animateMotion', { dur: '0.35s', fill: 'freeze', path: d }, p);
        (am as unknown as SVGAnimationElement).beginElement?.();
      }
    });
    stages.forEach((s, i) => {
      const [x, y] = POS[i];
      const col = s.status === 'error' ? '#e5484d' : hv(HUE[i]);
      const on = s.status === 'active' || s.status === 'done';
      const g = svg('g', { class: `rag-node st-${s.status}`, transform: `translate(${x},${y})`, tabindex: 0, role: 'button' }, graph);
      g.dataset.i = String(i);
      svg('rect', { width: NW, height: NH, rx: 10, fill: c.surface, stroke: i === selected ? c.text : col, 'stroke-opacity': on || i === selected ? 1 : 0.45, 'stroke-width': i === selected ? 1.8 : 1.2, filter: s.status === 'active' ? 'url(#rag-glow)' : '' }, g);
      svg('rect', { width: NW, height: 4, rx: 2, fill: col, 'fill-opacity': on ? 1 : 0.35 }, g);
      svg('circle', { cx: 0, cy: NH / 2, r: 4, fill: c.surface, stroke: col }, g);
      svg('circle', { cx: NW, cy: NH / 2, r: 4, fill: on ? col : c.surface, stroke: col }, g);
      const t = svg('text', { x: 12, y: 26, 'font-size': 12.5, 'font-weight': 600, fill: c.text }, g); t.textContent = s.label;
      const m = svg('text', { x: 12, y: 44, 'font-size': 10, 'font-family': 'var(--font-mono)', fill: s.status === 'error' ? '#e5484d' : on ? col : c.text3 }, g);
      m.textContent = s.status === 'idle' ? '○ waiting' : s.status === 'active' ? '● running…' : s.status === 'error' ? '✕ failed, retrying' : s.status === 'skipped' ? '– not connected' : `✓ ${(s.ms ?? 0) < 0.1 ? '<0.1' : fmt(s.ms ?? 0, 1)} ms`;
      const o = svg('text', { x: 12, y: 60, 'font-size': 9.5, fill: c.text3 }, g); o.textContent = (s.out ?? '').split('\n')[0].slice(0, 26);
    });
    detail.innerHTML = '';
    const s = stages[selected];
    const h3 = document.createElement('p');
    h3.innerHTML = `<span class="label">${s.label} · ${s.status}${s.t ? ' · ' + new Date(s.t).toLocaleTimeString() : ''}${s.ms != null ? ' · ' + fmt(s.ms, 2) + ' ms' : ''}</span>`;
    detail.appendChild(h3);
    const pre = document.createElement('pre');
    pre.className = 'mono';
    pre.tabIndex = 0;
    pre.textContent = s.out ?? 'No output yet.';
    detail.appendChild(pre);
  }
  async function run(i: number, fn: () => string, opts: { fail?: boolean } = {}) {
    const s = stages[i];
    s.status = 'active';
    s.t = Date.now();
    bus.emit({ source: 'RAG', name: s.label, status: 'start' });
    drawGraph();
    await new Promise((r) => setTimeout(r, 140)); // let the frame paint so the active state is visible
    const t0 = performance.now();
    try {
      if (opts.fail) throw new Error('Failure injected by the demo switch. Retrying.');
      s.out = fn();
      s.ms = performance.now() - t0;
      s.status = 'done';
      bus.emit({ source: 'RAG', name: s.label, status: 'done', ms: s.ms, detail: s.out.split('\n')[0] });
    } catch (e) {
      s.ms = performance.now() - t0;
      s.status = 'error';
      s.out = String((e as Error).message);
      bus.emit({ source: 'RAG', name: s.label, status: 'error', ms: s.ms, detail: s.out });
      drawGraph();
      await new Promise((r) => setTimeout(r, 600));
      return run(i, fn); // one retry, without the injected failure
    }
    packet = i;
    drawGraph();
    await new Promise((r) => setTimeout(r, 360));
    packet = -1;
  }

  async function ingest() {
    stages.forEach((s) => { s.status = 'idle'; s.ms = undefined; s.out = undefined; });
    let parsed: Doc[] = [];
    await run(0, () => { parsed = docs.map((d) => ({ ...d, text: d.text.replace(/\s+/g, ' ').trim() })); return `${parsed.length} documents parsed (this site's case studies)\n` + parsed.slice(0, 3).map((d) => `• ${d.title}: ${d.text.slice(0, 80)}…`).join('\n'); });
    await run(1, () => {
      chunks = [];
      for (const d of parsed) {
        const sents = d.text.split(/(?<=[.!?])\s+/);
        let buf = '';
        for (const s of sents) {
          if ((buf + ' ' + s).length > 260 && buf) { chunks.push({ id: chunks.length, doc: d.id, title: d.title, text: buf.trim(), terms: [] }); buf = ''; }
          buf += ' ' + s;
        }
        if (buf.trim()) chunks.push({ id: chunks.length, doc: d.id, title: d.title, text: buf.trim(), terms: [] });
      }
      chunks.forEach((c) => (c.terms = tokenize(c.title + ' ' + c.text)));
      return `${chunks.length} chunks · sentence-aware, ≤ 260 chars\nexample: "${chunks[0]?.text.slice(0, 120)}…"`;
    });
    await run(2, () => {
      const df = new Map<string, number>();
      chunks.forEach((c) => new Set(c.terms).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
      idf = new Map([...df].map(([t, n]) => [t, Math.log((chunks.length + 1) / (n + 1)) + 1]));
      chunks.forEach((c) => (c.vec = hashVec(c.terms, 256, idf)));
      return `${chunks.length} vectors · 256 dims · TF-IDF weights, feature hashing, L2-normalised\nvec[0][0..6] = [${Array.from(chunks[0].vec!.slice(0, 6)).map((x) => x.toFixed(3)).join(', ')}]`;
    }, { fail: failBox?.checked });
    await run(3, () => {
      const df = new Map<string, number>();
      chunks.forEach((c) => new Set(c.terms).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
      bm25 = { df, avg: chunks.reduce((s, c) => s + c.terms.length, 0) / chunks.length };
      return `Dense index: ${chunks.length} vectors (exact cosine)\nSparse index: inverted index, ${df.size} terms (BM25, k1=1.2, b=0.75)`;
    });
    drawSpace();
  }

  function bm25Score(c: Chunk, q: string[]) {
    const N = chunks.length;
    let s = 0;
    for (const t of q) {
      const f = c.terms.filter((x) => x === t).length;
      if (!f) continue;
      const n = bm25.df.get(t) ?? 0;
      const idfv = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      s += idfv * ((f * 2.2) / (f + 1.2 * (1 - 0.75 + (0.75 * c.terms.length) / bm25.avg)));
    }
    return s;
  }
  async function query() {
    if (!chunks.length) await ingest();
    for (let i = 4; i < stages.length; i++) { stages[i].status = 'idle'; stages[i].ms = undefined; }
    const q = qInput.value.trim() || 'zero false positives on one GPU';
    const qt = tokenize(q);
    await run(4, () => { qvec = hashVec(qt, 256, idf); return `query: "${q}"\nterms: [${qt.join(', ')}]`; });
    await run(5, () => {
      const dense = chunks.map((c) => ({ c, s: cosine(qvec!, c.vec!) })).sort((a, b) => b.s - a.s);
      const sparse = chunks.map((c) => ({ c, s: bm25Score(c, qt) })).sort((a, b) => b.s - a.s);
      const rank = new Map<number, number>();
      dense.forEach((d, i) => rank.set(d.c.id, (rank.get(d.c.id) ?? 0) + 1 / (60 + i)));
      sparse.forEach((d, i) => rank.set(d.c.id, (rank.get(d.c.id) ?? 0) + 1 / (60 + i)));
      hits = [...rank].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, rrf]) => {
        const c = chunks[id];
        return { c, dense: dense.find((d) => d.c.id === id)!.s, sparse: sparse.find((d) => d.c.id === id)!.s, rrf, rerank: 0 };
      });
      return `dense top-1 cos=${fmt(dense[0].s, 3)} · BM25 top-1=${fmt(sparse[0].s, 2)}\nfused with reciprocal-rank fusion (k=60) → ${hits.length} candidates`;
    });
    await run(6, () => {
      const qs = new Set(qt);
      hits.forEach((h) => { const cov = [...qs].filter((t) => h.c.terms.includes(t)).length / (qs.size || 1); h.rerank = 0.6 * cov + 0.4 * Math.max(0, h.dense); });
      hits.sort((a, b) => b.rerank - a.rerank);
      hits = hits.slice(0, 4);
      return `re-scored by query-term coverage + cosine → kept top ${hits.length}\n` + hits.map((h, i) => `${i + 1}. ${h.c.title} (${fmt(h.rerank, 3)})`).join('\n');
    });
    await run(7, () => `System: Answer only from the context below and cite the project.\n\n${hits.map((h, i) => `[${i + 1}] ${h.c.title}: ${h.c.text}`).join('\n')}\n\nUser: ${q}`);
    stages[8].status = 'skipped';
    stages[8].out = 'No model is connected on this static site. In production this prompt goes to a served LLM (e.g. vLLM), streamed back, and checked by guardrails.';
    bus.emit({ source: 'RAG', name: 'LLM', status: 'info', detail: 'not connected on a static site' });
    selected = 7;
    drawGraph();
    drawResults(q);
    drawSpace();
  }
  function drawResults(q: string) {
    results.replaceChildren();
    hits.forEach((h, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="mono idx">${i + 1}</span><span class="rt"><strong>${h.c.title}</strong><span class="muted">${h.c.text.slice(0, 180)}…</span><span class="label">cos ${fmt(h.dense, 3)} · bm25 ${fmt(h.sparse, 2)} · rrf ${fmt(h.rrf, 4)} · rerank ${fmt(h.rerank, 3)} · L2 ${fmt(euclid(qvec!, h.c.vec!), 3)}</span></span>`;
      results.appendChild(li);
    });
    results.setAttribute('aria-label', `Top results for “${q}”`);
  }
  function drawSpace() {
    const c = colors();
    space.replaceChildren();
    if (!chunks.length) return;
    const vs = chunks.map((ch) => ch.vec!);
    const { project } = pca2(vs);
    const pts = vs.map(project);
    const qp = qvec ? project(qvec) : null;
    const all = qp ? [...pts, qp] : pts;
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const S = (p: [number, number]) => [20 + ((p[0] - x0) / (x1 - x0 || 1)) * 460, 20 + ((p[1] - y0) / (y1 - y0 || 1)) * 260];
    const hitIds = new Set(hits.map((h) => h.c.id));
    if (qp) hits.forEach((h) => { const [a, b] = S(qp), [x, y] = S(pts[h.c.id]); svg('line', { x1: a, y1: b, x2: x, y2: y, stroke: c.accent, 'stroke-opacity': 0.6 }, space); });
    pts.forEach((p, i) => { const [x, y] = S(p); const t = svg('circle', { cx: x, cy: y, r: hitIds.has(i) ? 5 : 3, fill: hitIds.has(i) ? c.accent : c.text3, 'fill-opacity': hitIds.has(i) ? 1 : 0.55 }, space); const ti = svg('title', {}, t); ti.textContent = chunks[i].title; });
    if (qp) { const [x, y] = S(qp); svg('rect', { x: x - 6, y: y - 6, width: 12, height: 12, fill: c.text, transform: `rotate(45 ${x} ${y})` }, space); const t = svg('text', { x: x + 10, y: y + 4, 'font-size': 11, fill: c.text }, space); t.textContent = 'query'; }
  }
  graph.addEventListener('click', (e) => { const g = (e.target as Element).closest('.rag-node') as SVGElement | null; if (g) { selected = +g.dataset.i!; drawGraph(); } });
  graph.addEventListener('keydown', (e) => { const g = (e.target as Element).closest('.rag-node') as SVGElement | null; if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selected = +g.dataset.i!; drawGraph(); } });
  root.querySelector('[data-rag="ingest"]')!.addEventListener('click', () => void ingest());
  root.querySelector('[data-rag="query"]')!.addEventListener('click', () => void query());
  qInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void query(); } });
  onTheme(() => { drawGraph(); drawSpace(); });
  drawGraph();
  new IntersectionObserver((es, io) => es.forEach((x) => { if (x.isIntersecting) { io.disconnect(); void query(); } }), { threshold: 0.25 }).observe(root);
  const questions = ['flood simulation in minutes on GPUs', 'LLM regression tests in GitLab CI', 'agentic memory for the driver', 'root cause of surgical device failures', 'zero false positives on one GPU'];
  let qi = 0;
  autoplay(root, 9000, async () => { qInput.value = questions[qi++ % questions.length]; await query(); });
}
