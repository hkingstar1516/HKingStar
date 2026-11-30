// Execution monitor: a live view of the real events emitted by the demos on
// this page. It counts what actually ran, per source, with throughput, error
// rate and a 60-second timeline. No production telemetry is connected to this
// static site, and the panel says so.
import { bus, svg, colors, onTheme, fmt, type ExecEvent } from './util';

export function initMonitor(root: HTMLElement) {
  const stream = root.querySelector('.mon-stream') as HTMLOListElement;
  const spark = root.querySelector('svg.mon-spark') as SVGSVGElement;
  const lanes = root.querySelector('svg.mon-lanes') as SVGSVGElement;
  const srcEl = root.querySelector('.mon-src') as HTMLElement;
  const set = (k: string, v: string) => { const el = root.querySelector(`[data-k="${k}"]`); if (el) el.textContent = v; };
  const events: ExecEvent[] = [];
  const durs: number[] = [];
  const bySrc = new Map<string, { n: number; err: number }>();
  let errors = 0, runs = 0;
  const open = () => (root.querySelector('details') as HTMLDetailsElement).open;

  function drawSpark() {
    const c = colors();
    spark.replaceChildren();
    if (durs.length < 2) return;
    const d = durs.slice(-60), max = Math.max(...d);
    d.forEach((v, i) => svg('rect', { x: i * 5, y: 40 - (v / max) * 38, width: 3.5, height: (v / max) * 38 + 1, rx: 1, fill: c.accent, 'fill-opacity': 0.8 }, spark));
  }
  function drawLanes() {
    const c = colors();
    lanes.replaceChildren();
    const now = Date.now(), span = 60_000;
    const srcs = [...bySrc.keys()].slice(0, 8);
    lanes.setAttribute('viewBox', `0 0 300 ${Math.max(1, srcs.length) * 14 + 14}`);
    srcs.forEach((s, i) => {
      const y = i * 14 + 4;
      const t = svg('text', { x: 0, y: y + 8, 'font-size': 8.5, fill: c.text3 }, lanes);
      t.textContent = s.slice(0, 12);
      svg('line', { x1: 70, y1: y + 5, x2: 300, y2: y + 5, stroke: c.border }, lanes);
      events.filter((e) => e.source === s && now - e.t < span).forEach((e) => svg('rect', { x: 70 + ((span - (now - e.t)) / span) * 228, y: y + 1, width: 2, height: 8, fill: e.status === 'error' ? '#e5484d' : e.status === 'done' ? c.accent : c.text3 }, lanes));
    });
    const ax = svg('text', { x: 300, y: srcs.length * 14 + 12, 'text-anchor': 'end', 'font-size': 8, fill: c.text3 }, lanes);
    ax.textContent = 'last 60 s → now';
  }
  function stats() {
    const now = Date.now();
    const recent = events.filter((e) => now - e.t < 10_000).length;
    set('rate', `${fmt(recent / 10, 1)} / s`);
    set('errrate', events.length ? `${fmt((errors / events.length) * 100, 1)}%` : '0%');
    srcEl.innerHTML = [...bySrc].sort((a, b) => b[1].n - a[1].n).map(([s, v]) => `<li><span>${s}</span><span class="mono">${v.n}${v.err ? ` · ${v.err} err` : ''}</span></li>`).join('');
  }
  bus.on((e) => {
    events.push(e);
    if (events.length > 2000) events.shift();
    if (e.status === 'done' && e.ms != null) durs.push(e.ms);
    if (e.status === 'error') errors++;
    if (e.status === 'start') runs++;
    const s = bySrc.get(e.source) ?? { n: 0, err: 0 };
    s.n++;
    if (e.status === 'error') s.err++;
    bySrc.set(e.source, s);
    const li = document.createElement('li');
    li.className = `ev ev-${e.status}`;
    li.innerHTML = `<span class="mono t">${new Date(e.t).toLocaleTimeString()}</span><span class="src label">${e.source}</span><span class="nm">${e.name}</span><span class="st mono">${e.status}${e.ms != null ? ' · ' + fmt(e.ms, 2) + ' ms' : ''}</span>`;
    if (e.detail) li.title = e.detail;
    stream.prepend(li);
    while (stream.children.length > 40) stream.lastElementChild?.remove();
    set('events', String(events.length));
    set('stages', String(runs));
    set('errors', String(errors));
    set('avg', durs.length ? `${fmt(durs.reduce((a, b) => a + b, 0) / durs.length, 2)} ms` : '—');
    set('updated', new Date(e.t).toLocaleTimeString());
    if (open()) { drawSpark(); stats(); }
  });
  setInterval(() => { if (open() && !document.hidden) { drawLanes(); stats(); } }, 1000);
  root.querySelector('details')!.addEventListener('toggle', () => { if (open()) { drawSpark(); drawLanes(); stats(); } });
  onTheme(() => { drawSpark(); drawLanes(); });
}
