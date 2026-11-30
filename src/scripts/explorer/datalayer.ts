// Data layer lab: the case studies loaded into five small in-browser stores
// (a semantic cache, a SQL table, a vector index, a BM25 keyword index and a
// graph) and queried for real: cache lookup, SQL filter, keyword / vector /
// hybrid retrieval fused with Reciprocal Rank Fusion, graph traversal, then a
// cache write. Packets move along the edges each step actually travels.
import { tokenize, hashVec, cosine, svg, colors, onTheme, fmt, bus, autoplay, packet, sleep } from './util';

type Doc = { id: string; title: string; text: string; category?: string; status?: string };
type GNode = { id: string; label: string; type: string };
type GLink = { source: string; target: string };
type Hit = { chunk: number; score: number };

const NODES: Record<string, { x: number; y: number; name: string; tech: string }> = {
  app: { x: 70, y: 165, name: 'Agent / app', tech: 'sends a query' },
  router: { x: 225, y: 165, name: 'Query router', tech: 'plans the lookups' },
  cache: { x: 410, y: 50, name: 'Semantic cache', tech: 'like Redis' },
  sql: { x: 410, y: 165, name: 'SQL table', tech: 'like PostgreSQL' },
  vector: { x: 600, y: 105, name: 'Vector index', tech: 'like Qdrant' },
  keyword: { x: 600, y: 225, name: 'Keyword index', tech: 'BM25, like OpenSearch' },
  fusion: { x: 770, y: 165, name: 'Fusion', tech: 'Reciprocal Rank Fusion' },
  graph: { x: 770, y: 290, name: 'Graph', tech: 'like Neo4j' },
  results: { x: 925, y: 165, name: 'Results', tech: 'back to the agent' },
};
const EDGES: [string, string][] = [
  ['app', 'router'], ['router', 'cache'], ['router', 'sql'], ['sql', 'vector'], ['sql', 'keyword'], ['vector', 'fusion'], ['keyword', 'fusion'],
  ['fusion', 'results'], ['fusion', 'graph'], ['graph', 'results'], ['cache', 'results'],
];
function edgePath(a: string, b: string) {
  const A = NODES[a], B = NODES[b];
  if (a === 'cache' && b === 'results') return `M${A.x + 70} ${A.y} C ${A.x + 320} ${A.y - 10}, ${B.x} ${A.y - 10}, ${B.x} ${B.y - 25}`;
  if (a === 'fusion' && b === 'graph') return `M${A.x} ${A.y + 25} L ${B.x} ${B.y - 25}`;
  if (a === 'graph' && b === 'results') return `M${A.x + 70} ${A.y} C ${B.x} ${A.y}, ${B.x} ${A.y}, ${B.x} ${B.y + 25}`;
  const mx = (A.x + B.x) / 2;
  return `M${A.x + 70} ${A.y} C ${mx} ${A.y}, ${mx} ${B.y}, ${B.x - 70} ${B.y}`;
}

export function initDataLayer(root: HTMLElement, docs: Doc[], graph: { nodes: GNode[]; links: GLink[] }) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const archSvg = $('svg.dl-arch') as SVGSVGElement;
  const qIn = $('input.dl-q') as HTMLInputElement;
  const modeSel = $('select.dl-mode') as HTMLSelectElement;
  const catSel = $('select.dl-cat') as HTMLSelectElement;
  const statusSel = $('select.dl-status') as HTMLSelectElement;
  const hopSel = $('select.dl-hops') as HTMLSelectElement;
  const cacheBox = $('input.dl-cache') as HTMLInputElement;
  const outs: Record<string, HTMLElement> = { sql: $('.dl-sql'), kw: $('.dl-kw'), vec: $('.dl-vec'), fused: $('.dl-fused'), graph: $('.dl-graph'), cache: $('.dl-cachelog') };
  const modelEl = $('.dl-model') as HTMLElement;

  // ---------- ingest: build every store from the case studies (timed) ----------
  const t0 = performance.now();
  const projects = docs.map((d) => ({ id: d.id, title: d.title, category: d.category ?? '', status: d.status ?? '' }));
  const chunks: { pid: string; text: string; terms: string[] }[] = [];
  for (const d of docs) {
    const sents = d.text.split(/(?<=[.!?])\s+/).filter((s) => s.length > 20);
    for (let i = 0; i < sents.length; i += 2) { const text = sents.slice(i, i + 2).join(' '); chunks.push({ pid: d.id, text, terms: tokenize(text) }); }
  }
  const df = new Map<string, number>();
  chunks.forEach((c) => new Set(c.terms).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
  const N = chunks.length;
  const idf = new Map([...df].map(([t, n]) => [t, Math.log(1 + (N - n + 0.5) / (n + 0.5))]));
  const vecs = chunks.map((c) => hashVec(c.terms, 256, idf));
  const postings = new Map<string, [number, number][]>();
  chunks.forEach((c, i) => {
    const tf = new Map<string, number>();
    c.terms.forEach((t) => tf.set(t, (tf.get(t) ?? 0) + 1));
    tf.forEach((n, t) => (postings.get(t) ?? postings.set(t, []).get(t)!).push([i, n]));
  });
  const avgdl = chunks.reduce((s, c) => s + c.terms.length, 0) / Math.max(1, N);
  const adj = new Map<string, string[]>();
  const push = (a: string, b: string) => (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
  const lid = (x: unknown) => (typeof x === 'string' ? x : (x as { id: string }).id); // d3-force may have swapped ids for objects
  graph.links.forEach((l) => { const a = lid(l.source), b = lid(l.target); push(a, b); push(b, a); });
  const label = new Map(graph.nodes.map((n) => [n.id, n.label]));
  const ingestMs = performance.now() - t0;
  const postingCount = [...postings.values()].reduce((s, p) => s + p.length, 0);
  bus.emit({ source: 'Data layer', name: 'ingest: 5 stores built', status: 'done', ms: ingestMs, detail: `${N} chunks · ${postings.size} terms` });

  [...new Set(projects.map((p) => p.category).filter(Boolean))].sort().forEach((c) => catSel.add(new Option(c, c)));
  [...new Set(projects.map((p) => p.status).filter(Boolean))].sort().forEach((s) => statusSel.add(new Option(s, s)));

  modelEl.innerHTML = `<p class="label">What got built when this page loaded (${fmt(ingestMs, 1)} ms)</p>
    <ul class="dl-er">
      <li><strong>projects</strong><span class="mono">${projects.length} rows</span><span class="muted">id · title · category · status</span></li>
      <li><strong>chunks</strong><span class="mono">${N} rows</span><span class="muted">id · project_id → projects.id · text</span></li>
      <li><strong>vectors</strong><span class="mono">${N} × 256</span><span class="muted">one per chunk, hashed TF-IDF</span></li>
      <li><strong>postings</strong><span class="mono">${postingCount.toLocaleString()}</span><span class="muted">${postings.size.toLocaleString()} terms → chunk ids</span></li>
      <li><strong>graph</strong><span class="mono">${graph.nodes.length} nodes · ${graph.links.length} edges</span><span class="muted">projects ↔ databases, tools, models, stack</span></li>
    </ul>`;

  // ---------- architecture drawing ----------
  const paths = new Map<string, SVGPathElement>();
  const stat = new Map<string, SVGTextElement>();
  const boxes = new Map<string, SVGRectElement>();
  const state = new Map<string, ['idle' | 'on' | 'done' | 'skip', string]>();
  let fx: SVGGElement;
  function drawArch() {
    const c = colors();
    archSvg.replaceChildren();
    const base = svg('g', {}, archSvg);
    EDGES.forEach(([a, b]) => paths.set(`${a}>${b}`, svg('path', { d: edgePath(a, b), fill: 'none', stroke: c.strong, 'stroke-width': 1.4, 'stroke-dasharray': a === 'cache' ? '5 5' : 'none' }, base)));
    Object.entries(NODES).forEach(([id, n]) => {
      const g = svg('g', {}, base);
      boxes.set(id, svg('rect', { x: n.x - 70, y: n.y - 25, width: 140, height: 50, rx: 8, fill: c.surface, stroke: c.strong }, g));
      const t = svg('text', { x: n.x, y: n.y - 7, 'text-anchor': 'middle', 'font-size': 12.5, fill: c.text, 'font-weight': 500 }, g);
      t.textContent = n.name;
      const s = svg('text', { x: n.x, y: n.y + 7, 'text-anchor': 'middle', 'font-size': 10, fill: c.text3 }, g);
      s.textContent = n.tech;
      stat.set(id, svg('text', { x: n.x, y: n.y + 19, 'text-anchor': 'middle', 'font-size': 10, fill: c.accent, 'font-family': 'var(--font-mono)' }, g));
    });
    fx = svg('g', {}, archSvg);
    state.forEach(([s, t], id) => setNode(id, s, t));
  }
  function setNode(id: string, s: 'idle' | 'on' | 'done' | 'skip', text = '') {
    const c = colors();
    state.set(id, [s, text]);
    const r = boxes.get(id)!;
    r.setAttribute('stroke', s === 'on' ? c.accent : s === 'done' ? c.ok : c.strong);
    r.setAttribute('stroke-width', s === 'on' ? '2' : '1');
    r.setAttribute('fill', s === 'on' ? c.accentSub : c.surface);
    r.setAttribute('opacity', s === 'skip' ? '0.45' : '1');
    stat.get(id)!.textContent = text;
  }
  const move = (a: string, b: string, reverse = false) => packet(fx, paths.get(`${a}>${b}`)!, colors().accent, 380, reverse);

  // ---------- the stores ----------
  const cache: { key: string; q: string; v: Float32Array; result: string[] }[] = [];
  let hits = 0, misses = 0;
  function bm25(q: string[], allowed: Set<string>) {
    const k1 = 1.2, b = 0.75;
    const score = new Map<number, number>();
    for (const t of new Set(q)) for (const [ci, tf] of postings.get(t) ?? []) {
      if (!allowed.has(chunks[ci].pid)) continue;
      const dl = chunks[ci].terms.length;
      score.set(ci, (score.get(ci) ?? 0) + (idf.get(t) ?? 0) * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * dl) / avgdl))));
    }
    return [...score].map(([chunk, s]) => ({ chunk, score: s })).sort((x, y) => y.score - x.score).slice(0, 8);
  }
  const vsearch = (qv: Float32Array, allowed: Set<string>) => vecs.map((v, chunk) => ({ chunk, score: cosine(v, qv) })).filter((h) => allowed.has(chunks[h.chunk].pid) && h.score > 0).sort((x, y) => y.score - x.score).slice(0, 8);
  function rrf(lists: Hit[][], k = 60) {
    const s = new Map<number, number>();
    lists.forEach((l) => l.forEach((h, rank) => s.set(h.chunk, (s.get(h.chunk) ?? 0) + 1 / (k + rank + 1))));
    return [...s].map(([chunk, score]) => ({ chunk, score })).sort((x, y) => y.score - x.score).slice(0, 8);
  }
  const title = (pid: string) => projects.find((p) => p.id === pid)?.title ?? pid;
  const perProject = (hs: Hit[]) => hs.filter((h, i) => hs.findIndex((x) => chunks[x.chunk].pid === chunks[h.chunk].pid) === i);
  const listHits = (hs: Hit[], d = 3) => (hs.length ? `<ol>${perProject(hs).slice(0, 4).map((h) => `<li><span>${title(chunks[h.chunk].pid)}</span><span class="mono">${h.score.toFixed(d)}</span></li>`).join('')}</ol>` : '<p class="muted">No matches.</p>');
  const time = <T>(fn: () => T): [T, number] => { const s = performance.now(); const r = fn(); return [r, performance.now() - s]; };

  let runId = 0;
  async function query() {
    const id = ++runId;
    const alive = () => id === runId;
    const q = qIn.value.trim();
    if (!q) return;
    Object.keys(NODES).forEach((n) => setNode(n, 'idle'));
    Object.values(outs).forEach((o) => (o.innerHTML = ''));
    const T0 = performance.now();
    bus.emit({ source: 'Data layer', name: `query: ${q.slice(0, 40)}`, status: 'start' });
    setNode('app', 'on');
    await move('app', 'router'); if (!alive()) return;
    setNode('app', 'done'); setNode('router', 'on', modeSel.value);
    const terms = tokenize(q);
    const qv = hashVec(terms, 256, idf);
    const key = `${modeSel.value}|${catSel.value}|${statusSel.value}|${hopSel.value}`;

    // 1. semantic cache
    if (cacheBox.checked) {
      await move('router', 'cache'); if (!alive()) return;
      const [hit, ms] = time(() => cache.filter((e) => e.key === key).map((e) => ({ e, s: cosine(e.v, qv) })).sort((a, b) => b.s - a.s)[0]);
      if (hit && hit.s >= 0.95) {
        hits++;
        setNode('cache', 'on', `HIT · ${fmt(ms, 2)} ms`);
        outs.cache.innerHTML = `<p><strong class="ok">Cache hit.</strong> This query is ${hit.s.toFixed(3)} similar to “${hit.e.q}”, so none of the stores are touched.</p><p class="muted mono" data-dl-rate>hits ${hits} · misses ${misses} · hit rate ${((hits / (hits + misses)) * 100).toFixed(0)}%</p>`;
        bus.emit({ source: 'Data layer', name: 'cache HIT', status: 'done', ms });
        await move('cache', 'results'); if (!alive()) return;
        setNode('cache', 'done', 'HIT'); setNode('results', 'done', `${hit.e.result.length} projects`);
        outs.fused.innerHTML = `<ol>${hit.e.result.map((r) => `<li><span>${r}</span><span class="mono">cached</span></li>`).join('')}</ol>`;
        ['sql', 'vector', 'keyword', 'fusion', 'graph'].forEach((n) => setNode(n, 'skip'));
        setNode('router', 'done');
        bus.emit({ source: 'Data layer', name: 'answered from cache', status: 'done', ms: performance.now() - T0 });
        return;
      }
      misses++;
      setNode('cache', 'done', `MISS · ${fmt(ms, 2)} ms`);
      outs.cache.innerHTML = `<p><strong>Cache miss.</strong> ${hit ? `The closest cached query with the same filters was ${hit.s.toFixed(3)} similar; it needs 0.95.` : 'Nothing with these filters is cached yet.'}</p><p class="muted mono" data-dl-rate>hits ${hits} · misses ${misses}</p>`;
      bus.emit({ source: 'Data layer', name: 'cache MISS', status: 'info', ms });
      await move('router', 'cache', true); if (!alive()) return;
    } else setNode('cache', 'skip', 'off');

    // 2. SQL metadata filter
    await move('router', 'sql'); if (!alive()) return;
    const where = [catSel.value && `category = '${catSel.value}'`, statusSel.value && `status = '${statusSel.value}'`].filter(Boolean);
    const sqlText = `SELECT id, title FROM projects${where.length ? `\nWHERE ${where.join('\n  AND ')}` : ''};`;
    const [rows, sqlMs] = time(() => projects.filter((p) => (!catSel.value || p.category === catSel.value) && (!statusSel.value || p.status === statusSel.value)));
    setNode('sql', 'done', `${rows.length} rows · ${fmt(sqlMs, 2)} ms`);
    outs.sql.innerHTML = `<pre class="mono">${sqlText}</pre><p class="muted">${rows.length} of ${projects.length} projects pass${rows.length ? `: ${rows.slice(0, 4).map((r) => r.title).join(', ')}${rows.length > 4 ? ' …' : ''}` : '.'}</p>`;
    bus.emit({ source: 'Data layer', name: 'SQL filter', status: 'done', ms: sqlMs, detail: sqlText.replace(/\n\s*/g, ' ') });
    const allowed = new Set(rows.map((r) => r.id));

    // 3. keyword and vector retrieval, in parallel
    const useK = modeSel.value !== 'vector', useV = modeSel.value !== 'keyword';
    setNode('vector', useV ? 'on' : 'skip'); setNode('keyword', useK ? 'on' : 'skip');
    await Promise.all([useV ? move('sql', 'vector') : null, useK ? move('sql', 'keyword') : null]); if (!alive()) return;
    const [kw, kwMs] = useK ? time(() => bm25(terms, allowed)) : [[] as Hit[], 0];
    const [vh, vMs] = useV ? time(() => vsearch(qv, allowed)) : [[] as Hit[], 0];
    if (useK) { setNode('keyword', 'done', `${kw.length} hits · ${fmt(kwMs, 2)} ms`); outs.kw.innerHTML = listHits(kw, 2); bus.emit({ source: 'Data layer', name: 'BM25 keyword search', status: 'done', ms: kwMs }); }
    if (useV) { setNode('vector', 'done', `${vh.length} hits · ${fmt(vMs, 2)} ms`); outs.vec.innerHTML = listHits(vh, 3); bus.emit({ source: 'Data layer', name: 'vector search', status: 'done', ms: vMs }); }
    await Promise.all([useV ? move('vector', 'fusion') : null, useK ? move('keyword', 'fusion') : null]); if (!alive()) return;

    // 4. fusion
    setNode('fusion', 'on');
    const [fused, fMs] = time(() => (useK && useV ? rrf([kw, vh]) : useK ? kw : vh));
    const byProject: string[] = [];
    fused.forEach((h) => { const p = chunks[h.chunk].pid; if (!byProject.includes(p)) byProject.push(p); });
    setNode('fusion', 'done', `${byProject.length} projects · ${fmt(fMs, 2)} ms`);
    outs.fused.innerHTML = (useK && useV ? '<p class="muted">score = Σ 1 / (60 + rank), summed over both lists</p>' : `<p class="muted">${useK ? 'Keyword' : 'Vector'} ranking on its own</p>`) + listHits(fused, 4);
    bus.emit({ source: 'Data layer', name: useK && useV ? 'RRF fusion' : 'ranking', status: 'done', ms: fMs });

    // 5. graph traversal
    const hops = Number(hopSel.value);
    let final = byProject.slice(0, 3).map(title);
    if (hops > 0 && byProject.length) {
      await move('fusion', 'graph'); if (!alive()) return;
      setNode('graph', 'on');
      const [res, gMs] = time(() => {
        const start = `p:${byProject[0]}`;
        const ents = (adj.get(start) ?? []).filter((n) => !n.startsWith('a:'));
        const reach = new Map<string, string[]>();
        if (hops > 1) ents.forEach((e) => (adj.get(e) ?? []).filter((n) => n.startsWith('p:') && n !== start).forEach((p) => (reach.get(p) ?? reach.set(p, []).get(p)!).push(e)));
        return { start, ents, reach: [...reach].sort((a, b) => b[1].length - a[1].length).slice(0, 4) };
      });
      setNode('graph', 'done', `${res.ents.length} entities · ${fmt(gMs, 2)} ms`);
      const lab = (n: string) => label.get(n) ?? n;
      outs.graph.innerHTML = `<p class="muted">From ${lab(res.start)}: ${res.ents.length} linked entities${hops > 1 ? `, then ${res.reach.length} other projects that share them` : ''}.</p>`
        + (hops > 1
          ? `<ol>${res.reach.map(([p, via]) => `<li><span>${lab(res.start)} → ${via.slice(0, 2).map(lab).join(', ')} → <strong>${lab(p)}</strong></span><span class="mono">${via.length} shared</span></li>`).join('')}</ol>`
          : `<p class="dl-chips">${res.ents.slice(0, 10).map((e) => `<span class="chip">${lab(e)}</span>`).join('')}</p>`);
      bus.emit({ source: 'Data layer', name: `graph traversal · ${hops} hop${hops > 1 ? 's' : ''}`, status: 'done', ms: gMs });
      if (hops > 1) final = [...final, ...res.reach.slice(0, 2).map(([p]) => lab(p))];
      await move('graph', 'results'); if (!alive()) return;
    } else {
      setNode('graph', 'skip', 'off');
      await move('fusion', 'results'); if (!alive()) return;
    }
    setNode('results', 'done', `${final.length} projects`);
    setNode('router', 'done');

    // 6. write back to the cache
    if (cacheBox.checked) {
      await move('cache', 'results', true); if (!alive()) return;
      cache.push({ key, q, v: qv, result: final });
      if (cache.length > 20) cache.shift();
      setNode('cache', 'done', `stored · ${cache.length} key${cache.length > 1 ? 's' : ''}`);
    }
    bus.emit({ source: 'Data layer', name: 'query done', status: 'done', ms: performance.now() - T0, detail: final.join(', ') });
  }

  root.querySelector('[data-dl="run"]')!.addEventListener('click', () => void query());
  root.querySelector('[data-dl="clear"]')!.addEventListener('click', () => { cache.length = 0; hits = 0; misses = 0; outs.cache.innerHTML = '<p class="muted">Cache cleared.</p>'; setNode('cache', 'idle'); });
  qIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void query(); } });
  onTheme(drawArch);
  drawArch();
  void sleep(0).then(query);
  const qs = ['graph database for attack paths', 'zero false positives on one GPU', 'graph database for attack paths', 'root cause from device logs', 'memory for agents in the car'];
  let k = 0;
  autoplay(root, 7000, async () => { qIn.value = qs[k % qs.length]; hopSel.value = String(k % 3); k++; await query(); });
}
