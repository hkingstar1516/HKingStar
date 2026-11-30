// Knowledge graph of the portfolio: projects (hubs) linked to their agents,
// data stores, tools, models and stack. Shared technologies become hubs
// themselves. Canvas + d3-force; pan, zoom, drag, search, filter, minimap,
// select to light up a node's neighbourhood with flowing particles.
// Real data from the case studies and design documents.
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide, forceX, forceY, type SimulationNodeDatum, type SimulationLinkDatum } from 'd3-force';
import { reduceMotion, autoplay } from './util';

type KType = 'project' | 'tech' | 'agent' | 'database' | 'tool' | 'model';
export type KNode = SimulationNodeDatum & { id: string; label: string; type: KType; deg?: number; pdeg?: number; href?: string; r?: number };
type KLink = SimulationLinkDatum<KNode> & { source: string | KNode; target: string | KNode };

const TYPE_VAR: Record<KType, string> = { project: '--accent', tech: '--viz-blue', agent: '--viz-violet', database: '--viz-cyan', tool: '--viz-amber', model: '--viz-green' };
const TYPE_LABEL: Record<KType, string> = { project: 'Projects', tech: 'Stack', agent: 'Agents', database: 'Databases', tool: 'Tools', model: 'Models' };

export function initKGraph(root: HTMLElement, nodes: KNode[], links: KLink[], focusId?: string, tour = false) {
  const canvas = root.querySelector('canvas.kg-canvas') as HTMLCanvasElement;
  const mini = root.querySelector('canvas.kg-mini') as HTMLCanvasElement;
  const panel = root.querySelector('.kg-panel') as HTMLElement;
  const search = root.querySelector('input.kg-search') as HTMLInputElement;
  const ctx = canvas.getContext('2d')!;
  const mctx = mini.getContext('2d')!;
  const reduce = reduceMotion();
  const col: Record<string, string> = {};
  const readCols = () => { const cs = getComputedStyle(document.documentElement); for (const v of [...Object.values(TYPE_VAR), '--canvas', '--text', '--text-2', '--text-3', '--border-strong']) col[v] = cs.getPropertyValue(v).trim(); };
  readCols();

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const nbr = new Map<string, Set<string>>();
  for (const l of links) { const a = l.source as string, b = l.target as string; (nbr.get(a) ?? nbr.set(a, new Set()).get(a)!).add(b); (nbr.get(b) ?? nbr.set(b, new Set()).get(b)!).add(a); }
  nodes.forEach((n) => { n.deg = nbr.get(n.id)?.size ?? 0; n.pdeg = [...(nbr.get(n.id) ?? [])].filter((id) => id.startsWith('p:')).length; n.r = n.type === 'project' ? 9 + Math.min(n.deg, 30) * 0.25 : 3 + Math.min(n.deg, 12) * 1.1; });
  const hidden = new Set<KType>();
  let sel: KNode | null = null;
  let hits = new Set<string>();
  let view = { k: 0.9, x: 0, y: 0 };
  let W = 0, H = 0, dpr = 1;
  let particles: { l: KLink; t: number }[] = [];
  let raf = 0, alive = false;

  const spread = nodes.length < 150 ? 1.8 : 1;
  // On a tall phone canvas, spread the graph vertically so it fills the space.
  const portrait = canvas.clientHeight > canvas.clientWidth * 1.15;
  const sim = forceSimulation<KNode>(nodes)
    .force('link', forceLink<KNode, KLink>(links).id((d) => d.id).distance((l) => { const a = l.source as KNode, b = l.target as KNode; if (a.type === 'agent' && b.type === 'agent') return 30 * spread; if (a.type === 'project' && b.type === 'agent') return 70 * spread; return ((b.pdeg ?? 0) > 1 || (a.pdeg ?? 0) > 1 ? 150 : 55) * spread; }).strength(0.6))
    .force('charge', forceManyBody<KNode>().strength((d) => (d.type === 'project' ? -700 : -70) * spread))
    .force('x', forceX<KNode>(0).strength(portrait ? 0.08 : 0.035))
    .force('y', forceY<KNode>(0).strength(portrait ? 0.02 : 0.05))
    .force('center', forceCenter(0, 0))
    .force('collide', forceCollide<KNode>((d) => (d.r ?? 4) + 3))
    .alphaDecay(0.035)
    .on('tick', () => kick());
  if (reduce) { sim.stop(); for (let i = 0; i < 260; i++) sim.tick(); }

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    view.x = view.x || W / 2; view.y = view.y || H / 2;
    kick();
  }
  const visible = (n: KNode) => !hidden.has(n.type);
  const toScreen = (n: KNode) => [view.x + (n.x ?? 0) * view.k, view.y + (n.y ?? 0) * view.k];
  function draw() {
    const placed: number[][] = [];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = col['--canvas'];
    ctx.fillRect(0, 0, W, H);
    // grid
    ctx.strokeStyle = col['--border-strong']; ctx.globalAlpha = 0.18; ctx.lineWidth = 1; ctx.beginPath();
    const g = 40 * view.k, ox = view.x % g, oy = view.y % g;
    for (let x = ox; x < W; x += g) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = oy; y < H; y += g) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke(); ctx.globalAlpha = 1;
    const focus = sel ? new Set([sel.id, ...(nbr.get(sel.id) ?? [])]) : null;
    // links
    for (const l of links) {
      const a = l.source as KNode, b = l.target as KNode;
      if (!visible(a) || !visible(b)) continue;
      const on = focus && (a === sel || b === sel);
      const [x1, y1] = toScreen(a), [x2, y2] = toScreen(b);
      ctx.strokeStyle = on ? col[TYPE_VAR[(a === sel ? b : a).type]] : col['--border-strong'];
      ctx.globalAlpha = on ? 0.9 : focus ? 0.08 : 0.32;
      ctx.lineWidth = on ? 1.6 : 0.8;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // particles along the selected node's links
    for (const p of particles) {
      const a = p.l.source as KNode, b = p.l.target as KNode;
      const [x1, y1] = toScreen(a), [x2, y2] = toScreen(b);
      const out = a === sel;
      const t = out ? p.t : 1 - p.t;
      ctx.fillStyle = col[TYPE_VAR[(out ? b : a).type]];
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    // nodes
    for (const n of nodes) {
      if (!visible(n)) continue;
      const [x, y] = toScreen(n);
      if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
      const r = (n.r ?? 4) * Math.max(0.6, Math.min(1.4, view.k));
      const c = col[TYPE_VAR[n.type]];
      const dim = (focus && !focus.has(n.id)) || (hits.size && !hits.has(n.id));
      ctx.globalAlpha = dim ? (n.type === 'project' ? 0.6 : 0.16) : 1;
      if ((!dim || n.type === 'project') && (n.type === 'project' || n === sel || hits.has(n.id))) { ctx.shadowColor = c; ctx.shadowBlur = n === sel ? 26 : 16; }
      ctx.fillStyle = n.type === 'project' ? c : col['--canvas'];
      ctx.strokeStyle = c; ctx.lineWidth = n === sel ? 2.4 : 1.4;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (n.type !== 'project') { ctx.fillStyle = c; ctx.globalAlpha = dim ? 0.18 : 0.55; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.fill(); }
      ctx.shadowBlur = 0;
      const crowded = !!focus && focus.size > 14;
      const inFocus = !!focus && focus.has(n.id) && (!crowded || n === sel || n.type === 'database' || n.type === 'agent' || (n.pdeg ?? 0) >= 2);
      const showLabel = n.type === 'project' || (!dim && (((n.pdeg ?? 0) >= 3 && view.k >= 0.8 && !focus) || view.k > 1.7 || inFocus || hits.has(n.id)));
      if (showLabel) {
        ctx.globalAlpha = dim ? 0.75 : 1;
        ctx.font = `${n.type === 'project' ? 600 : 400} ${n.type === 'project' ? 12 : 10.5}px Geist Variable, system-ui, sans-serif`;
        // Skip a label that would overlap one already drawn; the selected node always keeps its label.
        const w = ctx.measureText(n.label).width, lx = Math.min(W - w / 2 - 4, Math.max(w / 2 + 4, x)), box = [lx - w / 2 - 2, y - r - 17, lx + w / 2 + 2, y - r - 3];
        if (n === sel || !placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) {
          placed.push(box);
          ctx.fillStyle = n.type === 'project' ? col['--text'] : col['--text-2'];
          ctx.textAlign = 'center';
          ctx.fillText(n.label, lx, y - r - 5);
        }
      }
      ctx.globalAlpha = 1;
    }
    drawMini();
  }
  function bounds() {
    const xs = nodes.filter(visible).map((n) => n.x ?? 0), ys = nodes.filter(visible).map((n) => n.y ?? 0);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }
  function drawMini() {
    const mw = mini.clientWidth, mh = mini.clientHeight;
    mini.width = mw * dpr; mini.height = mh * dpr;
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mctx.fillStyle = col['--canvas']; mctx.fillRect(0, 0, mw, mh);
    const b = bounds(), s = Math.min((mw - 12) / (b.x1 - b.x0 || 1), (mh - 12) / (b.y1 - b.y0 || 1));
    const mx = (x: number) => 6 + (x - b.x0) * s, my = (y: number) => 6 + (y - b.y0) * s;
    for (const n of nodes) { if (!visible(n)) continue; mctx.fillStyle = col[TYPE_VAR[n.type]]; mctx.globalAlpha = n.type === 'project' ? 1 : 0.6; mctx.fillRect(mx(n.x ?? 0) - 1, my(n.y ?? 0) - 1, n.type === 'project' ? 3 : 2, n.type === 'project' ? 3 : 2); }
    mctx.globalAlpha = 1;
    mctx.strokeStyle = col['--text']; mctx.lineWidth = 1;
    mctx.strokeRect(mx((0 - view.x) / view.k), my((0 - view.y) / view.k), (W / view.k) * s, (H / view.k) * s);
    (mini as HTMLCanvasElement & { _map?: unknown })._map = { b, s };
  }
  function frame() {
    if (sel && !reduce) {
      if (particles.length < 24) { const ls = links.filter((l) => l.source === sel || l.target === sel); if (ls.length) particles.push({ l: ls[Math.floor(Math.random() * ls.length)], t: 0 }); }
      particles.forEach((p) => (p.t += 0.018));
      particles = particles.filter((p) => p.t < 1);
    }
    draw();
    alive = sim.alpha() > sim.alphaMin() || (!!sel && !reduce);
    raf = alive ? requestAnimationFrame(frame) : 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function panelHome() {
    const counts = (Object.keys(TYPE_LABEL) as KType[]).map((t) => [t, nodes.filter((n) => n.type === t).length] as const);
    const hubs = [...nodes].filter((n) => n.type !== 'project' && n.type !== 'agent').sort((a, b) => b.pdeg! - a.pdeg!).slice(0, 8);
    panel.innerHTML = `<p class="label">Graph</p><p class="kg-big"><span class="mono">${nodes.length}</span> entities · <span class="mono">${links.length}</span> links</p>
      <ul class="kg-types">${counts.map(([t, n]) => `<li><span class="sw" style="background:var(${TYPE_VAR[t]})"></span>${TYPE_LABEL[t]}<span class="mono">${n}</span></li>`).join('')}</ul>
      <p class="label">Shared across most projects</p><ul class="kg-list">${hubs.map((h) => `<li><button type="button" data-kg="${h.id}"><span class="sw" style="background:var(${TYPE_VAR[h.type]})"></span>${h.label}<span class="mono">${h.pdeg} projects</span></button></li>`).join('')}</ul>`;
  }
  function select(n: KNode | null) {
    sel = n; particles = [];
    if (!n) { panelHome(); kick(); return; }
    const ns = [...(nbr.get(n.id) ?? [])].map((id) => byId.get(id)!).sort((a, b) => (a.type === 'project' ? -1 : 1) - (b.type === 'project' ? -1 : 1));
    panel.innerHTML = `<p class="label">${TYPE_LABEL[n.type].replace(/s$/, '')}</p><h4>${n.label}</h4>${n.href ? `<p><a href="${n.href}">Open case study →</a></p>` : ''}
      <p class="label">${ns.length} connections</p><ul class="kg-list">${ns.slice(0, 18).map((m) => `<li><button type="button" data-kg="${m.id}"><span class="sw" style="background:var(${TYPE_VAR[m.type]})"></span>${m.label}<span class="label">${TYPE_LABEL[m.type].replace(/s$/, '')}</span></button></li>`).join('')}</ul>
      <button type="button" class="btn btn-ghost" data-kg="">← All entities</button>`;
    kick();
  }
  panel.addEventListener('click', (e) => { const b = (e.target as Element).closest('[data-kg]') as HTMLElement | null; if (!b) return; const n = b.dataset.kg ? byId.get(b.dataset.kg)! : null; select(n); if (n) centerOn(n); });
  function centerOn(n: KNode) { view.x = W / 2 - (n.x ?? 0) * view.k; view.y = H / 2 - (n.y ?? 0) * view.k; kick(); }
  function fit() { const b = bounds(); view.k = Math.min(1.6, Math.min((W - 60) / (b.x1 - b.x0 || 1), (H - 60) / (b.y1 - b.y0 || 1))); view.x = W / 2 - ((b.x0 + b.x1) / 2) * view.k; view.y = H / 2 - ((b.y0 + b.y1) / 2) * view.k; kick(); }
  const zoomAt = (f: number, cx = W / 2, cy = H / 2) => { const k = Math.max(0.25, Math.min(4, view.k * f)); view.x = cx - ((cx - view.x) * k) / view.k; view.y = cy - ((cy - view.y) * k) / view.k; view.k = k; kick(); };
  const pick = (mx: number, my: number) => { let best: KNode | null = null, bd = 1e9; for (const n of nodes) { if (!visible(n)) continue; const [x, y] = toScreen(n); const d = Math.hypot(x - mx, y - my); if (d < Math.max(10, (n.r ?? 4) * view.k + 4) && d < bd) { bd = d; best = n; } } return best; };
  let drag: { mode: 'pan' | 'node'; n?: KNode; sx: number; sy: number; vx: number; vy: number; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (e) => { const r = canvas.getBoundingClientRect(); const n = pick(e.clientX - r.left, e.clientY - r.top); drag = { mode: n ? 'node' : 'pan', n: n ?? undefined, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false }; canvas.setPointerCapture(e.pointerId); if (n) { n.fx = n.x; n.fy = n.y; sim.alphaTarget(0.15).restart(); } });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) { const r = canvas.getBoundingClientRect(); canvas.style.cursor = pick(e.clientX - r.left, e.clientY - r.top) ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    if (drag.mode === 'pan') { view.x = drag.vx + dx; view.y = drag.vy + dy; kick(); }
    else if (drag.n) { const r = canvas.getBoundingClientRect(); drag.n.fx = (e.clientX - r.left - view.x) / view.k; drag.n.fy = (e.clientY - r.top - view.y) / view.k; }
  });
  canvas.addEventListener('pointerup', () => { if (drag?.n) { if (!drag.moved) select(drag.n === sel ? null : drag.n); drag.n.fx = null; drag.n.fy = null; sim.alphaTarget(0); } else if (drag && !drag.moved) select(null); drag = null; });
  canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(e.deltaY > 0 ? 0.9 : 1.1, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  mini.addEventListener('click', (e) => { const m = (mini as HTMLCanvasElement & { _map?: { b: { x0: number; y0: number }; s: number } })._map; if (!m) return; const r = mini.getBoundingClientRect(); const gx = (e.clientX - r.left - 6) / m.s + m.b.x0, gy = (e.clientY - r.top - 6) / m.s + m.b.y0; view.x = W / 2 - gx * view.k; view.y = H / 2 - gy * view.k; kick(); });
  root.querySelector('[data-kgc="in"]')!.addEventListener('click', () => zoomAt(1.25));
  root.querySelector('[data-kgc="out"]')!.addEventListener('click', () => zoomAt(0.8));
  root.querySelector('[data-kgc="fit"]')!.addEventListener('click', fit);
  root.querySelectorAll<HTMLButtonElement>('[data-kgt]').forEach((b) => b.addEventListener('click', () => { const t = b.dataset.kgt as KType; if (hidden.has(t)) hidden.delete(t); else hidden.add(t); b.setAttribute('aria-pressed', String(!hidden.has(t))); kick(); }));
  search.addEventListener('input', () => { const q = search.value.trim().toLowerCase(); hits = new Set(q ? nodes.filter((n) => n.label.toLowerCase().includes(q)).map((n) => n.id) : []); if (hits.size === 1) { const n = byId.get([...hits][0])!; select(n); centerOn(n); } kick(); });
  new ResizeObserver(() => { resize(); }).observe(canvas);
  new MutationObserver(() => { readCols(); kick(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  resize();
  panelHome();
  setTimeout(() => { fit(); if (focusId && byId.has(focusId)) select(byId.get(focusId)!); }, reduce ? 0 : 1400);
  if (tour) {
    // Visit each project in turn: its links light up and data flows to its agents, stores and tools.
    const projects = nodes.filter((n) => n.type === 'project');
    let k = 0;
    autoplay(root, 3800, () => { select(projects[k++ % projects.length]); });
  }
}
