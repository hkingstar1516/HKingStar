// Training & fine-tuning: the training loop as a moving timeline, a real
// warm-up + cosine learning-rate schedule, a LoRA parameter calculator on
// verified model dimensions, and INT8 / INT4 quantization of actual numbers.
import { rng, gauss, svg, colors, onTheme, bus, reduceMotion } from './util';

type Dims = { name: string; hidden: number; layers: number; heads: number; kv: number; hd: number; inter: number; params: number };

export function initTraining(root: HTMLElement, models: Dims[]) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  // ---- training loop timeline ----
  const loop = Array.from(root.querySelectorAll<HTMLElement>('.tl-stage'));
  let k = 0;
  let timer = 0;
  const tick = () => { loop.forEach((el, i) => el.classList.toggle('on', i === k)); k = (k + 1) % loop.length; };
  if (!reduceMotion()) new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !timer) timer = window.setInterval(tick, 900); else if (!e.isIntersecting) { clearInterval(timer); timer = 0; } })).observe($('.tl-loop'));
  else tick();

  // ---- LR schedule ----
  const lrSvg = $('svg.lr-chart') as SVGSVGElement;
  const get = (n: string) => Number(($(`[data-tr="${n}"]`) as HTMLInputElement).value);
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
  onTheme(() => { drawLR(); drawLoRA(); drawQ(); });
  drawLR();
  drawLoRA();
  drawQ();
}
