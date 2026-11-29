// Small helpers shared by the AI Explorer modules.
export const SVGNS = 'http://www.w3.org/2000/svg';

/** Deterministic PRNG so every demo starts the same way. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent?.appendChild(n);
  return n;
}
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, text?: string, parent?: Element) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  parent?.appendChild(n);
  return n;
}

/** Current theme colours, read from the design tokens. */
export function colors() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return { bg: v('--bg'), surface: v('--surface'), raised: v('--raised'), border: v('--border'), strong: v('--border-strong'), text: v('--text'), text2: v('--text-2'), text3: v('--text-3'), accent: v('--accent'), accentSub: v('--accent-subtle'), ok: v('--ok'), muted: v('--data-muted') };
}
export function onTheme(fn: () => void) {
  new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

export const softmax = (xs: number[], t = 1) => {
  const m = Math.max(...xs.map((x) => x / t));
  const e = xs.map((x) => (Number.isFinite(x) ? Math.exp(x / t - m) : 0));
  const s = e.reduce((a, b) => a + b, 0) || 1;
  return e.map((x) => x / s);
};
export const fmt = (x: number, d = 2) => (Math.abs(x) < 1e-9 ? '0' : x.toFixed(d));
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Event bus: every demo on the page reports real execution events ---------- */
export type ExecEvent = { t: number; source: string; name: string; status: 'start' | 'done' | 'error' | 'info'; ms?: number; detail?: string };
const listeners: ((e: ExecEvent) => void)[] = [];
export const bus = {
  emit(e: Omit<ExecEvent, 't'>) {
    const ev = { ...e, t: Date.now() };
    listeners.forEach((l) => l(ev));
    return ev;
  },
  on(fn: (e: ExecEvent) => void) {
    listeners.push(fn);
  },
};

/* ---------- Text → vectors (educational, real computation) ---------- */
const STOP = new Set('a an the and or of to in on for with by from at as is are was were be been it its this that these those into over under than then so such each per via not no can will just only also which what who how much many does did do project projects my me i you your about'.split(' '));
export function tokenize(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
}
/** Hashed term-frequency vector (feature hashing), L2-normalised. */
export function hashVec(terms: string[], dim = 256, idf?: Map<string, number>) {
  const v = new Float32Array(dim);
  for (const t of terms) {
    const h = hash(t);
    v[h % dim] += ((h >>> 16) & 1 ? 1 : -1) * (idf?.get(t) ?? 1);
  }
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < dim; i++) v[i] /= n;
  return v;
}
export const cosine = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
export const euclid = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
};
/** First two principal components via power iteration. */
export function pca2(vs: Float32Array[]) {
  const d = vs[0].length, n = vs.length;
  const mean = new Float32Array(d);
  vs.forEach((v) => v.forEach((x, i) => (mean[i] += x / n)));
  const X = vs.map((v) => v.map((x, i) => x - mean[i]));
  const comps: Float32Array[] = [];
  for (let c = 0; c < 2; c++) {
    let w = new Float32Array(d).map((_, i) => Math.sin(i * 1.7 + c * 3.1));
    for (let it = 0; it < 60; it++) {
      const nw = new Float32Array(d);
      for (const x of X) {
        let p = 0;
        for (let i = 0; i < d; i++) p += x[i] * w[i];
        for (let i = 0; i < d; i++) nw[i] += p * x[i];
      }
      for (const pc of comps) {
        let p = 0;
        for (let i = 0; i < d; i++) p += nw[i] * pc[i];
        for (let i = 0; i < d; i++) nw[i] -= p * pc[i];
      }
      let nn = 0;
      for (const x of nw) nn += x * x;
      nn = Math.sqrt(nn) || 1;
      w = nw.map((x) => x / nn);
    }
    comps.push(w);
  }
  const project = (v: Float32Array) => comps.map((pc) => { let p = 0; for (let i = 0; i < d; i++) p += (v[i] - mean[i]) * pc[i]; return p; }) as [number, number];
  return { project };
}

/**
 * Run `tick` every `ms` while `root` is on screen and the tab is visible.
 * Stops for good once the person interacts with the panel's controls, so a
 * demo never fights the user. Disabled under reduced motion.
 */
export function autoplay(root: HTMLElement, ms: number, tick: () => void | Promise<void>) {
  if (reduceMotion()) return;
  let visible = false;
  let stopped = false;
  let busy = false;
  let timer = 0;
  const run = async () => {
    if (!visible || stopped || busy || document.hidden) return;
    busy = true;
    try { await tick(); } finally { busy = false; }
  };
  const arm = () => { clearInterval(timer); if (visible && !stopped) timer = window.setInterval(run, ms); };
  new IntersectionObserver((es) => es.forEach((e) => { visible = e.isIntersecting; arm(); }), { threshold: 0.25 }).observe(root);
  const takeOver = (e: Event) => { if ((e.target as Element).closest('button, input, select, a, canvas, svg [role="button"]')) { stopped = true; clearInterval(timer); root.dataset.autoplay = 'off'; } };
  root.addEventListener('pointerdown', takeOver, true);
  root.addEventListener('keydown', takeOver, true);
}
