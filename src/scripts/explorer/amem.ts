// A-MEM, executed live in the browser, following the reference implementation
// (github.com/agiresearch/A-mem, agentic_memory/memory_system.py) call by call:
//   add_note → MemoryNote → (analyze_content) → process_memory →
//   find_related_memories → retriever.search (ChromaDB, k=5) → evolution
//   prompt → LLM JSON decision → strengthen / update_neighbor →
//   retriever.add_document → consolidate_memories every evo_threshold.
//   search_agentic → top-k + linked neighbours (is_neighbor).
// Real: note store, links, evolution bookkeeping, vector search, distances,
// and — when loaded — the same all-MiniLM-L6-v2 embedding model A-MEM uses.
// Stand-ins: the two LLM calls (analyze_content, evolution decision) use a
// deterministic policy that returns exactly the reference JSON schema.
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { bus, tokenize, hashVec, svg, colors, onTheme, fmt, reduceMotion, autoplay, loadMiniLM, type Extractor } from './util';

type Note = { id: string; content: string; keywords: string[]; links: string[]; retrieval_count: number; timestamp: string; last_accessed: string; context: string; evolution_history: unknown[]; category: string; tags: string[] };
type GNode = SimulationNodeDatum & { id: string };
type Call = { name: string; depth: number; kind?: 'llm' | 'db' | 'mem'; ms?: number; status: 'run' | 'done' | 'skip'; note?: string };

const EVOLUTION_PROMPT = `You are an AI memory evolution agent responsible for managing and evolving a knowledge base.
Analyze the the new memory note according to keywords and context, also with their several nearest neighbors memory.
Make decisions about its evolution.

The new memory context:
{context}
content: {content}
keywords: {keywords}

The nearest neighbors memories:
{nearest_neighbors_memories}

Based on this information, determine:
1. Should this memory be evolved? Consider its relationships with other memories.
2. What specific actions should be taken (strengthen, update_neighbor)?
   2.1 If choose to strengthen the connection, which memory should it be connected to? Can you give the updated tags of this memory?
   2.2 If choose to update_neighbor, you can update the context and tags of these memories based on the understanding of these memories. ...
The number of neighbors is {neighbor_number}.
Return your decision in JSON format ...`;

const TAG_LEXICON: [RegExp, string][] = [
  [/\b(cold|warm|hot|temperature|degrees?|heat|cool|comfort)/i, 'thermal-comfort'],
  [/\b(asthma|health|allerg|dust|pollen|air quality)/i, 'health-profile'],
  [/\b(rain|humid|fog|weather|sun|snow|wind)/i, 'weather'],
  [/\b(window|vent|blower|fan|airflow|recirculat)/i, 'actuators'],
  [/\b(prefer|always|whenever|usually|like)/i, 'preference'],
  [/\b(morning|evening|night|today|tonight|commute)/i, 'schedule'],
];
const stamp = () => { const d = new Date(); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}`; };
const uid = () => (crypto.randomUUID?.() ?? Math.random().toString(16).slice(2)).slice(0, 8);

export function initAMem(root: HTMLElement) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const traceEl = $('.am-trace') as HTMLOListElement;
  const graph = $('svg.am-graph') as SVGSVGElement;
  const insp = $('.am-insp') as HTMLElement;
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-am-tab]'));
  const inEl = $('input.am-in') as HTMLInputElement;
  const qEl = $('input.am-q') as HTMLInputElement;
  const thrEl = $('select.am-thr') as HTMLSelectElement;
  const embEl = $('select.am-emb') as HTMLSelectElement;
  const embStatus = $('.am-emb-status') as HTMLElement;

  const memories = new Map<string, Note>();
  const vectors = new Map<string, Float32Array>(); // the ChromaDB collection's embeddings
  let evo_cnt = 0;
  let consolidations = 0;
  let calls: Call[] = [];
  const view: Record<string, string> = { note: '', prompt: '', llm: '', chroma: '', collection: '', search: '' };
  let tab = 'note';
  let hi = { added: '', cand: new Set<string>(), linked: new Set<string>(), updated: new Set<string>(), found: new Set<string>(), neighbor: new Set<string>(), flash: false };
  // ---- embeddings: hashed (instant) or all-MiniLM-L6-v2 (real, in the browser) ----
  let mini: Extractor | null = null;
  let useMini = false;
  async function loadMini() {
    embStatus.textContent = 'Downloading all-MiniLM-L6-v2 (~23 MB, quantised) …';
    try {
      const t0 = performance.now();
      mini = await loadMiniLM();
      useMini = true;
      embStatus.textContent = `all-MiniLM-L6-v2 loaded in ${fmt((performance.now() - t0) / 1000, 1)} s · 384-dim, mean-pooled and normalised. This is the model A-MEM itself uses.`;
      bus.emit({ source: 'A-MEM', name: 'Embedding model loaded', status: 'done', ms: performance.now() - t0 });
      // re-embed the collection with the real model
      for (const [id, n] of memories) vectors.set(id, await embed(n.content));
      draw();
      return;
    } catch { /* fall back to hashed vectors */ }
    useMini = false;
    embEl.value = 'hash';
    embStatus.textContent = 'Couldn’t load the model in this browser, so it’s using hashed vectors.';
  }
  async function embed(text: string) {
    if (useMini && mini) { const out = await mini(text, { pooling: 'mean', normalize: true }); return new Float32Array(out.data); }
    // instant mode: stemmed terms + concept tokens (a labelled stand-in for semantic embeddings)
    const terms = tokenize(text).map((t) => t.replace(/(ing|ed|es|s)$/, ''));
    const concepts = TAG_LEXICON.filter(([re]) => re.test(text)).flatMap(([, t]) => [t, t, t]);
    return hashVec([...terms, ...concepts], 384);
  }
  // ChromaDB default space is L2: distance = ‖a − b‖² (for unit vectors = 2 − 2·cos)
  const l2 = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return s; };
  async function chromaQuery(text: string, k: number) {
    const q = await embed(text);
    const rows = [...vectors].map(([id, v]) => ({ id, d: l2(q, v) })).sort((a, b) => a.d - b.d).slice(0, k);
    return { ids: [rows.map((r) => r.id)], distances: [rows.map((r) => r.d)], metadatas: [rows.map((r) => serialise(memories.get(r.id)!))] };
  }
  const serialise = (n: Note) => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Array.isArray(v) || typeof v === 'object' ? JSON.stringify(v) : String(v)]));

  // ---- the two LLM calls: deterministic stand-ins with the reference JSON schemas ----
  const FILLER = new Set('turn keep right now too little high whenever please make get set want feel feeling am is it there then very bit has have had mild'.split(' '));
  function analyze_content(content: string) {
    const terms = tokenize(content).filter((t) => !FILLER.has(t));
    const df = new Map<string, number>();
    for (const n of memories.values()) new Set(tokenize(n.content)).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1));
    const score = [...new Set(terms)].map((t) => ({ t, s: terms.filter((x) => x === t).length * Math.log((memories.size + 2) / ((df.get(t) ?? 0) + 1)) })).sort((a, b) => b.s - a.s);
    const keywords = score.slice(0, 4).map((x) => x.t);
    const tags = TAG_LEXICON.filter(([re]) => re.test(content)).map(([, t]) => t);
    while (tags.length < 3) tags.push(['in-car-dialogue', 'driver', 'cabin'][tags.length] ?? 'general');
    return { keywords, context: `Driver statement about ${keywords.slice(0, 2).join(' and ') || 'the cabin'}, used to personalise cabin climate control.`, tags };
  }
  function evolution_decision(note: Note, neigh: { id: string; d: number }[]) {
    const sim = (d: number) => 1 - d / 2;
    const tau = useMini ? 0.42 : 0.3;
    const strong = neigh.filter((x) => sim(x.d) >= tau);
    const should_evolve = strong.length > 0;
    const actions = should_evolve ? ['strengthen', ...(strong.some((x) => sim(x.d) >= tau + 0.08) ? ['update_neighbor'] : [])] : [];
    const top = strong[0] ? memories.get(strong[0].id)! : null;
    return {
      should_evolve,
      actions,
      suggested_connections: strong.map((x) => x.id),
      tags_to_update: should_evolve ? [...new Set([...note.tags, ...(top ? top.tags.slice(0, 1) : [])])] : note.tags,
      new_context_neighborhood: neigh.map((x) => { const n = memories.get(x.id)!; return sim(x.d) >= tau + 0.08 ? `${n.context.replace(/ Related:.*$/, '')} Related: ${note.keywords.slice(0, 2).join(', ')}.` : n.context; }),
      new_tags_neighborhood: neigh.map((x) => { const n = memories.get(x.id)!; return sim(x.d) >= tau + 0.08 ? [...new Set([...n.tags, note.tags[0]])] : n.tags; }),
    };
  }

  // ---- execution trace ----
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, reduceMotion() ? 0 : ms));
  async function call<T>(name: string, depth: number, fn: () => T | Promise<T>, opt: { kind?: Call['kind']; note?: (r: T) => string; pause?: number } = {}): Promise<T> {
    const c: Call = { name, depth, kind: opt.kind, status: 'run' };
    calls.push(c);
    drawTrace();
    await sleep(opt.pause ?? 220);
    const t0 = performance.now();
    const r = await fn();
    c.ms = performance.now() - t0;
    c.status = 'done';
    c.note = opt.note?.(r);
    bus.emit({ source: 'A-MEM', name, status: 'done', ms: c.ms, detail: c.note });
    drawTrace();
    draw();
    return r;
  }
  function drawTrace() {
    traceEl.replaceChildren();
    for (const c of calls) {
      const li = document.createElement('li');
      li.className = `tc tc-${c.status}${c.kind ? ' tc-' + c.kind : ''}`;
      li.style.setProperty('--d', String(c.depth));
      li.innerHTML = `<span class="fn mono">${c.name}</span><span class="ms mono">${c.status === 'run' ? '…' : c.ms! < 0.1 ? '<0.1 ms' : fmt(c.ms!, 1) + ' ms'}</span>${c.kind === 'llm' ? '<span class="tag-llm">LLM · stand-in</span>' : c.kind === 'db' ? '<span class="tag-db">ChromaDB</span>' : ''}${c.note ? `<span class="nt">${c.note}</span>` : ''}`;
      traceEl.appendChild(li);
    }
    traceEl.scrollTop = traceEl.scrollHeight;
  }

  async function add_note(content: string) {
    calls = [];
    hi = { added: '', cand: new Set(), linked: new Set(), updated: new Set(), found: new Set(), neighbor: new Set(), flash: false };
    const meta = await call('analyze_content(content)', 1, () => analyze_content(content), { kind: 'llm', note: (m) => `keywords ${JSON.stringify(m.keywords)}` });
    const note = await call('MemoryNote(content, **kwargs)', 1, () => ({ id: uid(), content, keywords: meta.keywords, links: [] as string[], retrieval_count: 0, timestamp: stamp(), last_accessed: stamp(), context: meta.context, evolution_history: [], category: 'Uncategorized', tags: meta.tags }) as Note, { note: (n) => `id ${n.id} · tags ${JSON.stringify(n.tags)}` });
    view.note = JSON.stringify(note, null, 2);
    let evo = false;
    await call('process_memory(note)', 1, async () => {
      if (!memories.size) { view.prompt = '(No memories yet, so process_memory returns False without calling the LLM.)'; view.llm = ''; return false; }
      const res = await call('find_related_memories(note.content, k=5)', 2, () => chromaQuery(note.content, 5), { kind: 'db', note: (r) => `${r.ids[0].length} neighbours · L2 ${r.distances[0].map((d) => fmt(d, 3)).join(', ')}` });
      const neigh = res.ids[0].map((id, i) => ({ id, d: res.distances[0][i] }));
      hi.cand = new Set(neigh.map((x) => x.id));
      const neighbors_text = neigh.map((x, i) => { const m = memories.get(x.id)!; return `memory index:${i}\ttalk start time:${m.timestamp}\tmemory content: ${m.content}\tmemory context: ${m.context}\tmemory keywords: ${JSON.stringify(m.keywords)}\tmemory tags: ${JSON.stringify(m.tags)}`; }).join('\n');
      view.prompt = EVOLUTION_PROMPT.replace('{context}', note.context).replace('{content}', note.content).replace('{keywords}', JSON.stringify(note.keywords)).replace('{nearest_neighbors_memories}', neighbors_text).replace('{neighbor_number}', String(neigh.length));
      const dec = await call('llm.get_completion(evolution_prompt)', 2, () => evolution_decision(note, neigh), { kind: 'llm', pause: 420, note: (d) => `should_evolve ${d.should_evolve} · actions ${JSON.stringify(d.actions)}` });
      view.llm = JSON.stringify(dec, null, 2);
      if (!dec.should_evolve) return false;
      for (const action of dec.actions) {
        if (action === 'strengthen') await call('action: strengthen', 2, () => { note.links.push(...dec.suggested_connections); note.tags = dec.tags_to_update; dec.suggested_connections.forEach((id) => { hi.linked.add(id); }); return dec.suggested_connections.length; }, { kind: 'mem', note: (k) => `note.links += ${k} · note.tags = ${JSON.stringify(dec.tags_to_update)}` });
        if (action === 'update_neighbor') await call('action: update_neighbor', 2, () => { let k = 0; neigh.forEach((x, i) => { const m = memories.get(x.id)!; const changed = JSON.stringify(m.tags) !== JSON.stringify(dec.new_tags_neighborhood[i]) || m.context !== dec.new_context_neighborhood[i]; m.tags = dec.new_tags_neighborhood[i]; m.context = dec.new_context_neighborhood[i]; if (changed) { hi.updated.add(x.id); k++; } }); return k; }, { kind: 'mem', note: (k) => `${k} neighbour notes rewritten (tags / context)` });
      }
      return true;
    }, { note: (e) => `returns (${e ? 'True' : 'False'}, note)` }).then((e) => (evo = e));
    memories.set(note.id, note);
    hi.added = note.id;
    view.note = JSON.stringify(note, null, 2);
    await call('retriever.add_document(content, metadata, id)', 1, async () => { vectors.set(note.id, await embed(note.content)); const md = serialise(note); view.chroma = JSON.stringify({ ids: [note.id], documents: [note.content], metadatas: [md] }, null, 2); return md; }, { kind: 'db', note: () => `collection "memories" · ${vectors.size} documents · lists stored as JSON strings` });
    if (evo) {
      evo_cnt++;
      const thr = Number(thrEl.value);
      if (evo_cnt % thr === 0) await call(`consolidate_memories()  # evo_cnt ${evo_cnt} % ${thr} == 0`, 1, async () => { hi.flash = true; vectors.clear(); for (const [id, n] of memories) vectors.set(id, await embed(n.content)); consolidations++; return vectors.size; }, { kind: 'db', note: (k) => `rebuilt the ChromaDB collection from ${k} notes` });
    }
    drawCollection();
  }
  async function search_agentic(query: string, k = 5) {
    calls = [];
    hi = { added: '', cand: new Set(), linked: new Set(), updated: new Set(), found: new Set(), neighbor: new Set(), flash: false };
    const res = await call(`retriever.search("${query.slice(0, 32)}", k=${k})`, 1, () => chromaQuery(query, k), { kind: 'db', note: (r) => `${r.ids[0].length} hits` });
    const out = await call('search_agentic: add linked neighbours', 1, () => {
      const seen = new Set<string>();
      const mems: { id: string; content: string; tags: string[]; score?: number; is_neighbor: boolean }[] = [];
      res.ids[0].forEach((id, i) => { if (seen.has(id)) return; const m = memories.get(id)!; mems.push({ id, content: m.content, tags: m.tags, score: res.distances[0][i], is_neighbor: false }); seen.add(id); hi.found.add(id); });
      let nc = 0;
      for (const m of [...mems]) for (const l of memories.get(m.id)!.links) if (!seen.has(l) && nc < k && memories.has(l)) { const n = memories.get(l)!; mems.push({ id: l, content: n.content, tags: n.tags, is_neighbor: true }); seen.add(l); hi.neighbor.add(l); nc++; }
      return mems.slice(0, k);
    }, { kind: 'mem', note: (r) => `${r.filter((x) => !x.is_neighbor).length} direct + ${r.filter((x) => x.is_neighbor).length} via links → memories[:${k}]` });
    view.search = JSON.stringify(out, null, 2);
    tab = 'search';
    drawInspector();
  }

  // ---- graph ----
  const gnodes: GNode[] = [];
  const sim = forceSimulation<GNode>(gnodes).force('charge', forceManyBody().strength(-140)).force('center', forceCenter(260, 165)).force('x', forceX(260).strength(0.06)).force('y', forceY(165).strength(0.09)).force('collide', forceCollide(30)).force('link', forceLink<GNode, { source: string; target: string }>([]).id((d) => d.id).distance(80)).on('tick', () => { gnodes.forEach((g) => { g.x = Math.max(40, Math.min(480, g.x ?? 260)); g.y = Math.max(34, Math.min(300, g.y ?? 165)); }); draw(); });
  function syncGraph() {
    for (const id of memories.keys()) if (!gnodes.find((g) => g.id === id)) gnodes.push({ id, x: 260 + (Math.random() - 0.5) * 60, y: 170 + (Math.random() - 0.5) * 60 });
    const links: { source: string; target: string }[] = [];
    for (const n of memories.values()) for (const l of n.links) if (memories.has(l)) links.push({ source: n.id, target: l });
    sim.nodes(gnodes);
    (sim.force('link') as ReturnType<typeof forceLink>).links(links);
    sim.alpha(0.6).restart();
  }
  const tagHue = (t: string) => ['--viz-blue', '--viz-violet', '--viz-cyan', '--viz-amber', '--viz-green', '--accent'][Math.abs([...t].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7)) % 6];
  function draw() {
    if (gnodes.length !== memories.size) syncGraph();
    const c = colors();
    const cs = getComputedStyle(document.documentElement);
    graph.replaceChildren();
    const defs = svg('defs', {}, graph);
    const f = svg('filter', { id: 'am-glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    svg('feGaussianBlur', { stdDeviation: 4, result: 'b' }, f);
    const mg = svg('feMerge', {}, f); svg('feMergeNode', { in: 'b' }, mg); svg('feMergeNode', { in: 'SourceGraphic' }, mg);
    svg('rect', { width: 520, height: 340, fill: cs.getPropertyValue('--canvas').trim() }, graph);
    if (hi.flash) svg('rect', { width: 520, height: 340, fill: 'none', stroke: c.accent, 'stroke-width': 3, class: 'am-flash' }, graph);
    const pos = new Map(gnodes.map((g) => [g.id, g]));
    // candidate neighbours during find_related_memories
    if (hi.added || hi.cand.size) {
      const src = pos.get(hi.added) ?? null;
      for (const id of hi.cand) { const a = src, b = pos.get(id); if (a && b) svg('line', { x1: a.x!, y1: a.y!, x2: b.x!, y2: b.y!, stroke: c.text3, 'stroke-dasharray': '3 5', class: 'am-cand' }, graph); }
    }
    for (const n of memories.values()) for (const l of n.links) {
      const a = pos.get(n.id), b = pos.get(l); if (!a || !b) continue;
      const fresh = n.id === hi.added && hi.linked.has(l);
      svg('line', { x1: a.x!, y1: a.y!, x2: b.x!, y2: b.y!, stroke: fresh ? c.accent : c.strong, 'stroke-width': fresh ? 2.2 : 1.2, filter: fresh ? 'url(#am-glow)' : '' }, graph);
    }
    for (const n of memories.values()) {
      const p = pos.get(n.id); if (!p) continue;
      const hue = cs.getPropertyValue(tagHue(n.tags[0] ?? 'x')).trim();
      const state = n.id === hi.added ? 'added' : hi.updated.has(n.id) ? 'updated' : hi.found.has(n.id) ? 'found' : hi.neighbor.has(n.id) ? 'neighbor' : hi.cand.has(n.id) ? 'cand' : '';
      const g = svg('g', { transform: `translate(${p.x},${p.y})`, class: `am-node am-${state}` }, graph);
      if (state) svg('circle', { r: 20, fill: 'none', stroke: state === 'updated' ? c.ok : state === 'neighbor' ? cs.getPropertyValue('--viz-violet').trim() : c.accent, 'stroke-width': 2, filter: 'url(#am-glow)', class: 'am-ring' }, g);
      svg('circle', { r: 13, fill: c.surface, stroke: hue, 'stroke-width': 2 }, g);
      svg('circle', { r: 5, fill: hue }, g);
      const t = svg('text', { y: -22, 'text-anchor': 'middle', 'font-size': 10.5, fill: state ? c.text : c.text2 }, g); t.textContent = n.keywords.slice(0, 2).join(' · ');
      const ti = svg('title', {}, g); ti.textContent = `${n.id}: ${n.content}\ntags ${JSON.stringify(n.tags)}\nlinks ${n.links.length}`;
    }
    const leg = svg('text', { x: 10, y: 330, 'font-size': 9.5, 'font-family': 'var(--font-mono)', fill: c.text3 }, graph);
    leg.textContent = `${memories.size} notes · ${[...memories.values()].reduce((s, n) => s + n.links.length, 0)} links · evo_cnt ${evo_cnt} · consolidations ${consolidations} · ${useMini ? 'all-MiniLM-L6-v2' : 'hashed vectors'}`;
  }
  function drawCollection() {
    view.collection = [...memories.values()].map((n) => `${n.id}  links=${n.links.length}  tags=${JSON.stringify(n.tags)}\n          "${n.content}"`).join('\n');
    drawInspector();
  }
  function drawInspector() {
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.amTab === tab)));
    insp.textContent = view[tab] || '—';
  }
  tabs.forEach((b) => b.addEventListener('click', () => { tab = b.dataset.amTab!; drawInspector(); }));
  root.querySelector('[data-am="add"]')!.addEventListener('click', async () => { const v = inEl.value.trim(); if (!v) return; inEl.value = ''; tab = 'llm'; await addNote(v); drawInspector(); });
  inEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); root.querySelector<HTMLButtonElement>('[data-am="add"]')!.click(); } });
  root.querySelector('[data-am="search"]')!.addEventListener('click', () => void searchAgentic(qEl.value.trim() || 'driver feels cold'));
  qEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void searchAgentic(qEl.value.trim() || 'driver feels cold'); } });
  // One operation at a time: each add_note / search_agentic redraws the trace
  // from scratch, so a click during the automatic seeding must wait its turn
  // instead of having its trace wiped by the seed's own search.
  let chain: Promise<unknown> = Promise.resolve();
  const serial =
    <A extends unknown[], R>(fn: (...a: A) => Promise<R>) =>
    (...a: A): Promise<R> => {
      const p = chain.then(() => fn(...a));
      chain = p.catch(() => undefined);
      return p;
    };
  const addNote = serial(add_note);
  const searchAgentic = serial(search_agentic);

  embEl.addEventListener('change', () => { if (embEl.value === 'mini') void loadMini(); else { useMini = false; embStatus.textContent = 'Quick hashed vectors with a few concept words (384-dim). Pick all-MiniLM-L6-v2 for real meaning-based search.'; } });
  onTheme(draw);
  draw();
  const seed = [
    'I prefer the cabin at 22 degrees in the morning commute',
    'Driver has mild asthma, avoid dusty outside air and pollen',
    'I am feeling cold right now',
    'Whenever it rains keep the windows closed and recirculate air',
    'Humidity is high today and the windows fog up',
    'Turn the blower down, the fan noise is too loud at night',
  ];
  let seeded = false;
  // The whole seeding is one queued operation, so a click during it runs after it.
  const seedAll = serial(async () => { for (const s of seed) await add_note(s); await search_agentic('driver feels cold and it is raining'); seeded = true; });
  new IntersectionObserver((es, io) => es.forEach(async (x) => { if (!x.isIntersecting) return; io.disconnect(); await seedAll(); }), { threshold: 0.2 }).observe(root);
  const more = ['It is sunny and too warm, start the fan and open the window slightly', 'Pollen count is high this afternoon, keep air on recirculation', 'I like a cooler cabin on the evening drive home', 'The windscreen is fogging up again in the rain', 'Set the blower to low when the baby is sleeping'];
  const asks = ['what should happen when it rains', 'driver health and outside air', 'evening temperature preference'];
  let mi = 0;
  autoplay(root, 8000, async () => {
    if (!seeded) return;
    if (mi < more.length) { tab = 'llm'; await addNote(more[mi]); drawInspector(); }
    else await searchAgentic(asks[mi % asks.length]);
    mi++;
  });
}
