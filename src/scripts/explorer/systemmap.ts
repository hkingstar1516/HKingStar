// Reference architecture of a production agentic-AI system, as an
// interactive graph: zoom, pan, filter by layer, select a node for details,
// switch between overview and detailed views, and trace a request's path.
// Illustrative reference architecture — not live telemetry.
import { svg, colors, onTheme, reduceMotion } from './util';

export type SysNode = { id: string; label: string; type: string; x: number; y: number; level: 1 | 2; parent?: string; tech: string; what: string; projects: [string, string][] };
export type SysEdge = [string, string];

export function initSystemMap(root: HTMLElement, nodes: SysNode[], edges: SysEdge[], trace: string[], base: string) {
  const map = root.querySelector('svg.sm-svg') as SVGSVGElement;
  const info = root.querySelector('.sm-info') as HTMLElement;
  let vb = { x: 0, y: 0, w: 1000, h: 560 };
  let detailed = false;
  let sel = 'orchestrator';
  const hidden = new Set<string>();
  let traceIdx = -1;
  let timer = 0;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const visible = (n: SysNode) => (n.level === 1 || detailed) && !hidden.has(n.type);
  function setVB() { map.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); }
  function draw() {
    const c = colors();
    map.replaceChildren();
    const onPath = new Set<string>();
    if (traceIdx >= 0) for (let i = 0; i < traceIdx; i++) onPath.add(`${trace[i]}>${trace[i + 1]}`);
    for (const [a, b] of edges) {
      const A = byId.get(a)!, B = byId.get(b)!;
      if (!visible(A) || !visible(B)) continue;
      const hot = onPath.has(`${a}>${b}`) || onPath.has(`${b}>${a}`);
      const linked = a === sel || b === sel;
      svg('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: hot ? c.accent : linked ? c.text3 : c.strong, 'stroke-width': hot ? 2.2 : 1, 'stroke-dasharray': A.level === 2 || B.level === 2 ? '3 4' : '0' }, map);
    }
    if (traceIdx > 0 && traceIdx < trace.length) {
      const A = byId.get(trace[traceIdx - 1])!, B = byId.get(trace[traceIdx])!;
      const p = svg('circle', { r: 5, fill: c.accent }, map);
      if (!reduceMotion()) { svg('animate', { attributeName: 'cx', from: A.x, to: B.x, dur: '0.55s', fill: 'freeze' }, p); svg('animate', { attributeName: 'cy', from: A.y, to: B.y, dur: '0.55s', fill: 'freeze' }, p); }
      else { p.setAttribute('cx', String(B.x)); p.setAttribute('cy', String(B.y)); }
    }
    for (const n of nodes) {
      if (!visible(n)) continue;
      const w = n.level === 1 ? 128 : 104, h2 = n.level === 1 ? 44 : 34;
      const active = traceIdx >= 0 && trace.slice(0, traceIdx + 1).includes(n.id);
      const g = svg('g', { class: 'sm-node', transform: `translate(${n.x},${n.y})`, tabindex: 0, role: 'button', 'aria-pressed': String(n.id === sel) }, map);
      g.dataset.id = n.id;
      svg('rect', { x: -w / 2, y: -h2 / 2, width: w, height: h2, rx: 8, fill: active ? c.accentSub : c.raised, stroke: n.id === sel ? c.text : active ? c.accent : c.strong, 'stroke-width': n.id === sel ? 1.8 : 1 }, g);
      const t = svg('text', { 'text-anchor': 'middle', y: n.level === 1 ? -1 : 4, 'font-size': n.level === 1 ? 11.5 : 10.5, 'font-weight': 500, fill: c.text }, g); t.textContent = n.label;
      if (n.level === 1) { const s = svg('text', { 'text-anchor': 'middle', y: 13, 'font-size': 8.5, 'font-family': 'var(--font-mono)', fill: c.text3 }, g); s.textContent = n.type.toUpperCase(); }
    }
    const n = byId.get(sel)!;
    info.innerHTML = `<p class="label">${n.type}</p><h4>${n.label}</h4><p>${n.what}</p><p class="mono tech">${n.tech}</p>${n.projects.length ? `<p class="label">In my projects</p><ul class="pl">${n.projects.map(([id, name]) => `<li><a href="${base}#project-${id}">${name}</a></li>`).join('')}</ul>` : ''}`;
  }
  map.addEventListener('click', (e) => { const g = (e.target as Element).closest('.sm-node') as SVGElement | null; if (g) { sel = g.dataset.id!; draw(); } });
  map.addEventListener('keydown', (e) => { const g = (e.target as Element).closest('.sm-node') as SVGElement | null; if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = g.dataset.id!; draw(); (map.querySelector(`[data-id="${sel}"]`) as SVGElement | null)?.focus(); } });
  const zoom = (f: number, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) => { const nw = Math.max(300, Math.min(1400, vb.w * f)), nh = nw * 0.56; vb = { x: cx - ((cx - vb.x) * nw) / vb.w, y: cy - ((cy - vb.y) * nh) / vb.h, w: nw, h: nh }; setVB(); };
  map.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = map.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.12 : 0.89, vb.x + ((e.clientX - r.left) / r.width) * vb.w, vb.y + ((e.clientY - r.top) / r.height) * vb.h); }, { passive: false });
  let drag: { x: number; y: number; vx: number; vy: number } | null = null;
  map.addEventListener('pointerdown', (e) => { if ((e.target as Element).closest('.sm-node')) return; drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y }; map.setPointerCapture(e.pointerId); });
  map.addEventListener('pointermove', (e) => { if (!drag) return; const r = map.getBoundingClientRect(); vb.x = drag.vx - ((e.clientX - drag.x) / r.width) * vb.w; vb.y = drag.vy - ((e.clientY - drag.y) / r.height) * vb.h; setVB(); });
  map.addEventListener('pointerup', () => (drag = null));
  root.querySelector('[data-sm="in"]')!.addEventListener('click', () => zoom(0.8));
  root.querySelector('[data-sm="out"]')!.addEventListener('click', () => zoom(1.25));
  root.querySelector('[data-sm="reset"]')!.addEventListener('click', () => { vb = { x: 0, y: 0, w: 1000, h: 560 }; setVB(); });
  root.querySelector('[data-sm="detail"]')!.addEventListener('click', (e) => { detailed = !detailed; (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(detailed)); draw(); });
  root.querySelectorAll<HTMLButtonElement>('[data-sm-type]').forEach((b) => b.addEventListener('click', () => { const t = b.dataset.smType!; if (hidden.has(t)) hidden.delete(t); else hidden.add(t); b.setAttribute('aria-pressed', String(!hidden.has(t))); draw(); }));
  const traceBtn = root.querySelector('[data-sm="trace"]') as HTMLButtonElement;
  traceBtn.addEventListener('click', () => {
    clearInterval(timer);
    detailed = true;
    root.querySelector('[data-sm="detail"]')!.setAttribute('aria-pressed', 'true');
    traceIdx = 0;
    sel = trace[0];
    draw();
    timer = window.setInterval(() => { traceIdx++; if (traceIdx >= trace.length) { clearInterval(timer); traceIdx = trace.length - 1; } sel = trace[traceIdx]; draw(); }, reduceMotion() ? 300 : 900);
  });
  onTheme(draw);
  setVB();
  draw();
}
