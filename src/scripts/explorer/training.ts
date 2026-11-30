// Training & fine-tuning: the training loop as a moving timeline, a real
// warm-up + cosine learning-rate schedule, a LoRA parameter calculator on
// verified model dimensions, and INT8 / INT4 quantization of actual numbers.
import { rng, gauss, svg, colors, onTheme, bus, reduceMotion, autoplay } from './util';

type Dims = { name: string; hidden: number; layers: number; heads: number; kv: number; hd: number; inter: number; params: number };

export function initTraining(root: HTMLElement, models: Dims[]) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  // ---- training loop stages: lit by the real training run below ----
  const loop = Array.from(root.querySelectorAll<HTMLElement>('.tl-stage'));
  const lightStage = (i: number) => loop.forEach((el, k) => el.classList.toggle('on', k === i));

  // ---- LR schedule ----
  const lrSvg = $('svg.lr-chart') as SVGSVGElement;
  const get = (n: string) => Number(($(`[data-tr="${n}"]`) as HTMLInputElement).value);
  /** Warm-up then cosine decay, as a 0..1 multiplier of the peak rate. */
  const schedule = (frac: number) => { const w = get('warm') / 100; return frac < w ? frac / Math.max(w, 1e-9) : 0.1 + 0.45 * (1 + Math.cos((Math.PI * (frac - w)) / Math.max(1e-9, 1 - w))); };
  function drawLR() {
    const c = colors();
    const total = get('steps'), warm = Math.round((get('warm') / 100) * total), peak = get('peak') * 1e-4, min = peak * 0.1;
    root.querySelector('[data-k="warm"]')!.textContent = `${warm} steps`;
    root.querySelector('[data-k="peak"]')!.textContent = peak.toExponential(1);
    const lr = (s: number) => (s < warm ? (peak * s) / Math.max(1, warm) : min + 0.5 * (peak - min) * (1 + Math.cos((Math.PI * (s - warm)) / Math.max(1, total - warm))));
    lrSvg.replaceChildren();
    const W = 480, H = 140;
    svg('line', { x1: 0, y1: H, x2: W, y2: H, stroke: c.border }, lrSvg);
    svg('line', { x1: (warm / total) * W, y1: 0, x2: (warm / total) * W, y2: H, stroke: c.strong, 'stroke-dasharray': '3 4' }, lrSvg);
    let d = '';
    for (let i = 0; i <= 120; i++) { const s = (i / 120) * total; d += `${i ? 'L' : 'M'}${(s / total) * W} ${H - (lr(s) / peak) * (H - 10)}`; }
    svg('path', { d, fill: 'none', stroke: c.accent, 'stroke-width': 2 }, lrSvg);
    const t = svg('text', { x: (warm / total) * W + 6, y: 14, 'font-size': 10, fill: c.text3, 'font-family': 'var(--font-mono)' }, lrSvg); t.textContent = 'warm-up ends';
  }
  ['steps', 'warm', 'peak'].forEach((n) => $(`[data-tr="${n}"]`).addEventListener('input', drawLR));

  // ---- LoRA calculator ----
  const loraOut = $('.lora-out') as HTMLElement;
  const loraSvg = $('svg.lora-svg') as SVGSVGElement;
  function drawLoRA() {
    const m = models[Number(($('[data-tr="model"]') as HTMLSelectElement).value)];
    const r = get('rank');
    root.querySelector('[data-k="rank"]')!.textContent = String(r);
    const proj = Array.from(root.querySelectorAll<HTMLInputElement>('[data-proj]:checked')).map((x) => x.dataset.proj!);
    const q = m.heads * m.hd, kv = m.kv * m.hd;
    const shape: Record<string, [number, number]> = { q: [m.hidden, q], k: [m.hidden, kv], v: [m.hidden, kv], o: [q, m.hidden], gate: [m.hidden, m.inter], up: [m.hidden, m.inter], down: [m.inter, m.hidden] };
    const perLayer = proj.reduce((s, p) => s + r * (shape[p][0] + shape[p][1]), 0);
    const total = perLayer * m.layers;
    loraOut.innerHTML = `<p><strong class="mono">${total.toLocaleString()}</strong> trainable LoRA parameters (${proj.join(', ') || 'none'} · rank ${r} · ${m.layers} layers)</p><p class="muted"><span class="mono">${((total / m.params) * 100).toFixed(3)}%</span> of ${m.name}’s ≈${(m.params / 1e9).toFixed(2)} B parameters — the base weights stay frozen. Per projection: params = r × (d_in + d_out).</p>`;
    const c = colors();
    loraSvg.replaceChildren();
    const sq = 120;
    svg('rect', { x: 10, y: 10, width: sq, height: sq, fill: c.raised, stroke: c.strong }, loraSvg);
    const tw = svg('text', { x: 70, y: 74, 'text-anchor': 'middle', 'font-size': 12, fill: c.text2 }, loraSvg); tw.textContent = 'W (frozen)';
    const tt = svg('text', { x: 150, y: 74, 'text-anchor': 'middle', 'font-size': 16, fill: c.text }, loraSvg); tt.textContent = '+';
    const rw = Math.max(3, Math.min(40, r * 0.6));
    svg('rect', { x: 170, y: 10, width: rw, height: sq, fill: c.accentSub, stroke: c.accent }, loraSvg);
    svg('rect', { x: 180 + rw, y: 10, width: sq, height: rw, fill: c.accentSub, stroke: c.accent }, loraSvg);
    const tb = svg('text', { x: 170 + rw / 2, y: sq + 26, 'text-anchor': 'middle', 'font-size': 11, fill: c.accent }, loraSvg); tb.textContent = `B (d×${r})`;
    const ta = svg('text', { x: 180 + rw + sq / 2, y: rw + 26, 'text-anchor': 'middle', 'font-size': 11, fill: c.accent }, loraSvg); ta.textContent = `A (${r}×d)`;
    const tf = svg('text', { x: 10, y: sq + 50, 'font-size': 11, fill: c.text2, 'font-family': 'var(--font-mono)' }, loraSvg); tf.textContent = 'h = W·x + (α/r)·B·A·x · only A and B are trained';
  }
  root.querySelectorAll('[data-proj], [data-tr="rank"], [data-tr="model"]').forEach((el) => el.addEventListener('input', drawLoRA));

  // ---- Quantization ----
  const qSvg = $('svg.q-chart') as SVGSVGElement;
  const qOut = $('.q-out') as HTMLElement;
  const rr = rng(21);
  const w = Array.from({ length: 48 }, () => gauss(rr) * 0.05);
  function drawQ() {
    const bits = Number(($('[data-tr="bits"]') as HTMLSelectElement).value);
    const group = Number(($('[data-tr="group"]') as HTMLSelectElement).value);
    const qmax = 2 ** (bits - 1) - 1;
    const deq: number[] = [];
    const ints: number[] = [];
    for (let s = 0; s < w.length; s += group) {
      const g = w.slice(s, s + group), scale = Math.max(...g.map(Math.abs)) / qmax || 1;
      g.forEach((x) => { const q = Math.max(-qmax - 1, Math.min(qmax, Math.round(x / scale))); ints.push(q); deq.push(q * scale); });
    }
    const mse = w.reduce((s, x, i) => s + (x - deq[i]) ** 2, 0) / w.length;
    const c = colors();
    qSvg.replaceChildren();
    const W = 480, H = 140, bw = W / w.length, max = Math.max(...w.map(Math.abs));
    svg('line', { x1: 0, y1: H / 2, x2: W, y2: H / 2, stroke: c.border }, qSvg);
    w.forEach((x, i) => {
      svg('rect', { x: i * bw + 1, y: x >= 0 ? H / 2 - (x / max) * (H / 2 - 4) : H / 2, width: bw / 2 - 1, height: Math.abs(x / max) * (H / 2 - 4), fill: c.muted }, qSvg);
      const d = deq[i];
      svg('rect', { x: i * bw + bw / 2, y: d >= 0 ? H / 2 - (d / max) * (H / 2 - 4) : H / 2, width: bw / 2 - 1, height: Math.abs(d / max) * (H / 2 - 4), fill: c.accent }, qSvg);
    });
    qOut.innerHTML = `<p class="mono">INT${bits} · group ${group} · first codes [${ints.slice(0, 8).join(', ')}] · MSE ${mse.toExponential(2)}</p>`
      + `<table class="kvt"><thead><tr><th scope="col">Weights only</th>${['FP32', 'BF16', 'INT8', 'INT4'].map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${models.map((m) => `<tr><td>${m.name} (≈${(m.params / 1e9).toFixed(2)} B)</td>${[4, 2, 1, 0.5].map((b) => `<td class="mono">${((m.params * b) / 2 ** 30).toFixed(1)} GiB</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    bus.emit({ source: 'Quantization', name: `INT${bits} g${group}`, status: 'done', detail: `MSE ${mse.toExponential(2)}` });
  }
  ['bits', 'group'].forEach((n) => $(`[data-tr="${n}"]`).addEventListener('input', drawQ));

  // ---- a real training run: train / validation split, three optimisers, best checkpoint ----
  const runSvg = $('svg.trun-chart') as SVGSVGElement;
  const runOut = $('.trun-out') as HTMLElement;
  const H = 16;
  type P = Float64Array; // [W1 (H×2), b1 (H), W2 (H), b2]
  const NP = H * 2 + H + H + 1;
  function moons(n: number, noise: number, seed: number) {
    const r = rng(seed);
    return Array.from({ length: n }, (_, i) => {
      const y = i % 2, t = Math.PI * r();
      const x = y ? [1 - Math.cos(t), 0.5 - Math.sin(t)] : [Math.cos(t), Math.sin(t)];
      return { x: [x[0] + gauss(r) * noise, x[1] + gauss(r) * noise], y };
    });
  }
  function forward(p: P, x: number[]) {
    const h = new Float64Array(H);
    let o = p[NP - 1];
    for (let j = 0; j < H; j++) { h[j] = Math.tanh(p[j * 2] * x[0] + p[j * 2 + 1] * x[1] + p[H * 2 + j]); o += p[H * 3 + j] * h[j]; }
    return { h, y: 1 / (1 + Math.exp(-o)) };
  }
  const bce = (y: number, t: number) => -(t * Math.log(y + 1e-9) + (1 - t) * Math.log(1 - y + 1e-9));
  const lossOf = (p: P, d: { x: number[]; y: number }[]) => d.reduce((s, e) => s + bce(forward(p, e.x).y, e.y), 0) / d.length;
  const accOf = (p: P, d: { x: number[]; y: number }[]) => d.filter((e) => (forward(p, e.x).y > 0.5 ? 1 : 0) === e.y).length / d.length;
  function grad(p: P, batch: { x: number[]; y: number }[]) {
    const g = new Float64Array(NP);
    for (const e of batch) {
      const { h, y } = forward(p, e.x);
      const dO = (y - e.y) / batch.length;
      g[NP - 1] += dO;
      for (let j = 0; j < H; j++) {
        g[H * 3 + j] += dO * h[j];
        const dh = dO * p[H * 3 + j] * (1 - h[j] * h[j]);
        g[j * 2] += dh * e.x[0]; g[j * 2 + 1] += dh * e.x[1]; g[H * 2 + j] += dh;
      }
    }
    return g;
  }
  const OPTS = [
    { name: 'SGD', lr: 0.6, col: 0 },
    { name: 'Momentum (β 0.9)', lr: 0.08, col: 3 },
    { name: 'Adam', lr: 0.03, col: 5 },
  ];
  type Track = { train: number[]; val: number[]; best: number; bestEp: number; bestAcc: number };
  let tracks: Track[] = [];
  let epochsTotal = 120;
  function drawRun() {
    const c = colors();
    runSvg.replaceChildren();
    const W = 900, Hh = 230, L = 38, B = 22;
    const all = tracks.flatMap((t) => [...t.train, ...t.val]);
    const max = Math.max(0.75, ...all);
    const X = (e: number) => L + (e / Math.max(1, epochsTotal - 1)) * (W - L - 8);
    const Y = (v: number) => 8 + (1 - v / max) * (Hh - B - 8);
    [0, max / 2, max].forEach((v) => { svg('line', { x1: L, y1: Y(v), x2: W - 8, y2: Y(v), stroke: c.border }, runSvg); const t = svg('text', { x: L - 4, y: Y(v) + 3, 'text-anchor': 'end', 'font-size': 9.5, fill: c.text3, 'font-family': 'var(--font-mono)' }, runSvg); t.textContent = v.toFixed(2); });
    const xl = svg('text', { x: W - 8, y: Hh - 4, 'text-anchor': 'end', 'font-size': 10, fill: c.text3 }, runSvg); xl.textContent = `epoch (${epochsTotal})`;
    tracks.forEach((t, k) => {
      const col = c.viz[OPTS[k].col];
      const line = (vals: number[]) => vals.map((v, e) => `${e ? 'L' : 'M'}${X(e).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
      if (t.train.length > 1) svg('path', { d: line(t.train), fill: 'none', stroke: col, 'stroke-width': 1.8 }, runSvg);
      if (t.val.length > 1) svg('path', { d: line(t.val), fill: 'none', stroke: col, 'stroke-width': 1.6, 'stroke-dasharray': '5 4' }, runSvg);
      if (t.bestEp >= 0) svg('circle', { cx: X(t.bestEp), cy: Y(t.best), r: 4.5, fill: c.bg, stroke: col, 'stroke-width': 2 }, runSvg);
    });
    runOut.innerHTML = `<div class="trun-legend">${OPTS.map((o) => `<span><i style="background:${c.viz[o.col]}"></i>${o.name} · lr ${o.lr}</span>`).join('')}<span class="muted">solid = training loss · dashed = validation loss · ○ = best checkpoint</span></div>`
      + (tracks.length ? `<table class="kvt"><thead><tr><th scope="col">Optimiser</th><th scope="col">Best validation loss</th><th scope="col">At epoch</th><th scope="col">Validation accuracy there</th><th scope="col">Final training loss</th></tr></thead><tbody>${tracks.map((t, k) => `<tr><td>${OPTS[k].name}</td><td class="mono">${t.bestEp >= 0 ? t.best.toFixed(3) : '—'}</td><td class="mono">${t.bestEp >= 0 ? t.bestEp + 1 : '—'}</td><td class="mono">${t.bestEp >= 0 ? (t.bestAcc * 100).toFixed(0) + '%' : '—'}</td><td class="mono">${t.train.length ? t.train[t.train.length - 1].toFixed(3) : '—'}</td></tr>`).join('')}</tbody></table>` : '');
  }
  let runId = 0;
  async function trainRun() {
    const id = ++runId;
    const noise = Number(($('[data-tr="noise"]') as HTMLSelectElement).value);
    epochsTotal = Number(($('[data-tr="epochs"]') as HTMLSelectElement).value);
    const data = moons(200, noise, 41);
    const train = data.slice(0, 140), val = data.slice(140);
    const r0 = rng(9);
    const init = new Float64Array(NP).map(() => gauss(r0) * 0.6);
    const params = OPTS.map(() => new Float64Array(init));
    const m1 = OPTS.map(() => new Float64Array(NP)), m2 = OPTS.map(() => new Float64Array(NP));
    tracks = OPTS.map(() => ({ train: [], val: [], best: Infinity, bestEp: -1, bestAcc: 0 }));
    const BS = 20, batches = Math.ceil(train.length / BS), totalSteps = epochsTotal * batches;
    let step = 0;
    const t0 = performance.now();
    bus.emit({ source: 'Training', name: `run · ${epochsTotal} epochs × 3 optimisers`, status: 'start' });
    lightStage(0); lightStage(1); lightStage(2);
    const r = rng(5);
    for (let ep = 0; ep < epochsTotal; ep++) {
      const order = train.map((_, i) => i).sort(() => r() - 0.5);
      for (let b = 0; b < batches; b++) {
        const batch = order.slice(b * BS, b * BS + BS).map((i) => train[i]);
        const f = schedule(step / totalSteps);
        step++;
        OPTS.forEach((o, k) => {
          const p = params[k], g = grad(p, batch), lr = o.lr * f;
          if (k === 0) for (let i = 0; i < NP; i++) p[i] -= lr * g[i];
          else if (k === 1) for (let i = 0; i < NP; i++) { m1[k][i] = 0.9 * m1[k][i] + g[i]; p[i] -= lr * m1[k][i]; }
          else for (let i = 0; i < NP; i++) { m1[k][i] = 0.9 * m1[k][i] + 0.1 * g[i]; m2[k][i] = 0.999 * m2[k][i] + 0.001 * g[i] * g[i]; const mh = m1[k][i] / (1 - 0.9 ** step), vh = m2[k][i] / (1 - 0.999 ** step); p[i] -= lr * mh / (Math.sqrt(vh) + 1e-8); }
        });
      }
      OPTS.forEach((_, k) => {
        const tl = lossOf(params[k], train), vl = lossOf(params[k], val);
        const tr = tracks[k];
        tr.train.push(tl); tr.val.push(vl);
        if (vl < tr.best) { tr.best = vl; tr.bestEp = ep; tr.bestAcc = accOf(params[k], val); }
      });
      if (ep % 3 === 0 || ep === epochsTotal - 1) {
        const cycle = [3, 4, 5, 6, 7, 8, 9, 10];
        lightStage(cycle[Math.floor(ep / 3) % cycle.length]);
        drawRun();
        if (!reduceMotion()) await new Promise((res) => setTimeout(res, 16));
        if (id !== runId) return;
      }
    }
    lightStage(11);
    drawRun();
    bus.emit({ source: 'Training', name: 'run finished', status: 'done', ms: performance.now() - t0, detail: tracks.map((t, k) => `${OPTS[k].name} best val ${t.best.toFixed(3)} @${t.bestEp + 1}`).join(' · ') });
  }
  root.querySelector('[data-tr="run"]')!.addEventListener('click', () => void trainRun());
  ['epochs', 'noise'].forEach((n) => $(`[data-tr="${n}"]`).addEventListener('change', () => void trainRun()));
  let started = false;
  new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !started) { started = true; void trainRun(); } }), { threshold: 0.2 }).observe(runSvg);
  autoplay(runSvg.parentElement as HTMLElement, 14000, () => trainRun());
  onTheme(() => { drawLR(); drawLoRA(); drawQ(); drawRun(); });
  drawLR();
  drawLoRA();
  drawQ();
}
