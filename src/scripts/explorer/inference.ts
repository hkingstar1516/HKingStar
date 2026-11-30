// Inference lab: a real decoding loop over the bigram language model trained
// from the case studies. Greedy, sampling (temperature / top-k / top-p) and
// beam search; prefill then decode with a growing KV cache; detokenization;
// static vs continuous batching from real output lengths; and GPU memory for
// real model configs (weights + KV cache).
import { rng, svg, colors, onTheme, fmt, bus, autoplay, sleep } from './util';
import { bigramLM, shape, detok, type LM } from './lm';

type Dims = { name: string; layers: number; heads: number; kv: number; hd: number; params: number; ctx?: number };
type Step = { cands: [string, number][]; pick: string };
type Beam = { toks: string[]; lp: number; done: boolean };

const STAGES = ['Prompt', 'Tokenize', 'Embed', 'Prefill', 'Logits', 'Pick a token', 'Append + cache', 'Detokenize', 'Response'];

export function initInference(root: HTMLElement, corpus: string[], models: Dims[]) {
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const lm: LM = bigramLM(corpus);
  const prompt = $('input.inf-in') as HTMLInputElement;
  const strat = $('select.inf-strat') as HTMLSelectElement;
  const tempIn = $('input.inf-temp') as HTMLInputElement;
  const topkIn = $('input.inf-topk') as HTMLInputElement;
  const toppIn = $('input.inf-topp') as HTMLInputElement;
  const beamSel = $('select.inf-beam') as HTMLSelectElement;
  const maxSel = $('select.inf-max') as HTMLSelectElement;
  const pipe = $('.inf-pipe') as HTMLOListElement;
  const toksEl = $('.inf-toks') as HTMLElement;
  const kvEl = $('.inf-kv') as HTMLElement;
  const outEl = $('.inf-out') as HTMLElement;
  const viz = $('svg.inf-viz') as SVGSVGElement;
  const vizLabel = $('.inf-viz-label') as HTMLElement;
  const sampleOpts = $('.inf-sample') as HTMLElement;
  const beamOpts = $('.inf-beamopt') as HTMLElement;
  const memModel = $('select.gpu-model') as HTMLSelectElement;
  pipe.replaceChildren(...STAGES.map((s, i) => { const li = document.createElement('li'); li.innerHTML = `<span class="mono">${String(i + 1).padStart(2, '0')}</span>${s}`; return li; }));
  const stageEls = Array.from(pipe.children) as HTMLElement[];
  const light = (i: number) => stageEls.forEach((el, k) => { el.classList.toggle('on', k === i); el.classList.toggle('done', k < i); });

  const readOpts = () => {
    const t = Number(tempIn.value), k = Number(topkIn.value), p = Number(toppIn.value);
    root.querySelector('[data-k="itemp"]')!.textContent = t.toFixed(1);
    root.querySelector('[data-k="itopk"]')!.textContent = k ? String(k) : 'off';
    root.querySelector('[data-k="itopp"]')!.textContent = p.toFixed(2);
    sampleOpts.hidden = strat.value !== 'sample';
    beamOpts.hidden = strat.value !== 'beam';
    return { t, k, p };
  };
  const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);

  function decodeSample(start: string[], max: number, seed: number, mode: 'greedy' | 'sample') {
    const { t, k, p } = readOpts();
    const r = rng(seed);
    const toks = [...start];
    const steps: Step[] = [];
    for (let s = 0; s < max; s++) {
      const raw = lm.next(toks[toks.length - 1] ?? '.');
      const cands = mode === 'greedy' ? raw.slice(0, 8) : shape(raw, t, k, p);
      let pick = cands[0][0];
      if (mode === 'sample') { const u = r(); let acc = 0; for (const [w, q] of cands) { acc += q; if (u <= acc) { pick = w; break; } } }
      steps.push({ cands: cands.slice(0, 8), pick });
      toks.push(pick);
      if (pick === '.') break;
    }
    return { toks, steps };
  }

  type Level = { cand: { toks: string[]; lp: number; parent: number; kept: boolean; w: string }[] };
  function beamSearch(start: string[], max: number, width: number) {
    let beams: Beam[] = [{ toks: [...start], lp: 0, done: false }];
    const levels: Level[] = [];
    for (let s = 0; s < max; s++) {
      const cand: Level['cand'] = [];
      beams.forEach((b, bi) => {
        if (b.done) { cand.push({ toks: b.toks, lp: b.lp, parent: bi, kept: false, w: '·' }); return; }
        lm.next(b.toks[b.toks.length - 1] ?? '.').slice(0, width + 1).forEach(([w, q]) => cand.push({ toks: [...b.toks, w], lp: b.lp + Math.log(q), parent: bi, kept: false, w }));
      });
      cand.sort((a, b) => b.lp - a.lp);
      cand.slice(0, width).forEach((c) => (c.kept = true));
      levels.push({ cand: cand.slice(0, width * (width + 1)) });
      beams = cand.slice(0, width).map((c) => ({ toks: c.toks, lp: c.lp, done: c.w === '.' || c.w === '·' }));
      if (beams.every((b) => b.done)) break;
    }
    return { best: beams[0], levels };
  }

  function drawTokens(start: string[], gen: string[], cached: number) {
    toksEl.innerHTML = [...start.map((w) => `<span class="tok"><span class="id">${lm.id(w)}</span>${w}</span>`), ...gen.map((w) => `<span class="tok gen"><span class="id">${lm.id(w)}</span>${w}</span>`)].join('');
    const total = start.length + gen.length;
    const m = models[Number(memModel.value)];
    const per = 2 * m.layers * m.kv * m.hd * 2;
    kvEl.innerHTML = `<div class="kv-cells" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i < cached ? (i < start.length ? 'pf' : 'dc') : ''}"></i>`).join('')}</div>`
      + `<p class="label">KV cache: ${cached} of ${total} positions · prefill wrote ${Math.min(cached, start.length)} in one pass, decode added ${Math.max(0, cached - start.length)}, one per step</p>`
      + `<p class="muted inf-note">At ${m.name}’s size that cache would hold ${cached} × ${(per / 1024).toFixed(0)} KiB = ${((cached * per) / 2 ** 20).toFixed(1)} MiB.</p>`;
  }

  function drawDist(step: Step | undefined) {
    const c = colors();
    viz.setAttribute('viewBox', '0 0 560 196');
    viz.replaceChildren();
    vizLabel.textContent = 'Next-word probabilities at this step · the chosen word is orange';
    if (!step) return;
    const max = step.cands[0]?.[1] ?? 1;
    step.cands.forEach(([w, p], i) => {
      const y = 8 + i * 23;
      const t = svg('text', { x: 110, y: y + 13, 'text-anchor': 'end', 'font-size': 12, fill: c.text2 }, viz);
      t.textContent = w === '.' ? '. (end)' : w;
      svg('rect', { x: 118, y, width: Math.max(2, (p / max) * 380), height: 16, rx: 3, fill: w === step.pick ? c.accent : c.muted }, viz);
      const v = svg('text', { x: 124 + (p / max) * 380, y: y + 13, 'font-size': 11, fill: c.text2, 'font-family': 'var(--font-mono)' }, viz);
      v.textContent = p.toFixed(3);
    });
  }

  function drawBeam(levels: Level[], best: Beam) {
    const c = colors();
    const colW = 100, rowH = 22;
    const rows = Math.max(...levels.map((l) => l.cand.length), 1);
    const W = 20 + levels.length * colW + 20, H = 20 + rows * rowH;
    viz.setAttribute('viewBox', `0 0 ${Math.max(W, 560)} ${H}`);
    viz.replaceChildren();
    vizLabel.textContent = `Beam search, width ${beamSel.value} · bright boxes are kept, faded ones are pruned · the number is the total log-probability so far`;
    const bestAt = best.toks;
    let prevKept: number[] = [];
    levels.forEach((lv, s) => {
      const kept: number[] = [];
      lv.cand.forEach((cd, i) => {
        const x = 20 + s * colW, y = 10 + i * rowH;
        const onPath = cd.kept && cd.toks.every((w, j) => bestAt[j] === w);
        if (s > 0 && prevKept[cd.parent] != null) svg('line', { x1: x - colW + 86, y1: prevKept[cd.parent] + 8, x2: x, y2: y + 8, stroke: onPath ? c.accent : cd.kept ? c.strong : c.border, 'stroke-opacity': cd.kept ? 0.9 : 0.4 }, viz);
        svg('rect', { x, y, width: 86, height: 17, rx: 3, fill: onPath ? c.accentSub : c.raised, stroke: onPath ? c.accent : cd.kept ? c.strong : c.border, opacity: cd.kept ? 1 : 0.45 }, viz);
        const t = svg('text', { x: x + 5, y: y + 12, 'font-size': 10.5, fill: cd.kept ? c.text : c.text3 }, viz);
        t.textContent = `${cd.w.slice(0, 9)} ${fmt(cd.lp, 1)}`;
        if (cd.kept) kept.push(y);
      });
      prevKept = kept;
    });
  }

  let runId = 0;
  async function run(seed = Date.now() % 100000) {
    const id = ++runId;
    const start = words(prompt.value).slice(0, 8);
    if (!start.length) return;
    const max = Number(maxSel.value);
    const t0 = performance.now();
    const alive = () => id === runId;
    bus.emit({ source: 'Inference', name: `generate · ${strat.value}`, status: 'start' });
    light(0); await sleep(180); if (!alive()) return;
    light(1); drawTokens(start, [], 0); await sleep(180); if (!alive()) return;
    light(2); await sleep(160); if (!alive()) return;
    light(3); drawTokens(start, [], start.length); await sleep(260); if (!alive()) return;
    let gen: string[] = [];
    if (strat.value === 'beam') {
      const { best, levels } = beamSearch(start, max, Number(beamSel.value));
      gen = best.toks.slice(start.length).filter((w) => w !== '·');
      for (let s = 1; s <= levels.length; s++) {
        light(4); await sleep(90); light(5); drawBeam(levels.slice(0, s), best); await sleep(120); light(6);
        drawTokens(start, gen.slice(0, s), start.length + Math.min(s, gen.length)); await sleep(120);
        if (!alive()) return;
      }
    } else {
      const { toks, steps } = decodeSample(start, max, seed, strat.value as 'greedy' | 'sample');
      gen = toks.slice(start.length);
      for (let s = 0; s < steps.length; s++) {
        light(4); await sleep(90); light(5); drawDist(steps[s]); await sleep(130); light(6);
        drawTokens(start, gen.slice(0, s + 1), start.length + s + 1); await sleep(110);
        if (!alive()) return;
        bus.emit({ source: 'Inference', name: `decode step ${s + 1}`, status: 'info', detail: steps[s].pick });
      }
    }
    light(7); await sleep(160);
    const text = detok([...start, ...gen]);
    outEl.innerHTML = `<p class="label">Token ids</p><p class="mono inf-ids">${[...start, ...gen].map((w) => lm.id(w)).join(' ')}</p><p class="label">Detokenized response</p><p class="inf-text" data-inf-text>${text}</p>`;
    light(8);
    bus.emit({ source: 'Inference', name: `generate · ${strat.value}`, status: 'done', ms: performance.now() - t0, detail: text });
  }

  // ---- batching: static vs continuous, from real generated lengths ----
  const batchSvg = $('svg.inf-batch') as SVGSVGElement;
  const batchOut = $('.inf-batch-out') as HTMLElement;
  const PROMPTS = ['the agent', 'every request', 'the model', 'memory', 'a local', 'the system', 'each step', 'the report'];
  const SLOTS = 4;
  function schedules() {
    const lens = PROMPTS.map((p, i) => Math.max(2, decodeSample(words(p), 14, 101 + i, 'sample').steps.length));
    const stat: number[][] = Array.from({ length: SLOTS }, () => []);
    for (let b = 0; b < PROMPTS.length; b += SLOTS) {
      const group = lens.slice(b, b + SLOTS);
      const L = Math.max(...group);
      for (let s = 0; s < SLOTS; s++) for (let k = 0; k < L; k++) stat[s].push(k < (group[s] ?? 0) ? b + s : -1);
    }
    const cont: number[][] = Array.from({ length: SLOTS }, () => []);
    const left = [...lens];
    const slot = Array.from({ length: SLOTS }, (_, s) => s);
    let next = SLOTS;
    while (slot.some((r) => r >= 0)) {
      for (let s = 0; s < SLOTS; s++) {
        const r = slot[s];
        cont[s].push(r);
        if (r >= 0 && --left[r] === 0) slot[s] = next < PROMPTS.length ? next++ : -1;
      }
    }
    return { lens, stat, cont };
  }
  let sweep = 999;
  function drawBatch() {
    const c = colors();
    const { lens, stat, cont } = schedules();
    const steps = Math.max(stat[0].length, cont[0].length);
    const cw = Math.min(16, 520 / steps), ch = 14;
    batchSvg.setAttribute('viewBox', `0 0 ${110 + steps * cw + 10} ${2 * (SLOTS * ch + 34) + 8}`);
    batchSvg.replaceChildren();
    const busy = (g: number[][]) => g.flat().filter((x) => x >= 0).length / g.flat().length;
    ([['Static batching', stat], ['Continuous batching', cont]] as [string, number[][]][]).forEach(([name, grid], gi) => {
      const y0 = gi * (SLOTS * ch + 34) + 18;
      const t = svg('text', { x: 0, y: y0 - 6, 'font-size': 11, fill: c.text2 }, batchSvg);
      t.textContent = `${name} · ${grid[0].length} steps · ${(busy(grid) * 100).toFixed(0)}% of slots busy`;
      grid.forEach((row, s) => {
        const lt = svg('text', { x: 0, y: y0 + s * ch + 11, 'font-size': 10, fill: c.text3, 'font-family': 'var(--font-mono)' }, batchSvg);
        lt.textContent = `slot ${s + 1}`;
        row.forEach((r, k) => svg('rect', { x: 110 + k * cw, y: y0 + s * ch, width: cw - 1, height: ch - 2, rx: 2, fill: r < 0 ? 'none' : c.viz[r % c.viz.length], stroke: r < 0 ? c.border : 'none', 'stroke-dasharray': r < 0 ? '2 2' : 'none', opacity: k <= sweep ? 1 : 0.25 }, batchSvg));
      });
    });
    batchOut.innerHTML = `<p class="muted inf-note">Eight requests share four GPU slots. Each output length comes from actually generating that prompt: ${lens.map((l, i) => `R${i + 1} ${l}`).join(', ')} tokens. With static batches, a finished request leaves its slot empty (dashed) until the slowest one in its batch is done. Continuous batching, as in vLLM, drops the next request into a slot the moment it frees up.</p>`;
    return steps;
  }

  // ---- GPU memory from real configs ----
  const memSvg = $('svg.gpu-bar') as SVGSVGElement;
  const memOut = $('.gpu-out') as HTMLElement;
  const GPUS: [string, number][] = [['24 GB · RTX 4090', 24], ['48 GB · L40S', 48], ['80 GB · H100', 80]];
  const sel = (s: string) => Number(($(s) as HTMLSelectElement).value);
  function drawMem() {
    const c = colors();
    const m = models[Number(memModel.value)];
    const wb = sel('select.gpu-w'), kb = sel('select.gpu-kv'), ctx = sel('select.gpu-ctx'), batch = sel('select.gpu-batch');
    const weights = (m.params * wb) / 1e9;
    const kv = (2 * m.layers * m.kv * m.hd * kb * ctx * batch) / 1e9;
    const total = weights + kv;
    const scale = Math.max(total, 80) * 1.08;
    const W = 560, x = (g: number) => 10 + (g / scale) * (W - 20);
    memSvg.replaceChildren();
    svg('rect', { x: 10, y: 30, width: Math.max(1, x(weights) - 10), height: 26, rx: 3, fill: c.viz[0] }, memSvg);
    svg('rect', { x: x(weights), y: 30, width: Math.max(1, x(total) - x(weights)), height: 26, rx: 3, fill: c.accent }, memSvg);
    GPUS.forEach(([l, g]) => {
      svg('line', { x1: x(g), y1: 18, x2: x(g), y2: 68, stroke: total <= g ? c.ok : c.text3, 'stroke-dasharray': '3 3' }, memSvg);
      const t = svg('text', { x: x(g) - 4, y: 82, 'text-anchor': 'end', 'font-size': 10, fill: c.text2 }, memSvg);
      t.textContent = l;
    });
    const tt = svg('text', { x: 10, y: 14, 'font-size': 11, fill: c.text2 }, memSvg);
    tt.textContent = `${total.toFixed(1)} GB = ${weights.toFixed(1)} GB weights (blue) + ${kv.toFixed(1)} GB KV cache (orange)`;
    const fits = GPUS.filter(([, g]) => total <= g).map(([l]) => l.split(' · ')[1]);
    memOut.innerHTML = `<p data-gpu-fit>${fits.length ? `Fits on: ${fits.join(', ')}` : 'Doesn’t fit on one 80 GB card. You’d split it across GPUs, or lower the precision or the context.'}</p>`
      + `<p class="muted inf-note">Weights: ${(m.params / 1e9).toFixed(2)} B params × ${wb} byte${wb === 1 ? '' : 's'}. KV cache: 2 × ${m.layers} layers × ${m.kv} KV heads × ${m.hd} dims × ${kb} byte${kb === 1 ? '' : 's'} × ${ctx.toLocaleString()} tokens × ${batch} sequence${batch > 1 ? 's' : ''}. Activations and framework overhead are left out; vLLM, for example, reserves 90% of GPU memory by default and stores the cache in pages.${m.ctx && ctx > m.ctx ? ` ${m.name} supports ${m.ctx.toLocaleString()} tokens, so this context is a what-if.` : ''}</p>`;
  }

  [tempIn, topkIn, toppIn, strat].forEach((el) => el.addEventListener('input', () => readOpts()));
  root.querySelector('[data-inf="run"]')!.addEventListener('click', () => void run());
  prompt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void run(); } });
  root.querySelectorAll('select.gpu-model, select.gpu-w, select.gpu-kv, select.gpu-ctx, select.gpu-batch').forEach((el) => el.addEventListener('change', drawMem));
  root.querySelector('[data-inf="batch"]')!.addEventListener('click', async () => { const n = drawBatch(); for (sweep = 0; sweep <= n; sweep++) { drawBatch(); await sleep(50); } sweep = 999; });
  onTheme(() => { drawMem(); drawBatch(); });
  readOpts();
  drawMem();
  drawBatch();
  void run(7);
  const rota = ['the agent', 'every request', 'memory', 'the model'];
  const strats = ['greedy', 'sample', 'beam'];
  let k = 0;
  autoplay(root, 6500, async () => {
    k++;
    strat.value = strats[k % 3];
    prompt.value = rota[k % rota.length];
    readOpts();
    await run(k * 13);
  });
}
