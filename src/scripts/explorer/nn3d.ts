// 3D view of the playground network: each layer is a plane of glowing
// neurons, connections carry particles whose speed and colour follow the real
// weights (violet = positive, blue = negative); brightness = the neuron's
// activation for the current sample. Drag to rotate. Canvas 2D, perspective
// projected; runs only while visible.
import { reduceMotion } from './util';

type State = { sizes: number[]; acts: number[][]; W: number[][][] };

export function initNN3D(canvas: HTMLCanvasElement, source: HTMLElement) {
  const ctx = canvas.getContext('2d')!;
  const reduce = reduceMotion();
  let st: State | null = null;
  let rotY = -0.55, rotX = 0.32, auto = true;
  let pts: { x: number; y: number; z: number }[][] = [];
  let parts: { l: number; i: number; j: number; t: number; v: number }[] = [];
  let raf = 0, visible = false, last = 0;
  let col = { bg: '', pos: '', neg: '', text: '' };
  const readCols = () => { const cs = getComputedStyle(document.documentElement); col = { bg: cs.getPropertyValue('--canvas').trim(), pos: cs.getPropertyValue('--viz-violet').trim(), neg: cs.getPropertyValue('--viz-blue').trim(), text: cs.getPropertyValue('--text-3').trim() }; };
  readCols();
  function layout() {
    if (!st) return;
    const L = st.sizes.length;
    pts = st.sizes.map((n, l) => {
      const x = (l - (L - 1) / 2) * 1.5;
      const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
      return Array.from({ length: n }, (_, i) => ({ x, y: ((i % cols) - (cols - 1) / 2) * 0.55, z: (Math.floor(i / cols) - (rows - 1) / 2) * 0.55 }));
    });
  }
  function project(p: { x: number; y: number; z: number }) {
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    const x1 = p.x * cy - p.z * sy, z1 = p.x * sy + p.z * cy;
    const y2 = p.y * cx - z1 * sx, z2 = p.y * sx + z1 * cx;
    const W = canvas.clientWidth, H = canvas.clientHeight, f = 5, s = (f / (f + z2)) * Math.min(W * 0.62, H) * 0.42;
    return { x: W / 2 + x1 * s, y: H / 2 + y2 * s, s: f / (f + z2) };
  }
  function draw(dt: number) {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = W * dpr; canvas.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = col.bg; ctx.fillRect(0, 0, W, H);
    if (!st || !pts.length) return;
    const P = pts.map((layer) => layer.map(project));
    const maxW = Math.max(0.3, ...st.W.flat(2).map(Math.abs));
    const dark = document.documentElement.dataset.theme !== 'light';
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    // layer planes
    pts.forEach((layer, l) => {
      const ys = layer.map((p) => p.y), zs = layer.map((p) => p.z), x = layer[0].x, pad = 0.4;
      const c = [[Math.min(...ys) - pad, Math.min(...zs) - pad], [Math.max(...ys) + pad, Math.min(...zs) - pad], [Math.max(...ys) + pad, Math.max(...zs) + pad], [Math.min(...ys) - pad, Math.max(...zs) + pad]].map(([y, z]) => project({ x, y, z }));
      ctx.strokeStyle = col.pos; ctx.globalAlpha = 0.18; ctx.lineWidth = 1;
      ctx.beginPath(); c.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.fillStyle = col.text; ctx.font = '10px Geist Mono Variable, monospace'; ctx.textAlign = 'center';
      ctx.fillText(l === 0 ? 'INPUT' : l === pts.length - 1 ? 'OUTPUT' : `HIDDEN ${l}`, c[3].x, c[3].y + 16);
    });
    // connections
    st.W.forEach((m, l) => m.forEach((row, i) => row.forEach((w, j) => {
      const a = P[l][j], b = P[l + 1][i];
      ctx.strokeStyle = w >= 0 ? col.pos : col.neg;
      ctx.globalAlpha = 0.05 + (Math.abs(w) / maxW) * 0.25; ctx.lineWidth = 0.5 + (Math.abs(w) / maxW) * 1.2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    })));
    // particles
    if (!reduce) {
      if (parts.length < 140) for (let k = 0; k < 4; k++) {
        const l = Math.floor(Math.random() * st.W.length), i = Math.floor(Math.random() * st.W[l].length), j = Math.floor(Math.random() * st.W[l][i].length);
        parts.push({ l, i, j, t: 0, v: 0.4 + (Math.abs(st.W[l][i][j]) / maxW) * 1.4 });
      }
      parts.forEach((p) => (p.t += dt * p.v));
      parts = parts.filter((p) => p.t < 1 && st!.W[p.l]?.[p.i]?.[p.j] != null);
      for (const p of parts) {
        const a = P[p.l][p.j], b = P[p.l + 1][p.i], w = st.W[p.l][p.i][p.j];
        const x = a.x + (b.x - a.x) * p.t, y = a.y + (b.y - a.y) * p.t;
        ctx.fillStyle = w >= 0 ? col.pos : col.neg; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    // neurons (sorted back to front)
    const all = P.flatMap((layer, l) => layer.map((q, i) => ({ q, a: Math.min(1, Math.abs(st!.acts[l]?.[i] ?? 0)), l })));
    all.sort((m, n) => m.q.s - n.q.s);
    for (const { q, a } of all) {
      const r = (7 + a * 12) * q.s;
      const gr = r * (dark ? 3 : 1.8);
      const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, gr);
      g.addColorStop(0, col.pos); g.addColorStop(dark ? 0.25 : 0.45, col.pos); g.addColorStop(1, 'transparent');
      ctx.globalAlpha = dark ? 0.25 + a * 0.65 : 0.12 + a * 0.4; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(q.x, q.y, gr, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.fillStyle = dark ? '#fff' : col.pos;
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.2, r * 0.32), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  const frame = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    if (auto && !reduce) rotY += dt * 0.25;
    draw(dt);
    raf = visible ? requestAnimationFrame(frame) : 0;
  };
  source.addEventListener('nn-state', (e) => {
    const d = (e as CustomEvent<State>).detail;
    const changed = !st || st.sizes.join() !== d.sizes.join();
    st = d;
    if (changed) { layout(); parts = []; }
    if (!raf) draw(0);
  });
  let drag: { x: number; y: number; ry: number; rx: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, ry: rotY, rx: rotX }; auto = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; rotY = drag.ry + (e.clientX - drag.x) * 0.01; rotX = Math.max(-1.2, Math.min(1.2, drag.rx + (e.clientY - drag.y) * 0.01)); if (!raf) draw(0); });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('dblclick', () => (auto = true));
  new MutationObserver(() => { readCols(); if (!raf) draw(0); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  new IntersectionObserver((es) => es.forEach((x) => { visible = x.isIntersecting; if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } })).observe(canvas);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden && visible; });
}
