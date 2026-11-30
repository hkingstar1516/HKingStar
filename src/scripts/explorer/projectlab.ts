// "Run it" inside a case study: a question travels through stand-ins for the
// data stores this project actually uses (taken from its design), searching
// only this project's own text. Each store does its real job in the browser:
// cache lookup, SQL filter, BM25, vector search, graph walk, event log,
// time-series point, object write. Stores that a query wouldn't touch stay
// visible but idle. The MCP panel next to it talks to project-scoped tools.
import { tokenize, hashVec, cosine, svg, colors, onTheme, fmt, autoplay, packet } from './util';
import { initMCP, type ProjectBoot } from './mcp';

type Store = { name: string; tech: string; kind: string; note: string };
type Cfg = ProjectBoot & { stores: Store[]; nodes: { id: string; label: string; type: string }[]; links: { source: string; target: string }[]; questions: string[] };
type Op = 'counter' | 'cache' | 'sql' | 'vector' | 'keyword' | 'graph' | 'log' | 'ts' | 'object' | 'idle';
const OP: Record<string, Op> = { 'Key-value': 'cache', Relational: 'sql', 'Vector DB': 'vector', 'Search engine': 'keyword', 'Graph DB': 'graph', 'Event stream': 'log', 'Time series': 'ts', 'Object store': 'object' };

export function initProjectLab(root: HTMLElement, cfg: Cfg) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const archSvg = $('svg.pl-arch') as SVGSVGElement;
  const qIn = $('input.pl-q') as HTMLInputElement;
  const secSel = $('select.pl-sec') as HTMLSelectElement;
  const opsEl = $('.pl-ops') as HTMLElement;
  const ansEl = $('.pl-ans') as HTMLElement;

  // ---------- this project's stores, plus a stand-in index if it has no search store ----------
  const stores = cfg.stores.map((s) => ({ ...s, op: (s.kind === 'Key-value' && /counter|rate/i.test(`${s.name} ${s.note}`) ? 'counter' : OP[s.kind] ?? 'idle') as Op }));
  const LIMIT = 10; // requests per 60 s, set for this demo
  let window: number[] = [];
  if (!stores.some((s) => s.op === 'vector' || s.op === 'keyword')) stores.push({ name: 'Search index', tech: 'in-browser stand-in', kind: 'Index', note: 'This design has no search store, so a plain index stands in', op: 'keyword' });
  const hasSql = stores.some((s) => s.op === 'sql');

  // ---------- ingest this project's text ----------
  const chunks = cfg.chunks.map((c) => ({ ...c, terms: tokenize(c.text) }));
  const df = new Map<string, number>();
  chunks.forEach((c) => new Set(c.terms).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
  const N = chunks.length;
  const idf = new Map([...df].map(([t, n]) => [t, Math.log(1 + (N - n + 0.5) / (n + 0.5))]));
  const vecs = chunks.map((c) => hashVec(c.terms, 256, idf));
  const avgdl = chunks.reduce((s, c) => s + c.terms.length, 0) / Math.max(1, N);
  [...new Set(chunks.map((c) => c.section))].forEach((s) => secSel.add(new Option(s, s)));
  const adj = new Map<string, string[]>();
  const push = (a: string, b: string) => (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
  cfg.links.forEach((l) => { push(l.source, l.target); push(l.target, l.source); });
  const lab = new Map(cfg.nodes.map((n) => [n.id, n]));
  const log: { offset: number; key: string; hits: number }[] = [];
  const ts: { t: number; ms: number }[] = [];
  const objects = new Map<string, number>();
  const cache: { key: string; q: string; v: Float32Array; ans: string }[] = [];

  // ---------- diagram: question → router → this project's stores → answer ----------
  const rowH = 58, top = 34;
  const H = Math.max(240, top + stores.length * rowH + 10);
  const pos = (i: number) => top + i * rowH + 22;
  const paths = new Map<string, SVGPathElement>();
  const boxes = new Map<string, SVGRectElement>();
  const stat = new Map<string, SVGTextElement>();
  const state = new Map<string, [string, string]>();
  let fx: SVGGElement;
  const fixed = { q: { x: 70, y: H / 2, name: 'Question', tech: 'from you' }, router: { x: 215, y: H / 2, name: 'Router', tech: 'plans the lookups' }, ans: { x: 760, y: H / 2, name: 'Answer', tech: 'back to the agent' } };
  function draw() {
    const c = colors();
    archSvg.setAttribute('viewBox', `0 0 840 ${H}`);
    archSvg.replaceChildren();
    const g0 = svg('g', {}, archSvg);
    const path = (key: string, d: string, dash = false) => paths.set(key, svg('path', { d, fill: 'none', stroke: c.strong, 'stroke-width': 1.3, 'stroke-dasharray': dash ? '4 4' : 'none' }, g0));
    path('q>router', `M${fixed.q.x + 58} ${fixed.q.y} L${fixed.router.x - 62} ${fixed.router.y}`);
    stores.forEach((s, i) => {
      const y = pos(i), x = 470;
      path(`router>${i}`, `M${fixed.router.x + 62} ${fixed.router.y} C 330 ${fixed.router.y}, 330 ${y}, ${x - 95} ${y}`, s.op === 'idle');
      path(`${i}>ans`, `M${x + 95} ${y} C 640 ${y}, 640 ${fixed.ans.y}, ${fixed.ans.x - 58} ${fixed.ans.y}`, s.op === 'idle');
    });
    const node = (key: string, x: number, y: number, w: number, name: string, tech: string) => {
      const g = svg('g', {}, g0);
      boxes.set(key, svg('rect', { x: x - w / 2, y: y - 22, width: w, height: 46, rx: 8, fill: c.surface, stroke: c.strong }, g));
      const t = svg('text', { x, y: y - 6, 'text-anchor': 'middle', 'font-size': 12, fill: c.text, 'font-weight': 500 }, g);
      t.textContent = name.length > 26 ? `${name.slice(0, 24)}…` : name;
      const tt = svg('text', { x, y: y + 7, 'text-anchor': 'middle', 'font-size': 9.5, fill: c.text3 }, g);
      tt.textContent = tech.length > 34 ? `${tech.slice(0, 32)}…` : tech;
      stat.set(key, svg('text', { x, y: y + 19, 'text-anchor': 'middle', 'font-size': 9.5, fill: c.accent, 'font-family': 'var(--font-mono)' }, g));
    };
    node('q', fixed.q.x, fixed.q.y, 116, fixed.q.name, fixed.q.tech);
    node('router', fixed.router.x, fixed.router.y, 124, fixed.router.name, fixed.router.tech);
    node('ans', fixed.ans.x, fixed.ans.y, 116, fixed.ans.name, fixed.ans.tech);
    stores.forEach((s, i) => node(String(i), 470, pos(i), 190, s.name, `${s.tech} · ${s.kind}`));
    fx = svg('g', {}, archSvg);
    state.forEach(([st, t], k) => set(k, st, t));
  }
  function set(key: string, st: string, text = '') {
    const c = colors();
    state.set(key, [st, text]);
    const r = boxes.get(key);
    if (!r) return;
    r.setAttribute('stroke', st === 'on' ? c.accent : st === 'done' ? c.ok : c.strong);
    r.setAttribute('stroke-width', st === 'on' ? '2' : '1');
    r.setAttribute('fill', st === 'on' ? c.accentSub : c.surface);
    r.setAttribute('opacity', st === 'skip' ? '0.45' : '1');
    stat.get(key)!.textContent = text;
  }
  const move = (k: string, reverse = false) => packet(fx, paths.get(k)!, colors().accent, 360, reverse);
  const idxOf = (op: Op) => stores.map((s, i) => (s.op === op ? i : -1)).filter((i) => i >= 0);
  const time = <T>(fn: () => T): [T, number] => { const t = performance.now(); const r = fn(); return [r, performance.now() - t]; };
  const snip = (t: string) => (t.length > 150 ? `${t.slice(0, 148)}…` : t);

  let runId = 0;
  async function run() {
    const id = ++runId;
    const alive = () => id === runId;
    const q = qIn.value.trim();
    if (!q) return;
    const T0 = performance.now();
    ['q', 'router', 'ans', ...stores.map((_, i) => String(i))].forEach((k) => set(k, 'idle'));
    stores.forEach((s, i) => { if (s.op === 'idle') set(String(i), 'skip', 'not on this path'); });
    const ops: string[] = [];
    const addOp = (title: string, body: string) => { ops.push(`<li><p class="pl-op-t">${title}</p>${body}</li>`); opsEl.innerHTML = ops.join(''); };
    opsEl.innerHTML = '';
    ansEl.innerHTML = '';
    set('q', 'on');
    await move('q>router'); if (!alive()) return;
    set('q', 'done'); set('router', 'on');
    const terms = tokenize(q);
    const qv = hashVec(terms, 256, idf);
    const key = secSel.value;

    // rate-limit counter at the edge: the request can stop here
    for (const i of idxOf('counter')) {
      await move(`router>${i}`); if (!alive()) return;
      const now = Date.now();
      window = window.filter((t) => now - t < 60_000);
      window.push(now);
      const n = window.length;
      if (n > LIMIT) {
        set(String(i), 'on', `${n}/${LIMIT} · blocked`);
        addOp(`${stores[i].name} (${stores[i].tech}): rate-limit counter`, `<p class="muted">INCR “you” → ${n} requests in the last 60 s, over the limit of ${LIMIT} set for this demo. The request stops here with HTTP 429, before any other store is touched.</p>`);
        set('ans', 'done', '429 · rate limited'); set('router', 'done');
        ansEl.innerHTML = '<p>Rate limited. Wait a few seconds and try again. This is the failure path: the counter refuses the request at the edge.</p>';
        stores.forEach((s, k) => { if (k !== i && s.op !== 'idle') set(String(k), 'skip', 'not reached'); });
        return;
      }
      set(String(i), 'done', `${n}/${LIMIT} in 60 s`);
      addOp(`${stores[i].name} (${stores[i].tech}): rate-limit counter`, `<p class="muted">INCR “you” → ${n} request${n > 1 ? 's' : ''} in the last 60 s (limit ${LIMIT}, set for this demo), so it goes through.</p>`);
      await move(`router>${i}`, true); if (!alive()) return;
    }
    // cache lookup
    for (const i of idxOf('cache')) {
      await move(`router>${i}`); if (!alive()) return;
      const [hit, ms] = time(() => cache.filter((e) => e.key === key).map((e) => ({ e, s: cosine(e.v, qv) })).sort((a, b) => b.s - a.s)[0]);
      if (hit && hit.s >= 0.95) {
        set(String(i), 'done', `HIT · ${fmt(ms, 2)} ms`);
        addOp(`${stores[i].name} (${stores[i].tech}): cache hit`, `<p class="muted">This is ${hit.s.toFixed(3)} similar to “${hit.e.q}”, so nothing else is queried.</p>`);
        await move(`${i}>ans`); if (!alive()) return;
        set('ans', 'done', 'from cache'); set('router', 'done');
        ansEl.innerHTML = hit.e.ans;
        stores.forEach((s, k) => { if (k !== i && s.op !== 'idle') set(String(k), 'skip', 'skipped'); });
        return;
      }
      set(String(i), 'done', `MISS · ${fmt(ms, 2)} ms`);
      addOp(`${stores[i].name} (${stores[i].tech}): cache miss`, `<p class="muted">${hit ? `The closest cached question was ${hit.s.toFixed(3)} similar; it needs 0.95.` : 'Nothing cached yet.'}</p>`);
      await move(`router>${i}`, true); if (!alive()) return;
    }
    // SQL filter (or the same filter inside the index when there is no relational store)
    let allowed = chunks.map((_, i) => i);
    if (key) allowed = allowed.filter((i) => chunks[i].section === key);
    for (const i of idxOf('sql')) {
      await move(`router>${i}`); if (!alive()) return;
      const sql = `SELECT id, text FROM chunks${key ? `\nWHERE section = '${key}'` : ''};`;
      set(String(i), 'done', `${allowed.length} rows`);
      addOp(`${stores[i].name} (${stores[i].tech}): filter`, `<pre class="mono">${sql}</pre><p class="muted">${allowed.length} of ${N} passages from this case study pass.</p>`);
      await move(`router>${i}`, true); if (!alive()) return;
    }
    if (!hasSql && key) addOp('Filter', `<p class="muted">There’s no relational store in this design, so the section filter (“${key}”) runs inside the search index.</p>`);
    // retrieval
    const vi = idxOf('vector'), ki = idxOf('keyword');
    await Promise.all([...vi, ...ki].map((i) => move(`router>${i}`))); if (!alive()) return;
    const [kw, kMs] = time(() => {
      const sc = new Map<number, number>();
      for (const t of new Set(terms)) for (const ci of allowed) {
        const tf = chunks[ci].terms.filter((x) => x === t).length;
        if (!tf) continue;
        const dl = chunks[ci].terms.length;
        sc.set(ci, (sc.get(ci) ?? 0) + (idf.get(t) ?? 0) * ((tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * dl) / avgdl))));
      }
      return [...sc].sort((a, b) => b[1] - a[1]).slice(0, 5);
    });
    const [vh, vMs] = time(() => allowed.map((ci) => [ci, cosine(vecs[ci], qv)] as [number, number]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, 5));
    ki.forEach((i) => { set(String(i), 'done', `${kw.length} hits · ${fmt(kMs, 2)} ms`); addOp(`${stores[i].name} (${stores[i].tech}): BM25 keyword search`, kw.length ? `<ol>${kw.slice(0, 3).map(([ci, s]) => `<li><span>[${chunks[ci].section}] ${snip(chunks[ci].text)}</span><span class="mono">${s.toFixed(2)}</span></li>`).join('')}</ol>` : '<p class="muted">No matching words.</p>'); });
    vi.forEach((i) => { set(String(i), 'done', `${vh.length} hits · ${fmt(vMs, 2)} ms`); addOp(`${stores[i].name} (${stores[i].tech}): vector search`, vh.length ? `<ol>${vh.slice(0, 3).map(([ci, s]) => `<li><span>[${chunks[ci].section}] ${snip(chunks[ci].text)}</span><span class="mono">${s.toFixed(3)}</span></li>`).join('')}</ol>` : '<p class="muted">Nothing close.</p>'); });
    // fuse both lists with Reciprocal Rank Fusion
    const fusedScore = new Map<number, number>();
    [kw, vh].forEach((l) => l.forEach(([ci], r) => fusedScore.set(ci, (fusedScore.get(ci) ?? 0) + 1 / (60 + r + 1))));
    const fused = [...fusedScore].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([ci]) => ci);
    // graph walk from entities named in the best passages or the question
    let related = '';
    for (const i of idxOf('graph')) {
      await move(`router>${i}`); if (!alive()) return;
      const [res, gMs] = time(() => {
        const text = `${q} ${fused.map((ci) => chunks[ci].text).join(' ')}`.toLowerCase();
        const ents = cfg.nodes.filter((n) => n.type !== 'project' && n.type !== 'agent' && n.label.length > 2 && text.includes(n.label.toLowerCase())).slice(0, 4);
        const via = ents.length ? ents : (adj.get(`p:${cfg.id}`) ?? []).map((x) => lab.get(x)).filter((n): n is NonNullable<typeof n> => !!n && n.type !== 'agent').slice(0, 3);
        const reach = via.map((e) => ({ e: e.label, ps: (adj.get(e.id) ?? []).filter((x) => x.startsWith('p:') && x !== `p:${cfg.id}`).map((x) => lab.get(x)?.label ?? x) }));
        return { reach, named: ents.length > 0 };
      });
      set(String(i), 'done', `${res.reach.length} entities · ${fmt(gMs, 2)} ms`);
      related = res.reach.filter((r) => r.ps.length).map((r) => `${r.e} → ${r.ps.slice(0, 3).join(', ')}`).join('; ');
      addOp(`${stores[i].name} (${stores[i].tech}): graph walk`, `<p class="muted">${res.named ? 'Started from the things named in the answer' : 'Started from this project’s own links'}:</p><ol>${res.reach.map((r) => `<li><span>${r.e} → ${r.ps.length ? r.ps.slice(0, 3).join(', ') : 'only this project'}</span><span class="mono">${r.ps.length} shared</span></li>`).join('')}</ol>`);
      await move(`router>${i}`, true); if (!alive()) return;
    }
    await Promise.all([...vi, ...ki].map((i) => move(`${i}>ans`))); if (!alive()) return;
    set('router', 'done');
    const ans = fused.length
      ? `<p class="label">Best passages from this case study</p><ol>${fused.map((ci) => `<li><span class="pl-sec">${chunks[ci].section}</span> ${chunks[ci].text}</li>`).join('')}</ol>${related ? `<p class="muted">Shared with other projects: ${related}</p>` : ''}`
      : '<p class="muted">Nothing in this case study matches that question. Try other words.</p>';
    ansEl.innerHTML = ans;
    set('ans', 'done', `${fused.length} passages`);
    // writes after the answer
    for (const i of idxOf('cache')) { await move(`router>${i}`); if (!alive()) return; cache.push({ key, q, v: qv, ans }); set(String(i), 'done', `stored · ${cache.length}`); }
    for (const i of idxOf('log')) {
      await move(`${i}>ans`, true); if (!alive()) return;
      log.push({ offset: log.length, key: q.slice(0, 24), hits: fused.length });
      set(String(i), 'done', `offset ${log.length - 1}`);
      addOp(`${stores[i].name} (${stores[i].tech}): event appended`, `<p class="mono pl-small">${log.slice(-3).map((e) => `offset ${e.offset} · “${e.key}” · ${e.hits} hits`).join('<br />')}</p>`);
    }
    for (const i of idxOf('ts')) {
      await move(`${i}>ans`, true); if (!alive()) return;
      ts.push({ t: Date.now(), ms: performance.now() - T0 });
      set(String(i), 'done', `${ts.length} points`);
      addOp(`${stores[i].name} (${stores[i].tech}): latency point written`, `<p class="mono pl-small">${ts.slice(-3).map((p) => `${new Date(p.t).toLocaleTimeString()} · ${fmt(p.ms, 0)} ms`).join('<br />')}</p>`);
    }
    for (const i of idxOf('object')) {
      await move(`${i}>ans`, true); if (!alive()) return;
      const body = JSON.stringify({ q, passages: fused.map((ci) => chunks[ci].text) });
      const k = `results/${String(objects.size + 1).padStart(4, '0')}.json`;
      objects.set(k, new Blob([body]).size);
      set(String(i), 'done', `${objects.size} objects`);
      addOp(`${stores[i].name} (${stores[i].tech}): result saved`, `<p class="mono pl-small">PUT ${k} · ${objects.get(k)} bytes</p>`);
    }
  }

  draw();
  onTheme(draw);
  root.querySelector('[data-pl="run"]')!.addEventListener('click', () => void run());
  qIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void run(); } });
  void run();
  let k = 1;
  autoplay(root.querySelector('.pl-data') as HTMLElement, 7000, async () => { qIn.value = cfg.questions[k++ % cfg.questions.length]; await run(); });

  // MCP session scoped to this project
  initMCP(root.querySelector('.pl-mcp') as HTMLElement, [], [], { nodes: [], links: [] }, { project: cfg, tasks: [`What databases does ${cfg.title} use?`, `What did ${cfg.title} achieve?`, `How does a request flow through ${cfg.title}?`, 'Which agents and tools does it have?'] });
}
