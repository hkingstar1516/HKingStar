// A real, deliberately tiny language model: word bigram counts learned from
// the 12 case studies when the page loads. For a word it has never seen in
// first position it backs off to plain word frequency. "." ends a sentence.
export type LM = { vocab: string[]; next: (prev: string) => [string, number][]; id: (w: string) => number; words: number };

export function bigramLM(corpus: string[], size = 800): LM {
  const words = corpus.join(' . ').toLowerCase().replace(/[^a-z0-9.\s-]/g, ' ').replace(/\./g, ' . ').split(/\s+/).filter(Boolean);
  const freq = new Map<string, number>();
  words.forEach((w) => freq.set(w, (freq.get(w) ?? 0) + 1));
  const vocab = [...freq].sort((a, b) => b[1] - a[1]).slice(0, size).map(([w]) => w);
  const index = new Map(vocab.map((w, i) => [w, i]));
  const big = new Map<string, Map<string, number>>();
  for (let i = 1; i < words.length; i++) {
    const a = words[i - 1], b = words[i];
    if (!index.has(a) || !index.has(b) || a === '.') continue;
    const m = big.get(a) ?? big.set(a, new Map()).get(a)!;
    m.set(b, (m.get(b) ?? 0) + 1);
  }
  const total = vocab.reduce((s, w) => s + (w === '.' ? 0 : freq.get(w)!), 0);
  const uni = vocab.filter((w) => w !== '.').slice(0, 60).map((w) => [w, freq.get(w)! / total] as [string, number]);
  const uniSum = uni.reduce((s, [, p]) => s + p, 0);
  const uniN = uni.map(([w, p]) => [w, p / uniSum] as [string, number]);
  const cache = new Map<string, [string, number][]>();
  return {
    vocab,
    words: words.length,
    id: (w) => index.get(w) ?? vocab.length + (w.length * 31) % 97,
    next(prev) {
      const hit = cache.get(prev);
      if (hit) return hit;
      const m = big.get(prev);
      if (!m) return uniN;
      const tot = [...m.values()].reduce((a, b) => a + b, 0);
      const out = [...m].map(([w, c]) => [w, c / tot] as [string, number]).sort((a, b) => b[1] - a[1]);
      cache.set(prev, out);
      return out;
    },
  };
}

/** Temperature, top-k and top-p applied to a probability list (sorted, descending). */
export function shape(dist: [string, number][], temp: number, topk: number, topp: number) {
  let d = dist.map(([w, p]) => [w, Math.pow(p, 1 / Math.max(temp, 0.05))] as [string, number]);
  if (topk > 0) d = d.slice(0, topk);
  let s = d.reduce((a, [, p]) => a + p, 0);
  d = d.map(([w, p]) => [w, p / s]);
  if (topp < 1) {
    let acc = 0;
    const keep: [string, number][] = [];
    for (const x of d) { keep.push(x); acc += x[1]; if (acc >= topp) break; }
    d = keep;
    s = d.reduce((a, [, p]) => a + p, 0);
    d = d.map(([w, p]) => [w, p / s]);
  }
  return d;
}

/** Join word tokens back into readable text. */
export function detok(tokens: string[]) {
  const t = tokens.join(' ').replace(/\s+\./g, '.').replace(/\s+-\s+/g, '-').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
