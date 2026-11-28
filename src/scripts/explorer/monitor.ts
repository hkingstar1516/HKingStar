// Execution monitor: a live view of the real events emitted by the demos on
// this page (RAG pipeline, memory pipeline, neural network, transformer).
// No production telemetry is connected to this static site.
import { bus, svg, colors, onTheme, fmt, type ExecEvent } from './util';

export function initMonitor(root: HTMLElement) {
  const stream = root.querySelector('.mon-stream') as HTMLOListElement;
  const spark = root.querySelector('svg.mon-spark') as SVGSVGElement;
  const set = (k: string, v: string) => { const el = root.querySelector(`[data-k="${k}"]`); if (el) el.textContent = v; };
  const events: ExecEvent[] = [];
  const durs: number[] = [];
  let errors = 0, runs = 0;
  function drawSpark() {
    const c = colors();
    spark.replaceChildren();
    if (durs.length < 2) return;
    const d = durs.slice(-60), max = Math.max(...d);
    d.forEach((v, i) => svg('rect', { x: i * 5, y: 40 - (v / max) * 38, width: 3.5, height: (v / max) * 38 + 1, rx: 1, fill: c.accent, 'fill-opacity': 0.8 }, spark));
  }
  bus.on((e) => {
    events.push(e);
    if (e.status === 'done' && e.ms != null) durs.push(e.ms);
    if (e.status === 'error') errors++;
    if (e.status === 'start') runs++;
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
    drawSpark();
  });
  onTheme(drawSpark);
}
