// Neural-network playground: a real multi-layer perceptron trained in the
// browser with full-batch gradient descent and binary cross-entropy.
// Educational simulation — not a production model.
import { rng, gauss, svg, colors, onTheme, fmt, reduceMotion, bus } from './util';

type Act = 'relu' | 'tanh' | 'sigmoid';
const act: Record<Act, (z: number) => number> = {
  relu: (z) => Math.max(0, z),
  tanh: (z) => Math.tanh(z),
  sigmoid: (z) => 1 / (1 + Math.exp(-z)),
};
const dact: Record<Act, (z: number, a: number) => number> = {
  relu: (z) => (z > 0 ? 1 : 0),
  tanh: (_z, a) => 1 - a * a,
  sigmoid: (_z, a) => a * (1 - a),
};

type Pt = { x: number; y: number; c: number };
function dataset(kind: string): Pt[] {
  const r = rng(7);
  const pts: Pt[] = [];
  for (let i = 0; i < 160; i++) {
    if (kind === 'xor') {
      const x = r() * 2 - 1, y = r() * 2 - 1;
      pts.push({ x, y, c: x * y > 0 ? 1 : 0 });
    } else if (kind === 'circle') {
      const x = r() * 2 - 1, y = r() * 2 - 1;
      pts.push({ x, y, c: x * x + y * y < 0.42 ? 1 : 0 });
    } else {
      const c = i % 2, t = (i / 160) * 3.2 + 0.3, a = t * 1.9 + c * Math.PI;
      pts.push({ x: (t / 3.6) * Math.cos(a) + gauss(r) * 0.04, y: (t / 3.6) * Math.sin(a) + gauss(r) * 0.04, c });
    }
  }
  return pts;
}

export function initNN(root: HTMLElement) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const net = $('svg.nn-net') as SVGSVGElement;
  const board = $('canvas.nn-board') as HTMLCanvasElement;
  const lossSvg = $('svg.nn-loss') as SVGSVGElement;
  const info = $('.nn-info') as HTMLElement;
  const layersBox = $('.nn-layers') as HTMLElement;
  const editor = $('.nn-edit') as HTMLElement;
  const phaseEl = $('.nn-phase') as HTMLElement;

  let hidden = [4, 4];
  let activation: Act = 'tanh';
  let lr = 0.3;
  let data = dataset('circle');
  let W: number[][][] = [];
  let B: number[][] = [];
  let losses: number[] = [];
  let epoch = 0;
  let running = false;
  let sel: { kind: 'w' | 'b'; l: number; i: number; j?: number } | null = null;
  // step-by-step state for one sample
  let stepPhase: 'idle' | 'forward' | 'loss' | 'backward' | 'update' = 'idle';
  let stepLayer = 0;
  let sample = 0;
  let trace: { z: number[][]; a: number[][] } | null = null;
  let grads: { dW: number[][][]; dB: number[][] } | null = null;

  const sizes = () => [2, ...hidden, 1];
  function init(seed = 3) {
    const r = rng(seed);
    const s = sizes();
    W = [];
    B = [];
    for (let l = 1; l < s.length; l++) {
      const scale = Math.sqrt(2 / (s[l - 1] + s[l]));
      W.push(Array.from({ length: s[l] }, () => Array.from({ length: s[l - 1] }, () => gauss(r) * scale * 1.6)));
      B.push(Array.from({ length: s[l] }, () => 0));
    }
    losses = [];
    epoch = 0;
    sel = null;
    stepPhase = 'idle';
    trace = null;
    grads = null;
  }
  function forward(x: number, y: number) {
    const a: number[][] = [[x, y]];
    const z: number[][] = [[x, y]];
    for (let l = 0; l < W.length; l++) {
      const out = l === W.length - 1;
      const zl = W[l].map((row, i) => row.reduce((s, w, j) => s + w * a[l][j], B[l][i]));
      z.push(zl);
      a.push(zl.map((v) => (out ? act.sigmoid(v) : act[activation](v))));
    }
    return { z, a };
  }
  const bce = (p: number, y: number) => -(y * Math.log(p + 1e-9) + (1 - y) * Math.log(1 - p + 1e-9));
  function backward(t: { z: number[][]; a: number[][] }, yv: number) {
    const L = W.length;
    const dW = W.map((m) => m.map((r) => r.map(() => 0)));
    const dB = B.map((b) => b.map(() => 0));
    let delta = [t.a[L][0] - yv]; // sigmoid + BCE
    for (let l = L - 1; l >= 0; l--) {
      for (let i = 0; i < delta.length; i++) {
        dB[l][i] += delta[i];
        for (let j = 0; j < t.a[l].length; j++) dW[l][i][j] += delta[i] * t.a[l][j];
      }
      if (l > 0) {
        delta = t.a[l].map((aj, j) => {
          let s = 0;
          for (let i = 0; i < delta.length; i++) s += W[l][i][j] * delta[i];
          return s * dact[activation](t.z[l][j], aj);
        });
      }
    }
    return { dW, dB };
  }
  function epochStep() {
    const n = data.length;
    const accW = W.map((m) => m.map((r) => r.map(() => 0)));
    const accB = B.map((b) => b.map(() => 0));
    let loss = 0;
    for (const p of data) {
      const t = forward(p.x, p.y);
      loss += bce(t.a[t.a.length - 1][0], p.c);
      const g = backward(t, p.c);
      g.dW.forEach((m, l) => m.forEach((r, i) => r.forEach((v, j) => (accW[l][i][j] += v))));
      g.dB.forEach((b, l) => b.forEach((v, i) => (accB[l][i] += v)));
    }
    W.forEach((m, l) => m.forEach((r, i) => r.forEach((_, j) => (r[j] -= (lr * accW[l][i][j]) / n))));
    B.forEach((b, l) => b.forEach((_, i) => (b[i] -= (lr * accB[l][i]) / n)));
    losses.push(loss / n);
    epoch++;
    if (epoch % 25 === 0) bus.emit({ source: 'Neural net', name: `Epoch ${epoch}`, status: 'done', detail: `loss ${fmt(loss / n, 4)}` });
  }
  const accuracy = () => data.filter((p) => (forward(p.x, p.y).a.at(-1)![0] > 0.5 ? 1 : 0) === p.c).length / data.length;

  /* ---------- drawing ---------- */
  function drawNet() {
    const c = colors();
    net.replaceChildren();
    const s = sizes();
    const Wd = 520, Hd = 300, px = 40;
    const pos = s.map((n, l) => Array.from({ length: n }, (_, i) => ({ x: px + (l * (Wd - 2 * px)) / (s.length - 1), y: Hd / 2 + (i - (n - 1) / 2) * Math.min(44, (Hd - 40) / Math.max(n, 1)) })));
    if (trace && trace.a.length !== s.length) trace = null;
    const t = trace ?? forward(data[sample].x, data[sample].y);
    const maxW = Math.max(0.5, ...W.flat(2).map(Math.abs));
    const showGrad = stepPhase === 'backward' || stepPhase === 'update';
    const maxG = grads ? Math.max(1e-6, ...grads.dW.flat(2).map(Math.abs)) : 1;
    W.forEach((m, l) =>
      m.forEach((row, i) =>
        row.forEach((w, j) => {
          const a = pos[l][j], b = pos[l + 1][i];
          const isSel = sel?.kind === 'w' && sel.l === l && sel.i === i && sel.j === j;
          const activeLayer = (stepPhase === 'forward' && l === stepLayer - 1) || (stepPhase === 'backward' && l === stepLayer);
          const g = showGrad && grads ? Math.abs(grads.dW[l][i][j]) / maxG : 0;
          const line = svg('line', {
            x1: a.x, y1: a.y, x2: b.x, y2: b.y,
            stroke: isSel ? c.text : stepPhase === 'backward' && l >= stepLayer ? c.ok : w >= 0 ? c.accent : c.text3,
            'stroke-width': isSel ? 3 : 0.4 + (Math.abs(w) / maxW) * 3.2,
            'stroke-opacity': isSel ? 1 : activeLayer ? 0.95 : showGrad ? 0.2 + g * 0.8 : 0.55,
            class: 'nn-edge',
          }, net);
          line.dataset.l = String(l); line.dataset.i = String(i); line.dataset.j = String(j);
          const tl = svg('title', {}, line); tl.textContent = `w[${l + 1}] ${i}←${j} = ${fmt(w, 3)}`;
        }),
      ),
    );
    pos.forEach((col, l) =>
      col.forEach((p, i) => {
        const av = t.a[l][i];
        const lit = (stepPhase === 'forward' && l <= stepLayer) || stepPhase === 'loss' || stepPhase === 'update' || stepPhase === 'idle';
        const g = svg('g', { class: 'nn-node', transform: `translate(${p.x},${p.y})` }, net);
        g.dataset.l = String(l); g.dataset.i = String(i);
        const intensity = Math.min(1, Math.abs(av));
        svg('circle', { r: 13, fill: c.surface, stroke: sel?.kind === 'b' && sel.l === l - 1 && sel.i === i ? c.text : c.strong, 'stroke-width': 1.2 }, g);
        svg('circle', { r: 13, fill: c.accent, 'fill-opacity': lit ? intensity * 0.85 : 0.05 }, g);
        const tx = svg('text', { 'text-anchor': 'middle', y: 3.5, 'font-size': 9, 'font-family': 'var(--font-mono)', fill: c.text }, g);
        tx.textContent = fmt(av, 2);
        const tl = svg('title', {}, g);
        tl.textContent = l === 0 ? `input x${i + 1} = ${fmt(av, 3)}` : `layer ${l} neuron ${i + 1}: z = ${fmt(t.z[l][i], 3)}, a = ${fmt(av, 3)}, b = ${fmt(B[l - 1][i], 3)}`;
      }),
    );
    const lab = (x: number, s2: string) => { const tt = svg('text', { x, y: Hd - 4, 'text-anchor': 'middle', 'font-size': 9, 'font-family': 'var(--font-mono)', fill: c.text3 }, net); tt.textContent = s2; };
    pos.forEach((col, l) => lab(col[0].x, l === 0 ? 'INPUT' : l === s.length - 1 ? 'OUTPUT σ' : `HIDDEN ${l} · ${activation}`));
  }
  function drawBoard() {
    const c = colors();
    const ctx = board.getContext('2d')!;
    const S = board.width, n = 50, cell = S / n;
    for (let gx = 0; gx < n; gx++)
      for (let gy = 0; gy < n; gy++) {
        const x = (gx + 0.5) / n * 2 - 1, y = 1 - (gy + 0.5) / n * 2;
        const p = forward(x, y).a.at(-1)![0];
        ctx.fillStyle = p > 0.5 ? c.accent : c.muted;
        ctx.globalAlpha = 0.12 + Math.abs(p - 0.5) * 0.7;
        ctx.fillRect(gx * cell, gy * cell, cell + 0.5, cell + 0.5);
      }
    ctx.globalAlpha = 1;
    data.forEach((p, k) => {
      ctx.beginPath();
      ctx.arc(((p.x + 1) / 2) * S, ((1 - p.y) / 2) * S, k === sample && stepPhase !== 'idle' ? 6 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = p.c ? c.accent : c.text2;
      ctx.strokeStyle = c.bg;
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
    });
  }
  function drawLoss() {
    const c = colors();
    lossSvg.replaceChildren();
    const Wd = 300, Hd = 90;
    svg('line', { x1: 0, y1: Hd - 0.5, x2: Wd, y2: Hd - 0.5, stroke: c.border }, lossSvg);
    if (losses.length > 1) {
      const max = Math.max(...losses), min = 0;
      const d = losses.map((v, i) => `${i ? 'L' : 'M'}${(i / (losses.length - 1)) * Wd} ${Hd - ((v - min) / (max - min || 1)) * (Hd - 8)}`).join(' ');
      svg('path', { d, fill: 'none', stroke: c.accent, 'stroke-width': 1.6 }, lossSvg);
    }
  }
  function drawInfo() {
    const last = losses.at(-1);
    info.innerHTML = '';
    const kv = (k: string, v: string) => { const d = document.createElement('div'); d.innerHTML = `<dt class="label">${k}</dt><dd class="mono">${v}</dd>`; info.appendChild(d); };
    kv('Epoch', String(epoch));
    kv('Loss (BCE)', last != null ? fmt(last, 4) : '—');
    kv('Accuracy', `${(accuracy() * 100).toFixed(1)}%`);
    kv('Parameters', String(W.flat(2).length + B.flat().length));
  }
  function drawLayers() {
    layersBox.replaceChildren();
    hidden.forEach((n, l) => {
      const row = document.createElement('div');
      row.className = 'nn-layer';
      row.innerHTML = `<span class="label">Hidden ${l + 1}</span><button type="button" class="mini" data-dec="${l}" aria-label="Fewer neurons in hidden layer ${l + 1}">−</button><span class="mono">${n}</span><button type="button" class="mini" data-inc="${l}" aria-label="More neurons in hidden layer ${l + 1}">+</button>`;
      layersBox.appendChild(row);
    });
  }
  function drawEditor() {
    if (!sel) { editor.hidden = true; return; }
    editor.hidden = false;
    const val = sel.kind === 'w' ? W[sel.l][sel.i][sel.j!] : B[sel.l][sel.i];
    const name = sel.kind === 'w' ? `Weight w[${sel.l + 1}] neuron ${sel.i + 1} ← ${sel.j! + 1}` : `Bias b[${sel.l + 1}] neuron ${sel.i + 1}`;
    editor.querySelector('.ed-name')!.textContent = name;
    const range = editor.querySelector('input') as HTMLInputElement;
    range.value = String(val);
    editor.querySelector('.ed-val')!.textContent = fmt(val, 3);
  }
  function phaseText() {
    const t = trace;
    const p = data[sample];
    const L = W.length;
    if (stepPhase === 'idle') return 'Pick “Forward step” to push one sample through the network, layer by layer.';
    if (stepPhase === 'forward') return stepLayer === 0 ? `Input: x = (${fmt(p.x)}, ${fmt(p.y)}), label y = ${p.c}.` : `Layer ${stepLayer}: z = W·a + b, then a = ${stepLayer === L ? 'σ(z)' : activation + '(z)'} → [${t!.a[stepLayer].map((v) => fmt(v)).join(', ')}]`;
    if (stepPhase === 'loss') { const pr = t!.a[L][0]; return `Prediction p = ${fmt(pr, 3)}. Loss = −[y·log p + (1−y)·log(1−p)] = ${fmt(bce(pr, p.c), 4)}.`; }
    if (stepPhase === 'backward') { const g = grads!; const n2 = Math.sqrt(g.dW[stepLayer].flat().reduce((s, v) => s + v * v, 0)); return `Backprop into layer ${stepLayer + 1}: δ = (Wᵀδ) ⊙ f′(z), ∂L/∂W = δ·aᵀ. ‖∂L/∂W‖ = ${fmt(n2, 4)}.`; }
    return `Update: W ← W − η·∂L/∂W with η = ${lr}. Every weight moved against its gradient.`;
  }
  function render(full = true) {
    root.dispatchEvent(new CustomEvent('nn-state', { detail: { sizes: sizes(), acts: (trace ?? forward(data[sample].x, data[sample].y)).a, W } }));
    drawNet();
    if (full) drawBoard();
    drawLoss();
    drawInfo();
    drawEditor();
    phaseEl.textContent = phaseText();
  }

  /* ---------- controls ----------
     Training runs by itself while the panel is on screen (not under reduced
     motion) and pauses off screen; any manual control takes over. */
  let raf = 0;
  let visible = false;
  let userPaused = reduceMotion();
  const loop = () => {
    for (let k = 0; k < 2; k++) epochStep();
    render(epoch % 6 === 0);
    const converged = (losses.at(-1) ?? 1) < 0.015 || epoch >= 4000;
    if (converged) { stop(); bus.emit({ source: 'Neural net', name: `Converged at epoch ${epoch}`, status: 'done', detail: `loss ${fmt(losses.at(-1) ?? 0, 4)}` }); render(); return; }
    if (running && visible) raf = requestAnimationFrame(loop);
  };
  const trainBtn = $('[data-nn="train"]') as HTMLButtonElement;
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    trainBtn.setAttribute('aria-pressed', 'false');
    trainBtn.textContent = 'Train';
  }
  function start() {
    if (running) return;
    running = true;
    stepPhase = 'idle'; trace = null; grads = null;
    trainBtn.setAttribute('aria-pressed', 'true');
    trainBtn.textContent = 'Pause training';
    raf = requestAnimationFrame(loop);
  }
  const autoResume = () => { if (!userPaused && visible) start(); };
  /** Change the network's shape safely: stop, rebuild weights, then draw. */
  function rebuild(seed?: number) {
    stop();
    init(seed);
    drawLayers();
    render();
    autoResume();
  }
  trainBtn.addEventListener('click', () => { if (running) { userPaused = true; stop(); render(); } else { userPaused = false; start(); } });
  root.querySelector('[data-nn="epoch"]')!.addEventListener('click', () => { userPaused = true; stop(); epochStep(); render(); });
  root.querySelector('[data-nn="reset"]')!.addEventListener('click', () => rebuild(Math.floor(Math.random() * 1e6)));
  root.querySelector('[data-nn="fwd"]')!.addEventListener('click', () => {
    userPaused = true; stop();
    if (stepPhase === 'idle' || stepPhase === 'update') { sample = (sample + 37) % data.length; trace = forward(data[sample].x, data[sample].y); grads = null; stepPhase = 'forward'; stepLayer = 0; }
    else if (stepPhase === 'forward') { if (stepLayer < W.length) stepLayer++; else stepPhase = 'loss'; }
    bus.emit({ source: 'Neural net', name: stepPhase === 'loss' ? 'Loss' : `Forward · layer ${stepLayer}`, status: 'info' });
    render(false);
    drawBoard();
  });
  root.querySelector('[data-nn="bwd"]')!.addEventListener('click', () => {
    userPaused = true; stop();
    if (!trace) { trace = forward(data[sample].x, data[sample].y); }
    if (stepPhase !== 'backward') { grads = backward(trace, data[sample].c); stepPhase = 'backward'; stepLayer = W.length - 1; }
    else if (stepLayer > 0) stepLayer--;
    else {
      grads!.dW.forEach((m, l) => m.forEach((r, i) => r.forEach((v, j) => (W[l][i][j] -= lr * v))));
      grads!.dB.forEach((b, l) => b.forEach((v, i) => (B[l][i] -= lr * v)));
      stepPhase = 'update';
    }
    bus.emit({ source: 'Neural net', name: stepPhase === 'update' ? 'Weight update' : `Backprop · layer ${stepLayer + 1}`, status: 'info' });
    render();
  });
  ($('[data-nn="data"]') as HTMLSelectElement).addEventListener('change', (e) => { data = dataset((e.target as HTMLSelectElement).value); rebuild(); });
  ($('[data-nn="act"]') as HTMLSelectElement).addEventListener('change', (e) => { activation = (e.target as HTMLSelectElement).value as Act; rebuild(); });
  ($('[data-nn="lr"]') as HTMLSelectElement).addEventListener('change', (e) => { lr = Number((e.target as HTMLSelectElement).value); if (!running) autoResume(); });
  root.querySelector('[data-nn="add"]')!.addEventListener('click', () => { if (hidden.length < 4) { hidden.push(3); rebuild(); } });
  root.querySelector('[data-nn="remove"]')!.addEventListener('click', () => { if (hidden.length > 0) { hidden.pop(); rebuild(); } });
  layersBox.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    const l = Number(b.dataset.inc ?? b.dataset.dec);
    hidden[l] = Math.max(1, Math.min(8, hidden[l] + (b.dataset.inc != null ? 1 : -1)));
    rebuild();
  });
  net.addEventListener('click', (e) => {
    const t = e.target as Element;
    const edge = t.closest('.nn-edge') as SVGElement | null;
    const node = t.closest('.nn-node') as SVGElement | null;
    if (edge) sel = { kind: 'w', l: +edge.dataset.l!, i: +edge.dataset.i!, j: +edge.dataset.j! };
    else if (node && +node.dataset.l! > 0) sel = { kind: 'b', l: +node.dataset.l! - 1, i: +node.dataset.i! };
    if (sel) { userPaused = true; stop(); }
    render();
  });
  (editor.querySelector('input') as HTMLInputElement).addEventListener('input', (e) => {
    if (!sel) return;
    const v = Number((e.target as HTMLInputElement).value);
    if (sel.kind === 'w') W[sel.l][sel.i][sel.j!] = v; else B[sel.l][sel.i] = v;
    trace = trace ? forward(data[sample].x, data[sample].y) : null;
    render();
  });
  onTheme(() => render());
  init();
  drawLayers();
  render();
  new IntersectionObserver((es) => es.forEach((x) => {
    visible = x.isIntersecting;
    if (visible) autoResume();
    else if (running) { cancelAnimationFrame(raf); running = false; }
  }), { threshold: 0.25 }).observe(root);
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) { cancelAnimationFrame(raf); running = false; } else if (!document.hidden) autoResume(); });
}
