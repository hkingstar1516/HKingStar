// Transformer explorer: a 2-layer decoder-only transformer with toy, untrained
// weights, computed exactly (embeddings, sinusoidal positions, Q/K/V, scaled
// dot-product attention with optional causal mask, MHA / GQA / MQA, residuals,
// LayerNorm, GELU feed-forward, logits, temperature / top-k / top-p decoding,
// KV cache). Real math, educational weights — not a real LLM's internals.
import { rng, gauss, hash, svg, colors, onTheme, softmax, fmt, bus, autoplay } from './util';

const D = 16, LAYERS = 2, HEADS = 4, DH = D / HEADS, FF = 32;
const BASE_VOCAB = 'the agent tool memory model token attention layer query key value answer verify plan retrieve context user request system output'.split(' ');
type Mat = number[][];
const mat = (r: () => number, a: number, b: number, s: number): Mat => Array.from({ length: a }, () => Array.from({ length: b }, () => gauss(r) * s));
const mv = (x: number[], M: Mat) => M[0].map((_, j) => x.reduce((s, xi, i) => s + xi * M[i][j], 0));
const add = (a: number[], b: number[]) => a.map((x, i) => x + b[i]);
const ln = (x: number[]) => { const m = x.reduce((a, b) => a + b, 0) / x.length; const v = x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length; return x.map((y) => (y - m) / Math.sqrt(v + 1e-5)); };
const gelu = (x: number) => 0.5 * x * (1 + Math.tanh(0.7978845608 * (x + 0.044715 * x ** 3)));
const pe = (pos: number, i: number) => (i % 2 === 0 ? Math.sin(pos / 10000 ** (i / D)) : Math.cos(pos / 10000 ** ((i - 1) / D)));

const STEPS: [string, string][] = [
  ['Input text', 'Raw text the user typed.'],
  ['Tokenization', 'Text → token ids. This demo splits on words; real LLMs use subword BPE / SentencePiece vocabularies (e.g. 151,936 tokens for Qwen3).'],
  ['Token embeddings', 'Each id looks up a learned vector of size d_model (16 here, 4,096 in Qwen3-8B).'],
  ['Positional encoding', 'Sinusoidal PE(pos, 2i) = sin(pos / 10000^(2i/d)) is added so order matters. Modern LLMs mostly use RoPE.'],
  ['Q, K, V projections', 'q = xW_Q, k = xW_K, v = xW_V for every token and head.'],
  ['Attention scores', 'score = q·kᵀ / √d_head. It says how much each token should look at every other token.'],
  ['Causal mask', 'In a decoder, token t may not see tokens after t: future scores are set to −∞.'],
  ['Softmax', 'Each row of scores turns into probabilities that add up to 1. That is the heatmap.'],
  ['Attention output', 'Weighted sum of value vectors, per head; heads are concatenated and projected by W_O.'],
  ['Multi-head', 'Several heads attend in parallel. GQA shares one K/V among a group of query heads; MQA shares one K/V across all.'],
  ['Residual connection', 'x + Attention(x): the block learns a change to the stream, which keeps gradients healthy.'],
  ['Layer normalization', 'Normalises each vector to zero mean and unit variance (pre-norm in most modern LLMs).'],
  ['Feed-forward network', 'Position-wise MLP d → 4d → d with GELU (SwiGLU in Llama / Qwen).'],
  ['Transformer blocks', 'Attention + FFN, repeated (2 blocks here; 36 in Qwen3-8B, 32 in Llama 3.1 8B).'],
  ['Final normalization', 'One more LayerNorm on the last hidden state.'],
  ['Output projection', 'Hidden state × W_vocab gives one score per vocabulary token.'],
  ['Logits', 'Raw scores, one per word, before softmax turns them into probabilities.'],
  ['Softmax probabilities', 'Temperature, top-k and top-p reshape the distribution before sampling.'],
  ['Next-token & generation', 'Pick a token, append it, repeat. Earlier K/V are cached so each new step only computes the new token.'],
];

export function initTransformer(root: HTMLElement, kvConfigs: { name: string; layers: number; kv: number; hd: number }[], corpus: string[] = []) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const input = $('input.tf-in') as HTMLInputElement;
  const tokEl = $('.tf-tokens') as HTMLElement;
  const heat = $('svg.tf-heat') as SVGSVGElement;
  const peSvg = $('svg.tf-pe') as SVGSVGElement;
  const arcs = $('svg.tf-arcs') as SVGSVGElement;
  const probs = $('svg.tf-probs') as SVGSVGElement;
  const stepEl = $('.tf-step') as HTMLElement;
  const stepsList = $('.tf-steps') as HTMLOListElement;
  const genEl = $('.tf-gen') as HTMLElement;
  const kvEl = $('.tf-kv') as HTMLElement;
  const cellInfo = $('.tf-cell') as HTMLElement;

  const r = rng(11);
  const Wq = Array.from({ length: LAYERS }, () => mat(r, D, D, 0.45));
  const Wk = Array.from({ length: LAYERS }, () => mat(r, D, D, 0.45));
  const Wv = Array.from({ length: LAYERS }, () => mat(r, D, D, 0.45));
  const Wo = Array.from({ length: LAYERS }, () => mat(r, D, D, 0.3));
  const W1 = Array.from({ length: LAYERS }, () => mat(r, D, FF, 0.3));
  const W2 = Array.from({ length: LAYERS }, () => mat(r, FF, D, 0.3));
  // Next-token head: bigram statistics learned here from the case-study text
  // (a real, if tiny, trained language model) plus the toy transformer's output.
  const MAX_T = 16;
  const words = corpus.join(' . ').toLowerCase().replace(/[^a-z0-9.\s-]/g, ' ').split(/\s+/).filter(Boolean);
  const freq = new Map<string, number>();
  words.forEach((w) => freq.set(w, (freq.get(w) ?? 0) + 1));
  const lmVocab = [...freq].sort((a, b) => b[1] - a[1]).slice(0, 600).map(([w]) => w);
  const inV = new Set(lmVocab);
  const big = new Map<string, Map<string, number>>();
  for (let i = 1; i < words.length; i++) { const a = inV.has(words[i - 1]) ? words[i - 1] : '<unk>', b = words[i]; if (!inV.has(b)) continue; const m = big.get(a) ?? big.set(a, new Map()).get(a)!; m.set(b, (m.get(b) ?? 0) + 1); }
  let vocab = lmVocab.length ? [...lmVocab] : [...BASE_VOCAB];
  let Wout: Mat = [];
  const emb = (t: string) => { const rr = rng(hash(t)); return Array.from({ length: D }, () => gauss(rr) * 0.8); };
  const buildVocab = (toks: string[]) => { vocab = [...new Set([...(lmVocab.length ? lmVocab : BASE_VOCAB), ...toks])]; const rr = rng(5); Wout = Array.from({ length: D }, () => vocab.map(() => gauss(rr) * 0.15)); };

  let tokens: string[] = [];
  let kvGroups = HEADS; // MHA=4, GQA=2, MQA=1
  let causal = true;
  let layer = 0, head = 0, qRow = -1;
  let temp = 1, topk = 0, topp = 1, greedy = false;
  let attn: number[][][][] = []; // [layer][head][T][T]
  let logits: number[] = [];
  let step = 0;
  let prefill = 0, decodeSteps = 0;

  function forward() {
    const T = tokens.length;
    let x = tokens.map((t, p) => emb(t).map((v, i) => v + pe(p, i)));
    attn = [];
    for (let l = 0; l < LAYERS; l++) {
      const h = x.map(ln);
      const Q = h.map((v) => mv(v, Wq[l])), K = h.map((v) => mv(v, Wk[l])), V = h.map((v) => mv(v, Wv[l]));
      const heads: number[][][] = [];
      const out = Array.from({ length: T }, () => new Array(D).fill(0));
      for (let hd = 0; hd < HEADS; hd++) {
        const kvh = Math.floor(hd / (HEADS / kvGroups)); // which K/V head this query head uses
        const qs = hd * DH, ks = kvh * DH;
        const A = Q.map((q, i) => softmax(K.map((k, j) => (causal && j > i ? -Infinity : q.slice(qs, qs + DH).reduce((s, qv, c) => s + qv * k[ks + c], 0) / Math.sqrt(DH)))));
        heads.push(A);
        A.forEach((row, i) => row.forEach((w, j) => { for (let c = 0; c < DH; c++) out[i][qs + c] += w * V[j][ks + c]; }));
      }
      attn.push(heads);
      x = x.map((v, i) => add(v, mv(out[i], Wo[l])));
      x = x.map((v) => add(v, mv(mv(ln(v), W1[l]).map(gelu), W2[l])));
    }
    const last = ln(x[T - 1]);
    const nn = mv(last, Wout);
    const prev = tokens[T - 1];
    const row = big.get(inV.has(prev) ? prev : '<unk>');
    const tot = row ? [...row.values()].reduce((a, b) => a + b, 0) : 0;
    logits = vocab.map((w, i) => Math.log(((row?.get(w) ?? 0) + 0.05) / (tot + 0.05 * vocab.length)) + nn[i]);
  }
  function dist() {
    let p = softmax(logits, temp);
    const idx = p.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
    const keep = new Set<number>();
    let cum = 0;
    for (const [v, i] of idx) { if (topk && keep.size >= topk) break; if (cum >= topp && keep.size) break; keep.add(i); cum += v; }
    p = p.map((v, i) => (keep.has(i) ? v : 0));
    const s = p.reduce((a, b) => a + b, 0) || 1;
    return p.map((v) => v / s);
  }

  function drawTokens() {
    tokEl.replaceChildren();
    tokens.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tok' + (i === qRow ? ' on' : '') + (i >= prefill ? ' gen' : ''); b.innerHTML = `<span class="mono id">${vocab.indexOf(t)}</span> ${t}`; b.addEventListener('click', () => { qRow = i; drawAll(); }); tokEl.appendChild(b); });
  }
  function drawHeat() {
    const c = colors();
    heat.replaceChildren();
    const A = attn[layer][head], T = A.length, S = Math.min(28, 300 / T);
    heat.setAttribute('viewBox', `0 0 ${T * S + 60} ${T * S + 60}`);
    A.forEach((row, i) => row.forEach((w, j) => {
      const masked = causal && j > i;
      const rect = svg('rect', { x: 56 + j * S, y: 4 + i * S, width: S - 1, height: S - 1, rx: 2, fill: masked ? c.raised : c.accent, 'fill-opacity': masked ? 1 : 0.08 + w * 0.92, stroke: i === qRow ? c.text : 'none', 'stroke-width': 0.8, class: 'cell' }, heat);
      rect.dataset.i = String(i); rect.dataset.j = String(j);
      const t = svg('title', {}, rect); t.textContent = masked ? `${tokens[i]} → ${tokens[j]}: masked (future)` : `${tokens[i]} → ${tokens[j]}: ${fmt(w, 3)}`;
    }));
    tokens.forEach((t, i) => { const tx = svg('text', { x: 52, y: 4 + i * S + S / 2 + 3, 'text-anchor': 'end', 'font-size': 9, fill: c.text2 }, heat); tx.textContent = t.slice(0, 7); });
    tokens.forEach((t, j) => { const tx = svg('text', { x: 56 + j * S + S / 2, y: T * S + 16, 'text-anchor': 'end', 'font-size': 9, fill: c.text2, transform: `rotate(-50 ${56 + j * S + S / 2} ${T * S + 16})` }, heat); tx.textContent = t.slice(0, 7); });
  }
  function drawArcs() {
    const c = colors();
    arcs.replaceChildren();
    const T = tokens.length, gapX = 560 / Math.max(T, 1);
    const qi = qRow >= 0 ? qRow : T - 1;
    const row = attn[layer][head][qi];
    row.forEach((w, j) => {
      if (w < 0.02) return;
      const x1 = gapX * qi + gapX / 2, x2 = gapX * j + gapX / 2, hgt = Math.min(70, Math.abs(x1 - x2) / 2 + 8);
      svg('path', { d: `M${x1} 80 Q${(x1 + x2) / 2} ${80 - hgt} ${x2} 80`, fill: 'none', stroke: c.accent, 'stroke-width': 0.6 + w * 5, 'stroke-opacity': 0.25 + w * 0.75 }, arcs);
    });
    tokens.forEach((t, j) => { const tx = svg('text', { x: gapX * j + gapX / 2, y: 96, 'text-anchor': 'middle', 'font-size': 11, fill: j === qi ? c.text : c.text2, 'font-weight': j === qi ? 600 : 400 }, arcs); tx.textContent = t; });
  }
  function drawPE() {
    const c = colors();
    peSvg.replaceChildren();
    const T = tokens.length, S = 14;
    peSvg.setAttribute('viewBox', `0 0 ${D * S + 50} ${T * S + 4}`);
    tokens.forEach((_t, p) => {
      const tx = svg('text', { x: 46, y: p * S + 11, 'text-anchor': 'end', 'font-size': 9, fill: c.text2 }, peSvg); tx.textContent = `${p}`;
      for (let i = 0; i < D; i++) { const v = pe(p, i); svg('rect', { x: 50 + i * S, y: p * S, width: S - 1, height: S - 1, fill: v >= 0 ? c.accent : c.text2, 'fill-opacity': Math.abs(v) * 0.9 + 0.05 }, peSvg); }
    });
  }
  function drawProbs() {
    const c = colors();
    probs.replaceChildren();
    const p = dist();
    const top = p.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 8);
    top.forEach(([v, i], k) => {
      const y = k * 22;
      const tx = svg('text', { x: 92, y: y + 14, 'text-anchor': 'end', 'font-size': 11, fill: c.text }, probs); tx.textContent = vocab[i];
      svg('rect', { x: 100, y: y + 4, width: 300, height: 12, rx: 2, fill: c.raised }, probs);
      svg('rect', { x: 100, y: y + 4, width: Math.max(1, v * 300), height: 12, rx: 2, fill: k === 0 ? c.accent : c.muted }, probs);
      const pv = svg('text', { x: 408, y: y + 14, 'font-size': 10, 'font-family': 'var(--font-mono)', fill: c.text2 }, probs); pv.textContent = `${(v * 100).toFixed(1)}%  logit ${fmt(logits[i], 2)}`;
    });
  }
  function drawKV() {
    const T = tokens.length;
    const toy = 2 * LAYERS * kvGroups * DH * T * 2;
    kvEl.innerHTML = `<p><span class="label">KV cache</span> prefill ${prefill} tokens · decode steps ${decodeSteps} · cache holds ${T} positions × ${LAYERS} layers × ${kvGroups} K/V heads → <strong class="mono">${toy.toLocaleString()} bytes</strong> (fp16, this toy)</p>`
      + `<table class="kvt"><thead><tr><th scope="col">Model (verified config)</th><th scope="col">KV cache per token</th><th scope="col">at 8,192 tokens</th></tr></thead><tbody>${kvConfigs.map((m) => { const b = 2 * m.layers * m.kv * m.hd * 2; return `<tr><td>${m.name}</td><td class="mono">${(b / 1024).toFixed(0)} KiB</td><td class="mono">${((b * 8192) / 2 ** 30).toFixed(2)} GiB</td></tr>`; }).join('')}</tbody></table>`;
  }
  function drawSteps() {
    stepsList.replaceChildren();
    STEPS.forEach(([n], i) => { const li = document.createElement('li'); const b = document.createElement('button'); b.type = 'button'; b.className = 'stp' + (i === step ? ' on' : i < step ? ' done' : ''); b.textContent = `${String(i + 1).padStart(2, '0')} ${n}`; b.addEventListener('click', () => { step = i; drawSteps(); }); li.appendChild(b); stepsList.appendChild(li); });
    stepEl.innerHTML = `<p class="label">Stage ${step + 1} / ${STEPS.length}</p><h4>${STEPS[step][0]}</h4><p>${STEPS[step][1]}</p>`;
    root.querySelectorAll<HTMLElement>('[data-stage]').forEach((el) => el.classList.toggle('focus', el.dataset.stage!.split(',').map(Number).includes(step)));
  }
  function drawAll() { drawTokens(); drawHeat(); drawArcs(); drawPE(); drawProbs(); drawKV(); }
  function run(text: string) {
    const t0 = performance.now();
    tokens = text.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 10);
    if (!tokens.length) tokens = ['the', 'agent'];
    buildVocab(tokens);
    prefill = tokens.length; decodeSteps = 0; qRow = -1;
    forward();
    bus.emit({ source: 'Transformer', name: `Prefill ${tokens.length} tokens`, status: 'done', ms: performance.now() - t0 });
    genEl.textContent = tokens.join(' ');
    drawAll();
  }
  function generate() {
    if (tokens.length >= MAX_T) { genEl.innerHTML = tokens.map((t, i) => (i >= prefill ? `<mark>${t}</mark>` : t)).join(' ') + ` <span class="label">· the context window is full (${MAX_T} tokens). Run prefill to start again.</span>`; return; }
    const t0 = performance.now();
    const p = dist();
    let next = 0;
    if (greedy) next = p.indexOf(Math.max(...p));
    else { let u = Math.random(), acc = 0; for (let i = 0; i < p.length; i++) { acc += p[i]; if (u <= acc) { next = i; break; } } }
    tokens.push(vocab[next]);
    decodeSteps++;
    forward();
    bus.emit({ source: 'Transformer', name: `Decode → “${vocab[next]}”`, status: 'done', ms: performance.now() - t0, detail: greedy ? 'greedy' : `T=${temp} top-k=${topk || '∞'} top-p=${topp}` });
    genEl.innerHTML = tokens.map((t, i) => (i >= prefill ? `<mark>${t}</mark>` : t)).join(' ');
    drawAll();
  }

  root.querySelector('[data-tf="run"]')!.addEventListener('click', () => run(input.value));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(input.value); } });
  root.querySelector('[data-tf="gen"]')!.addEventListener('click', generate);
  root.querySelector('[data-tf="prev"]')!.addEventListener('click', () => { step = Math.max(0, step - 1); drawSteps(); });
  root.querySelector('[data-tf="next"]')!.addEventListener('click', () => { step = Math.min(STEPS.length - 1, step + 1); drawSteps(); });
  const sel = (n: string, fn: (v: string) => void) => (root.querySelector(`[data-tf="${n}"]`) as HTMLInputElement | HTMLSelectElement).addEventListener('input', (e) => { fn((e.target as HTMLInputElement).value); });
  sel('layer', (v) => { layer = +v; drawHeat(); drawArcs(); });
  sel('head', (v) => { head = +v; drawHeat(); drawArcs(); });
  sel('kv', (v) => { kvGroups = +v; forward(); drawAll(); });
  sel('causal', () => { causal = (root.querySelector('[data-tf="causal"]') as HTMLInputElement).checked; forward(); drawAll(); });
  sel('temp', (v) => { temp = +v; root.querySelector('[data-k="temp"]')!.textContent = (+v).toFixed(1); drawProbs(); });
  sel('topk', (v) => { topk = +v; root.querySelector('[data-k="topk"]')!.textContent = +v ? v : 'off'; drawProbs(); });
  sel('topp', (v) => { topp = +v; root.querySelector('[data-k="topp"]')!.textContent = (+v).toFixed(2); drawProbs(); });
  sel('greedy', () => { greedy = (root.querySelector('[data-tf="greedy"]') as HTMLInputElement).checked; });
  heat.addEventListener('click', (e) => { const cell = (e.target as Element).closest('.cell') as SVGElement | null; if (!cell) return; qRow = +cell.dataset.i!; const i = qRow, j = +cell.dataset.j!; cellInfo.textContent = `${tokens[i]} attends to ${tokens[j]} with weight ${fmt(attn[layer][head][i][j], 3)} (layer ${layer + 1}, head ${head + 1})`; drawTokens(); drawHeat(); drawArcs(); });
  onTheme(drawAll);
  run(input.value);
  drawSteps();
  let beat = 0;
  autoplay(root, 2400, () => {
    beat++;
    step = (step + 1) % STEPS.length;
    drawSteps();
    if (beat % 2 === 0) { if (tokens.length >= MAX_T) run(input.value); else generate(); }
  });
}
