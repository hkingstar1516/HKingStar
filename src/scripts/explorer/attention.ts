// Attention lab: scaled dot-product attention computed number by number
// (self, causal and cross attention), how MHA, GQA and MQA share key/value
// heads on real model configs, and FlashAttention's tiled online softmax,
// checked against the plain computation. Real maths, random weights.
import { rng, gauss, hash, svg, colors, onTheme, softmax, fmt, bus, autoplay, reduceMotion } from './util';

type Dims = { name: string; layers: number; heads: number; kv: number; hd: number; ctx?: number };
type Mat = number[][];
const DM = 8, DK = 4;
const dot = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const proj = (x: number[], W: Mat) => W[0].map((_, j) => x.reduce((s, xi, i) => s + xi * W[i][j], 0));
const weights = (seed: number, a: number, b: number, s: number): Mat => { const r = rng(seed); return Array.from({ length: a }, () => Array.from({ length: b }, () => gauss(r) * s)); };
const embed = (w: string, pos: number) => { const r = rng(hash(w)); return Array.from({ length: DM }, (_, i) => gauss(r) * 0.9 + 0.5 * (i % 2 ? Math.cos(pos / 10000 ** ((i - 1) / DM)) : Math.sin(pos / 10000 ** (i / DM)))); };
const words = (s: string, max = 8) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean).slice(0, max);
const vec = (v: number[], d = 2) => `[${v.map((x) => fmt(x, d)).join(', ')}]`;

export function initAttention(root: HTMLElement, models: Dims[]) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const modeSel = $('select.at-mode') as HTMLSelectElement;
  const decIn = $('input.at-dec') as HTMLInputElement;
  const encIn = $('input.at-enc') as HTMLInputElement;
  const encWrap = $('.at-enc-wrap') as HTMLElement;
  const qSel = $('select.at-q') as HTMLSelectElement;
  const heat = $('svg.at-heat') as SVGSVGElement;
  const calc = $('.at-calc') as HTMLElement;
  const Wq = weights(31, DM, DK, 0.55), Wk = weights(32, DM, DK, 0.55), Wv = weights(33, DM, DK, 0.55);

  let mode = modeSel.value;
  let qi = 0;
  let A = { qT: [] as string[], kT: [] as string[], Q: [] as Mat, K: [] as Mat, V: [] as Mat, S: [] as Mat, M: [] as boolean[][], P: [] as Mat, O: [] as Mat };

  function compute() {
    const t0 = performance.now();
    const dec = words(decIn.value);
    const qT = dec.length ? dec : ['empty'];
    const enc = words(encIn.value);
    const kT = mode === 'cross' ? (enc.length ? enc : ['empty']) : qT;
    const off = mode === 'cross' ? 100 : 0;
    const Q = qT.map((w, i) => proj(embed(w, i), Wq));
    const K = kT.map((w, i) => proj(embed(w, i + off), Wk));
    const V = kT.map((w, i) => proj(embed(w, i + off), Wv));
    const S = Q.map((q) => K.map((k) => dot(q, k) / Math.sqrt(DK)));
    const M = S.map((row, i) => row.map((_, j) => mode === 'causal' && j > i));
    const P = S.map((row, i) => softmax(row.map((s, j) => (M[i][j] ? -Infinity : s))));
    const O = P.map((p) => V[0].map((_, d) => p.reduce((s, pj, j) => s + pj * V[j][d], 0)));
    A = { qT, kT, Q, K, V, S, M, P, O };
    qi = Math.min(qi, qT.length - 1);
    qSel.replaceChildren(...qT.map((w, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = `${i + 1} · ${w}`; return o; }));
    bus.emit({ source: 'Attention', name: `${mode} attention ${qT.length}×${kT.length}`, status: 'done', ms: performance.now() - t0 });
  }

  function drawHeat() {
    const c = colors();
    const { qT, kT, P, M } = A;
    const cell = 40, L = 96, T = 70;
    const W = L + kT.length * cell + 8, H = T + qT.length * cell + 8;
    heat.setAttribute('viewBox', `0 0 ${W} ${H}`);
    heat.style.maxWidth = `${Math.round(W * 1.25)}px`;
    heat.replaceChildren();
    kT.forEach((w, j) => {
      const x = L + j * cell + cell / 2;
      const t = svg('text', { x, y: T - 8, 'font-size': 11, fill: c.text2, transform: `rotate(-38 ${x} ${T - 8})` }, heat);
      t.textContent = w;
    });
    qT.forEach((w, i) => {
      const t = svg('text', { x: L - 8, y: T + i * cell + cell / 2 + 4, 'text-anchor': 'end', 'font-size': 11, fill: i === qi ? c.accent : c.text2, 'font-weight': i === qi ? 600 : 400 }, heat);
      t.textContent = w;
      kT.forEach((_, j) => {
        const g = svg('g', {}, heat);
        g.style.cursor = 'pointer';
        const x = L + j * cell, y = T + i * cell;
        if (M[i][j]) {
          svg('rect', { x: x + 1, y: y + 1, width: cell - 2, height: cell - 2, rx: 3, fill: c.raised, stroke: c.border, 'stroke-dasharray': '3 3' }, g);
          const m = svg('text', { x: x + cell / 2, y: y + cell / 2 + 4, 'text-anchor': 'middle', 'font-size': 10, fill: c.text3 }, g);
          m.textContent = '−∞';
        } else {
          const p = P[i][j];
          svg('rect', { x: x + 1, y: y + 1, width: cell - 2, height: cell - 2, rx: 3, fill: c.accent, 'fill-opacity': 0.08 + 0.92 * p, stroke: i === qi ? c.accent : 'none' }, g);
          const v = svg('text', { x: x + cell / 2, y: y + cell / 2 + 4, 'text-anchor': 'middle', 'font-size': 10.5, fill: p > 0.55 ? c.bg : c.text, 'font-family': 'var(--font-mono)' }, g);
          v.textContent = p.toFixed(2);
        }
        g.addEventListener('click', () => { qi = i; render(false); });
      });
    });
  }

  function drawCalc() {
    const { qT, kT, Q, K, V, S, M, P, O } = A;
    const i = qi;
    const rows = kT.map((w, j) => `<tr><td>${w}</td><td class="mono">${fmt(dot(Q[i], K[j]), 3)}</td><td class="mono">${fmt(S[i][j], 3)}</td><td class="mono">${M[i][j] ? '−∞' : '·'}</td><td class="mono">${fmt(P[i][j], 3)}</td><td><span class="at-bar" style="--w:${P[i][j]}"></span></td></tr>`).join('');
    const sum = P[i].reduce((a, b) => a + b, 0);
    const why = mode === 'cross'
      ? 'Cross-attention: the query comes from the decoder text, the keys and values come from the encoder text. That is how T5-style models read their input while they write.'
      : mode === 'causal'
        ? 'Causal mask: a word can only look at itself and the words before it, so later keys get −∞ and end up with a weight of 0.'
        : 'Plain self-attention: every word can look at every other word, as in BERT-style encoders.';
    calc.innerHTML = `<p class="label">Working it out for “${qT[i]}”</p>
      <p class="at-f mono">q = x·W_Q = ${vec(Q[i])}</p>
      <table class="kvt"><thead><tr><th scope="col">Key</th><th scope="col">q·k</th><th scope="col">÷ √${DK}</th><th scope="col">Mask</th><th scope="col">softmax</th><th scope="col"><span class="visually-hidden">Weight bar</span></th></tr></thead><tbody>${rows}</tbody></table>
      <p class="at-f mono">Σ weights = ${sum.toFixed(3)}</p>
      <p class="at-f mono">output = Σ weight × v = ${vec(O[i])}</p>
      <p class="muted at-note">${why} Each value vector has ${DK} numbers; the value for “${kT[0]}” is ${vec(V[0], 1)}.</p>`;
  }

  // ---- MHA / GQA / MQA on a real config ----
  const headsSvg = $('svg.at-heads') as SVGSVGElement;
  const kvOut = $('.at-kv') as HTMLElement;
  const modelSel = $('select.at-model') as HTMLSelectElement;
  const shareSel = $('select.at-share') as HTMLSelectElement;
  const ctxSel = $('select.at-ctx') as HTMLSelectElement;
  let pulse = 0;
  function drawHeads() {
    const c = colors();
    const m = models[Number(modelSel.value)];
    const kvH = shareSel.value === 'mha' ? m.heads : shareSel.value === 'mqa' ? 1 : m.kv;
    const grp = m.heads / kvH;
    headsSvg.replaceChildren();
    const W = 560, qy = 30, ky = 118;
    const qx = (i: number) => 14 + (i * (W - 28)) / Math.max(1, m.heads - 1);
    const kx = (g: number) => (kvH === 1 ? W / 2 : 14 + (g * (W - 28)) / Math.max(1, kvH - 1));
    const on = pulse % kvH;
    for (let i = 0; i < m.heads; i++) {
      const g = Math.floor(i / grp);
      svg('line', { x1: qx(i), y1: qy + 6, x2: kx(g), y2: ky - 7, stroke: g === on ? c.accent : c.strong, 'stroke-width': g === on ? 1.6 : 0.8, 'stroke-opacity': g === on ? 1 : 0.6 }, headsSvg);
    }
    for (let i = 0; i < m.heads; i++) svg('circle', { cx: qx(i), cy: qy, r: m.heads > 40 ? 3 : 4.5, fill: Math.floor(i / grp) === on ? c.accent : c.viz[0] }, headsSvg);
    for (let g = 0; g < kvH; g++) svg('rect', { x: kx(g) - 7, y: ky - 7, width: 14, height: 14, rx: 3, fill: g === on ? c.accent : c.viz[2] }, headsSvg);
    const t1 = svg('text', { x: 14, y: 14, 'font-size': 11, fill: c.text2 }, headsSvg);
    t1.textContent = `${m.heads} query heads`;
    const t2 = svg('text', { x: 14, y: 146, 'font-size': 11, fill: c.text2 }, headsSvg);
    t2.textContent = `${kvH} key/value head${kvH > 1 ? 's' : ''} · ${grp} query head${grp > 1 ? 's' : ''} share each one`;
    const ctx = Number(ctxSel.value);
    const per = (hh: number) => 2 * m.layers * hh * m.hd * 2; // bytes per token in BF16
    const gib = (b: number) => (b / 2 ** 30).toFixed(2);
    const cfgName = m.kv === m.heads ? 'MHA' : m.kv === 1 ? 'MQA' : 'GQA';
    const rows: [string, number][] = [['MHA', m.heads], [`As configured (${cfgName})`, m.kv], ['MQA', 1]];
    const max = per(m.heads) * ctx;
    kvOut.innerHTML = `<p class="label">KV cache for one ${ctx.toLocaleString()}-token sequence in BF16 · per token: 2 × ${m.layers} layers × KV heads × ${m.hd} dims × 2 bytes</p>`
      + rows.map(([l, hh]) => `<div class="at-kvrow${hh === kvH ? ' on' : ''}"><span>${l}</span><span class="at-kvbar"><i style="--w:${(per(hh) * ctx) / max}"></i></span><span class="mono">${gib(per(hh) * ctx)} GiB</span></div>`).join('')
      + `<p class="muted at-note">${m.name}’s config has ${m.heads} query heads and ${m.kv} key/value heads${m.ctx ? `, with a ${m.ctx.toLocaleString()}-token limit` : ''}.${m.ctx && ctx > m.ctx ? ' This context is longer than the model supports, so treat it as a what-if.' : ''}</p>`;
  }

  // ---- FlashAttention: tiled online softmax vs the plain computation ----
  const faSvg = $('svg.fa-grid') as SVGSVGElement;
  const faOut = $('.fa-out') as HTMLElement;
  const tSel = $('select.fa-t') as HTMLSelectElement;
  const bSel = $('select.fa-b') as HTMLSelectElement;
  const cBox = $('input.fa-causal') as HTMLInputElement;
  const FD = 8;
  type FA = { T: number; B: number; causal: boolean; Q: Mat; K: Mat; V: Mat; naive: Mat; out: Mat; m: number[]; l: number[]; acc: Mat; tiles: [number, number][]; done: number; skipped: number; running: boolean; reported: boolean };
  let fa: FA;
  function faSetup() {
    const T = Number(tSel.value), B = Number(bSel.value), causal = cBox.checked;
    const r = rng(77 + T + B);
    const R = () => Array.from({ length: T }, () => Array.from({ length: FD }, () => gauss(r)));
    const Q = R(), K = R(), V = R();
    const naive = Q.map((q, i) => {
      const p = softmax(K.map((k, j) => (causal && j > i ? -Infinity : dot(q, k) / Math.sqrt(FD))));
      return V[0].map((_, d) => p.reduce((s, pj, j) => s + pj * V[j][d], 0));
    });
    const n = T / B;
    const tiles: [number, number][] = [];
    let skipped = 0;
    for (let qb = 0; qb < n; qb++) for (let kb = 0; kb < n; kb++) { if (causal && kb > qb) skipped++; else tiles.push([qb, kb]); }
    fa = { T, B, causal, Q, K, V, naive, out: Array.from({ length: T }, () => new Array(FD).fill(0)), m: new Array(T).fill(-Infinity), l: new Array(T).fill(0), acc: Array.from({ length: T }, () => new Array(FD).fill(0)), tiles, done: 0, skipped, running: false, reported: false };
    drawFA();
  }
  function faTile() {
    if (fa.done >= fa.tiles.length) return false;
    const { B, Q, K, V, causal, m, l, acc } = fa;
    const [qb, kb] = fa.tiles[fa.done];
    for (let i = qb * B; i < qb * B + B; i++) {
      const s: number[] = [];
      for (let j = kb * B; j < kb * B + B; j++) s.push(causal && j > i ? -Infinity : dot(Q[i], K[j]) / Math.sqrt(FD));
      const mNew = Math.max(m[i], ...s);
      const scale = Math.exp(m[i] - mNew);
      const p = s.map((x) => Math.exp(x - mNew));
      l[i] = l[i] * scale + p.reduce((a, b) => a + b, 0);
      for (let d = 0; d < FD; d++) acc[i][d] = acc[i][d] * scale + p.reduce((a, pj, jj) => a + pj * V[kb * B + jj][d], 0);
      m[i] = mNew;
    }
    fa.done++;
    const last = causal ? qb : fa.T / B - 1; // a query block is final after its last tile
    if (kb === last) for (let i = qb * B; i < qb * B + B; i++) fa.out[i] = acc[i].map((x) => x / l[i]);
    return true;
  }
  function drawFA() {
    const c = colors();
    const n = fa.T / fa.B, size = 200 / n;
    faSvg.replaceChildren();
    const cur = fa.done > 0 ? fa.tiles[fa.done - 1] : null;
    const finished = fa.done >= fa.tiles.length;
    for (let qb = 0; qb < n; qb++) for (let kb = 0; kb < n; kb++) {
      const skip = fa.causal && kb > qb;
      const idx = fa.tiles.findIndex(([a, b]) => a === qb && b === kb);
      const isDone = idx >= 0 && idx < fa.done;
      const isCur = !finished && cur && cur[0] === qb && cur[1] === kb;
      svg('rect', { x: 10 + kb * size + 1, y: 10 + qb * size + 1, width: size - 2, height: size - 2, rx: 2, fill: skip ? 'none' : isCur ? c.accent : isDone ? c.accentSub : c.raised, stroke: skip ? c.border : isDone || isCur ? c.accent : c.strong, 'stroke-dasharray': skip ? '2 3' : 'none', 'stroke-width': isCur ? 2 : 1 }, faSvg);
    }
    let diff = 0;
    if (finished) for (let i = 0; i < fa.T; i++) for (let d = 0; d < FD; d++) diff = Math.max(diff, Math.abs(fa.out[i][d] - fa.naive[i][d]));
    const row = cur ? cur[0] * fa.B : 0;
    faOut.innerHTML = `<p>Tiles done <strong>${fa.done}</strong> of ${fa.tiles.length}${fa.skipped ? ` · ${fa.skipped} skipped thanks to the mask` : ''}</p>`
      + `<p>Row ${row + 1}: running max m = ${Number.isFinite(fa.m[row]) ? fmt(fa.m[row], 3) : '−∞'}, running sum l = ${fmt(fa.l[row], 3)}</p>`
      + `<p>Scores held at once: ${fa.B} × ${fa.B} = ${(fa.B * fa.B).toLocaleString()}, not ${fa.T} × ${fa.T} = ${(fa.T * fa.T).toLocaleString()}</p>`
      + (finished
        ? `<p class="fa-ok">Biggest difference from plain attention: <strong data-fa-diff>${diff.toExponential(1)}</strong>. Same answer, apart from rounding.</p>`
        : '<p class="muted">Each tile updates m and l, scales what it has so far by e^(m_old − m_new), then adds its own share.</p>');
    if (finished && !fa.reported) { fa.reported = true; bus.emit({ source: 'Attention', name: `FlashAttention · ${fa.T} tokens, ${fa.B}×${fa.B} tiles`, status: 'done', detail: `max diff ${diff.toExponential(1)}` }); }
  }
  async function faRun() {
    if (fa.running) return;
    if (fa.done >= fa.tiles.length) faSetup();
    fa.running = true;
    const run = fa;
    while (run === fa && faTile()) {
      drawFA();
      if (!reduceMotion()) await new Promise((r) => setTimeout(r, Math.max(40, 1600 / run.tiles.length)));
    }
    run.running = false;
    drawFA();
  }

  function render(recompute = true) {
    if (recompute) compute();
    qSel.value = String(qi);
    drawHeat();
    drawCalc();
  }
  modeSel.addEventListener('change', () => { mode = modeSel.value; encWrap.hidden = mode !== 'cross'; render(); });
  decIn.addEventListener('input', () => render());
  encIn.addEventListener('input', () => render());
  qSel.addEventListener('change', () => { qi = Number(qSel.value); render(false); });
  [modelSel, shareSel, ctxSel].forEach((el) => el.addEventListener('change', drawHeads));
  [tSel, bSel, cBox].forEach((el) => el.addEventListener('change', faSetup));
  root.querySelector('[data-fa="run"]')!.addEventListener('click', () => void faRun());
  root.querySelector('[data-fa="step"]')!.addEventListener('click', () => { if (fa.running) return; if (fa.done >= fa.tiles.length) faSetup(); faTile(); drawFA(); });
  onTheme(() => { render(false); drawHeads(); drawFA(); });
  encWrap.hidden = mode !== 'cross';
  render();
  drawHeads();
  faSetup();
  let tick = 0;
  autoplay(root, 1800, () => {
    tick++;
    qi = (qi + 1) % A.qT.length;
    render(false);
    pulse++;
    drawHeads();
    if (tick % 7 === 1) void faRun();
  });
}
