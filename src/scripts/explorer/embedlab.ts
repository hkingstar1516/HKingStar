// Embeddings lab: sentences → vectors → similarity. Shows the vector values,
// a cosine or Euclidean similarity matrix, k-means clusters in a 2D PCA view
// and the nearest neighbours of a query, with ‖a−b‖² = 2 − 2·cos checked live.
// Instant mode uses hashed word vectors; all-MiniLM-L6-v2 is the real model.
import { tokenize, hashVec, cosine, euclid, pca2, svg, colors, onTheme, fmt, bus, autoplay, loadMiniLM, type Extractor } from './util';

const DIM = 384;

export function initEmbedLab(root: HTMLElement) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const docsEl = $('textarea.em-docs') as HTMLTextAreaElement;
  const qIn = $('input.em-q') as HTMLInputElement;
  const metricSel = $('select.em-metric') as HTMLSelectElement;
  const kSel = $('select.em-k') as HTMLSelectElement;
  const embSel = $('select.em-emb') as HTMLSelectElement;
  const status = $('.em-status') as HTMLElement;
  const bars = $('svg.em-bars') as SVGSVGElement;
  const mat = $('svg.em-mat') as SVGSVGElement;
  const map = $('svg.em-map') as SVGSVGElement;
  const nnEl = $('.em-nn') as HTMLElement;
  let mini: Extractor | null = null;
  let texts: string[] = [];
  let V: Float32Array[] = [];
  let qv = new Float32Array(DIM);
  let assign: number[] = [];

  const stem = (t: string) => t.replace(/(ing|ed|es|s)$/, '');
  async function embed(t: string) {
    if (mini) { const o = await mini(t, { pooling: 'mean', normalize: true }); return new Float32Array(o.data); }
    return hashVec(tokenize(t).map(stem), DIM);
  }

  /** Spherical k-means (cosine), started from the most spread-out points. */
  function kmeans(vs: Float32Array[], k: number) {
    const cent: Float32Array[] = [vs[0]];
    while (cent.length < k) {
      let best = 0, bestD = -1;
      vs.forEach((v, i) => { const d = Math.min(...cent.map((c) => 1 - cosine(v, c))); if (d > bestD) { bestD = d; best = i; } });
      cent.push(vs[best]);
    }
    let a = new Array(vs.length).fill(-1);
    for (let it = 0; it < 25; it++) {
      const na = vs.map((v) => { let bi = 0, bs = -2; cent.forEach((c, ci) => { const s = cosine(v, c); if (s > bs) { bs = s; bi = ci; } }); return bi; });
      for (let ci = 0; ci < k; ci++) {
        const m = new Float32Array(vs[0].length);
        let members = 0;
        vs.forEach((v, i) => { if (na[i] === ci) { members++; for (let d = 0; d < m.length; d++) m[d] += v[d]; } });
        if (!members) continue;
        let n = 0; for (const x of m) n += x * x; n = Math.sqrt(n) || 1;
        cent[ci] = m.map((x) => x / n);
      }
      const same = na.every((x, i) => x === a[i]);
      a = na;
      if (same) break;
    }
    return a as number[];
  }

  const sim = (a: Float32Array, b: Float32Array) => (metricSel.value === 'cos' ? cosine(a, b) : euclid(a, b));

  async function run() {
    const t0 = performance.now();
    texts = docsEl.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 12);
    if (texts.length < 2) return;
    const nv: Float32Array[] = [];
    for (const t of texts) nv.push(await embed(t));
    V = nv;
    qv = await embed(qIn.value || texts[0]);
    assign = kmeans(V, Math.min(Number(kSel.value), texts.length));
    bus.emit({ source: 'Embeddings', name: `embedded ${texts.length + 1} texts`, status: 'done', ms: performance.now() - t0, detail: mini ? 'all-MiniLM-L6-v2' : 'hashed vectors' });
    draw();
  }

  function draw() {
    if (!V.length) return;
    const c = colors();
    const short = (s: string) => (s.length > 34 ? `${s.slice(0, 32)}…` : s);
    // the 48 dimensions that carry the most signal across these sentences, in index order
    const SHOW = 48, cw = 12, rh = 20;
    const weight = Array.from({ length: V[0].length }, (_, d) => V.reduce((s, v) => s + Math.abs(v[d]), 0));
    const dims = weight.map((w, d) => [w, d]).sort((a, b) => b[0] - a[0]).slice(0, SHOW).map(([, d]) => d).sort((a, b) => a - b);
    const BW = 240 + SHOW * cw;
    bars.setAttribute('viewBox', `0 0 ${BW} ${texts.length * rh + 22}`);
    bars.style.maxWidth = `${BW}px`;
    bars.replaceChildren();
    const mx = Math.max(...V.flatMap((v) => dims.map((d) => Math.abs(v[d])))) || 1;
    [0, SHOW - 1].forEach((k) => { const t = svg('text', { x: 240 + k * cw + cw / 2, y: texts.length * rh + 16, 'text-anchor': 'middle', 'font-size': 9.5, fill: c.text3, 'font-family': 'var(--font-mono)' }, bars); t.textContent = `#${dims[k]}`; });
    V.forEach((v, i) => {
      const t = svg('text', { x: 232, y: i * rh + 14, 'text-anchor': 'end', 'font-size': 11, fill: c.text2 }, bars);
      t.textContent = `${i + 1}. ${short(texts[i])}`;
      dims.forEach((d, k) => {
        const x = v[d] / mx;
        svg('rect', { x: 240 + k * cw, y: i * rh + 3, width: cw - 2, height: rh - 6, rx: 2, fill: x >= 0 ? c.accent : c.viz[0], 'fill-opacity': Math.abs(x) < 1e-6 ? 0.06 : 0.25 + 0.75 * Math.abs(x) }, bars);
      });
    });
    // similarity matrix
    const n = texts.length, cell = 30, L = 30;
    mat.setAttribute('viewBox', `0 0 ${L + n * cell + 4} ${L + n * cell + 4}`);
    mat.style.maxWidth = `${Math.round((L + n * cell + 4) * 1.15)}px`;
    mat.replaceChildren();
    const S = V.map((a) => V.map((b) => sim(a, b)));
    const flat = S.flat();
    const lo = Math.min(...flat), hi = Math.max(...flat);
    for (let i = 0; i < n; i++) {
      const ti = svg('text', { x: L - 6, y: L + i * cell + cell / 2 + 4, 'text-anchor': 'end', 'font-size': 10, fill: c.text3, 'font-family': 'var(--font-mono)' }, mat);
      ti.textContent = String(i + 1);
      const tj = svg('text', { x: L + i * cell + cell / 2, y: L - 8, 'text-anchor': 'middle', 'font-size': 10, fill: c.text3, 'font-family': 'var(--font-mono)' }, mat);
      tj.textContent = String(i + 1);
      for (let j = 0; j < n; j++) {
        const s = S[i][j];
        const k = metricSel.value === 'cos' ? (s - lo) / (hi - lo || 1) : 1 - (s - lo) / (hi - lo || 1);
        svg('rect', { x: L + j * cell + 1, y: L + i * cell + 1, width: cell - 2, height: cell - 2, rx: 2, fill: c.accent, 'fill-opacity': 0.06 + 0.94 * k }, mat);
        const v = svg('text', { x: L + j * cell + cell / 2, y: L + i * cell + cell / 2 + 3.5, 'text-anchor': 'middle', 'font-size': 8.5, fill: k > 0.6 ? c.bg : c.text2, 'font-family': 'var(--font-mono)' }, mat);
        v.textContent = s.toFixed(2);
      }
    }
    // 2D map with clusters and the query
    const { project } = pca2([...V, qv]);
    const pts = V.map(project), qp = project(qv);
    const all = [...pts, qp];
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const W = 520, H = 300, pad = 30;
    const X = (x: number) => pad + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * pad);
    const Y = (y: number) => pad + ((y - y0) / (y1 - y0 || 1)) * (H - 2 * pad);
    map.replaceChildren();
    const ranked = V.map((v, i) => ({ i, cos: cosine(v, qv), eu: euclid(v, qv) })).sort((a, b) => b.cos - a.cos);
    ranked.slice(0, 3).forEach((r) => svg('line', { x1: X(qp[0]), y1: Y(qp[1]), x2: X(pts[r.i][0]), y2: Y(pts[r.i][1]), stroke: c.accent, 'stroke-opacity': 0.7, 'stroke-dasharray': '4 4' }, map));
    pts.forEach((p, i) => {
      svg('circle', { cx: X(p[0]), cy: Y(p[1]), r: 7, fill: c.viz[assign[i] % c.viz.length], 'fill-opacity': 0.9 }, map);
      const t = svg('text', { x: X(p[0]) + 10, y: Y(p[1]) + 4, 'font-size': 11, fill: c.text2 }, map);
      t.textContent = String(i + 1);
    });
    svg('path', { d: `M${X(qp[0])} ${Y(qp[1]) - 9} l9 9 l-9 9 l-9 -9 z`, fill: c.text, stroke: c.bg }, map);
    // neighbours
    const top = ranked[0];
    nnEl.innerHTML = `<p class="label">Closest to “${short(qIn.value)}”</p><ol class="em-list">${ranked.slice(0, 5).map((r) => `<li><span class="sw" style="background:${c.viz[assign[r.i] % c.viz.length]}"></span><span>${r.i + 1}. ${short(texts[r.i])}</span><span class="mono">cos ${r.cos.toFixed(3)} · dist ${r.eu.toFixed(3)}</span></li>`).join('')}</ol>`
      + `<p class="muted em-note" data-em-check>For unit-length vectors, distance² = 2 − 2·cos. For the top hit: ${top.eu.toFixed(3)}² = ${(top.eu ** 2).toFixed(3)}, and 2 − 2 × ${top.cos.toFixed(3)} = ${(2 - 2 * top.cos).toFixed(3)}. That’s why ranking by cosine or by distance gives the same order here.</p>`;
  }

  embSel.addEventListener('change', async () => {
    if (embSel.value === 'mini') {
      status.textContent = 'Downloading all-MiniLM-L6-v2 (about 23 MB) …';
      const t0 = performance.now();
      try { mini = await loadMiniLM(); status.textContent = `all-MiniLM-L6-v2 ready in ${fmt((performance.now() - t0) / 1000, 1)} s. These are real sentence embeddings now.`; }
      catch { mini = null; embSel.value = 'hash'; status.textContent = 'The model didn’t load in this browser, so this is still using hashed word vectors.'; }
    } else {
      mini = null;
      status.textContent = 'Hashed word vectors: two sentences only look alike when they share words. Switch to MiniLM to compare meaning.';
    }
    void run();
  });
  [metricSel, kSel].forEach((el) => el.addEventListener('change', () => void run()));
  root.querySelector('[data-em="run"]')!.addEventListener('click', () => void run());
  qIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void run(); } });
  onTheme(draw);
  void run();
  const qs = ['the driver is cold', 'stop an attack at the firewall', 'why did the surgical device fail', 'rain on the windows'];
  let k = 0;
  autoplay(root, 4200, async () => { qIn.value = qs[k++ % qs.length]; await run(); });
}
