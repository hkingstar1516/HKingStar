// Agentic memory (A-MEM style), executed in the browser: each interaction is
// turned into a note, classified, stored, linked to related notes, and later
// retrieved (with one-hop graph traversal) into an agent's context; linked
// notes then evolve. Real operations on an in-memory store — educational,
// not the production A-MEM service.
import { bus, tokenize, hashVec, cosine, svg, colors, onTheme, fmt } from './util';

type Note = { id: number; text: string; kind: 'episodic' | 'semantic' | 'procedural'; tags: string[]; vec: Float32Array; links: Set<number>; hits: number; x: number; y: number };
const STAGES = ['Interaction', 'Extract', 'Classify', 'Store', 'Link', 'Retrieve', 'Inject', 'Update'];

export function initMemory(root: HTMLElement) {
  const list = root.querySelector('.mem-stages') as HTMLOListElement;
  const graph = root.querySelector('svg.mem-graph') as SVGSVGElement;
  const ctxEl = root.querySelector('.mem-ctx') as HTMLElement;
  const input = root.querySelector('input.mem-in') as HTMLInputElement;
  const q = root.querySelector('input.mem-q') as HTMLInputElement;
  const notes: Note[] = [];
  let lit = new Set<number>();
  let litEdges = new Set<string>();

  STAGES.forEach((s) => { const li = document.createElement('li'); li.innerHTML = `<span class="nm">${s}</span><span class="ms mono">—</span>`; list.appendChild(li); });
  const items = Array.from(list.children) as HTMLElement[];
  const reset = (from: number) => items.slice(from).forEach((li) => { li.className = ''; li.querySelector('.ms')!.textContent = '—'; });
  async function stage(i: number, fn: () => string) {
    const li = items[i];
    li.className = 'active';
    bus.emit({ source: 'Memory', name: STAGES[i], status: 'start' });
    await new Promise((r) => setTimeout(r, 180));
    const t0 = performance.now();
    const out = fn();
    const ms = performance.now() - t0;
    li.className = 'done';
    li.querySelector('.ms')!.textContent = `${ms < 0.1 ? '<0.1' : fmt(ms, 2)} ms · ${out}`;
    bus.emit({ source: 'Memory', name: STAGES[i], status: 'done', ms, detail: out });
    draw();
  }
  function classify(t: string): Note['kind'] {
    if (/\b(always|whenever|every time|prefer|usually|set|rule)\b/i.test(t)) return 'procedural';
    if (/\b(i'm|i am|feel|feeling|today|now|just|tonight|this morning)\b/i.test(t)) return 'episodic';
    return 'semantic';
  }
  function layout() {
    const n = notes.length;
    notes.forEach((nt, i) => { if (!nt.x) { const a = (i / Math.max(n, 6)) * Math.PI * 2; nt.x = 250 + Math.cos(a) * 150; nt.y = 150 + Math.sin(a) * 100; } });
    for (let it = 0; it < 80; it++) {
      for (const a of notes) for (const b of notes) {
        if (a === b) continue;
        const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 0.01, f = 4000 / d2;
        a.x += dx * f * 0.02; a.y += dy * f * 0.02;
        if (a.links.has(b.id)) { a.x -= dx * 0.01; a.y -= dy * 0.01; }
      }
      for (const a of notes) { a.x += (250 - a.x) * 0.004; a.y += (150 - a.y) * 0.004; a.x = Math.max(40, Math.min(460, a.x)); a.y = Math.max(30, Math.min(270, a.y)); }
    }
  }
  function draw() {
    const c = colors();
    graph.replaceChildren();
    const seen = new Set<string>();
    for (const a of notes) for (const b of a.links) {
      const k = [a.id, b].sort().join('-');
      if (seen.has(k)) continue;
      seen.add(k);
      const nb = notes[b];
      svg('line', { x1: a.x, y1: a.y, x2: nb.x, y2: nb.y, stroke: litEdges.has(k) ? c.accent : c.strong, 'stroke-width': litEdges.has(k) ? 1.8 : 1 }, graph);
    }
    const col = { episodic: c.accent, semantic: c.text2, procedural: c.ok };
    for (const n of notes) {
      const g = svg('g', { transform: `translate(${n.x},${n.y})` }, graph);
      svg('circle', { r: 11 + Math.min(n.hits, 4) * 2, fill: lit.has(n.id) ? c.accentSub : c.raised, stroke: col[n.kind], 'stroke-width': lit.has(n.id) ? 2.2 : 1.2 }, g);
      const t = svg('text', { y: -18, 'text-anchor': 'middle', 'font-size': 11, fill: lit.has(n.id) ? c.text : c.text2 }, g);
      t.textContent = n.tags.slice(0, 2).join(' · ');
      const ti = svg('title', {}, g); ti.textContent = `#${n.id} ${n.kind}: ${n.text}`;
    }
  }
  async function add(text: string) {
    reset(0);
    lit = new Set(); litEdges = new Set();
    let terms: string[] = [];
    let note!: Note;
    await stage(0, () => `“${text.slice(0, 40)}${text.length > 40 ? '…' : ''}”`);
    await stage(1, () => { terms = tokenize(text); return `keywords: ${[...new Set(terms)].slice(0, 5).join(', ')}`; });
    await stage(2, () => classify(text));
    await stage(3, () => { note = { id: notes.length, text, kind: classify(text), tags: [...new Set(terms)].slice(0, 4), vec: hashVec(terms), links: new Set(), hits: 0, x: 0, y: 0 }; notes.push(note); return `note #${note.id} stored (${notes.length} total)`; });
    await stage(4, () => {
      const rel = notes.filter((n) => n !== note).map((n) => ({ n, s: cosine(n.vec, note.vec) })).filter((r) => r.s > 0.12).sort((a, b) => b.s - a.s).slice(0, 3);
      rel.forEach((r) => { r.n.links.add(note.id); note.links.add(r.n.id); litEdges.add([r.n.id, note.id].sort().join('-')); });
      layout();
      return rel.length ? `linked to ${rel.map((r) => `#${r.n.id} (${fmt(r.s, 2)})`).join(', ')}` : 'no related notes yet';
    });
    lit = new Set([note.id]);
    draw();
  }
  async function recall(query: string) {
    if (!notes.length) return;
    reset(5);
    lit = new Set(); litEdges = new Set();
    let ctx: Note[] = [];
    await stage(5, () => {
      const qv = hashVec(tokenize(query));
      const top = notes.map((n) => ({ n, s: cosine(n.vec, qv) })).sort((a, b) => b.s - a.s).slice(0, 2);
      const hop = new Set<number>();
      top.forEach((t) => t.n.links.forEach((l) => { hop.add(l); litEdges.add([t.n.id, l].sort().join('-')); }));
      ctx = [...new Set([...top.map((t) => t.n.id), ...hop])].map((i) => notes[i]);
      ctx.forEach((n) => { lit.add(n.id); n.hits++; });
      return `${top.length} by similarity + ${hop.size} via links`;
    });
    await stage(6, () => {
      ctxEl.textContent = `Agent context ← memory:\n${ctx.map((n) => `• [${n.kind}] ${n.text}`).join('\n')}\n\nTask: ${query}`;
      return `${ctx.length} notes injected`;
    });
    await stage(7, () => {
      let evolved = 0;
      for (const n of ctx) for (const l of n.links) { const before = notes[l].tags.length; notes[l].tags = [...new Set([...notes[l].tags, ...n.tags.slice(0, 1)])].slice(0, 5); if (notes[l].tags.length > before) evolved++; }
      return `access counts +1 · ${evolved} linked notes evolved tags`;
    });
  }
  root.querySelector('[data-mem="add"]')!.addEventListener('click', () => { if (input.value.trim()) void add(input.value.trim()); input.value = ''; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); root.querySelector<HTMLButtonElement>('[data-mem="add"]')!.click(); } });
  root.querySelector('[data-mem="recall"]')!.addEventListener('click', () => void recall(q.value.trim() || 'driver feels cold'));
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void recall(q.value.trim() || 'driver feels cold'); } });
  onTheme(draw);
  // Example interactions in the A-MEM vehicle-climate setting (labelled as examples on the page).
  const seed = ['I prefer the cabin at 22 degrees in the morning', 'Driver has a mild asthma health profile, avoid dusty outside air', 'I am feeling cold right now', 'Whenever it rains keep the windows closed', 'Humidity is high today so the windows fog up'];
  new IntersectionObserver((es, io) => es.forEach(async (x) => { if (!x.isIntersecting) return; io.disconnect(); for (const s of seed) await add(s); await recall('driver feels cold and it is raining'); }), { threshold: 0.25 }).observe(root);
}
