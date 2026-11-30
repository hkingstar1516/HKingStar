// MCP lab: an agent (MCP client) talks to a real MCP server running in a Web
// Worker. Every arrow in the sequence diagram is a JSON-RPC message that was
// actually sent or received, timed on arrival; the inspector shows the raw
// JSON. Two lifecycles: the 2025-11-25 initialize handshake, and the
// 2026-07-28 stateless style with client info in _meta on every request.
import { svg, colors, onTheme, fmt, bus, autoplay, packet } from './util';

type Doc = { id: string; title: string; text: string; category?: string; status?: string };
type Metric = { project: string; value: string; label: string };
type GNode = { id: string; label: string; type: string };
type GLink = { source: string; target: string };
type Lane = 'user' | 'agent' | 'server' | 'data';
type Kind = 'req' | 'res' | 'err' | 'note' | 'internal';
type Seq = { from: Lane; to: Lane; label: string; kind: Kind; ms?: number };
type RpcRes = { id?: number; result?: { isError?: boolean; tools?: { name: string; title?: string }[]; structuredContent?: Record<string, unknown>; content?: { text: string }[]; protocolVersion?: string; serverInfo?: { name: string; version: string } }; error?: { code: number; message: string } };

const CLIENT = { name: 'explorer-agent', version: '1.0.0' };
const LANES: Record<Lane, number> = { user: 100, agent: 330, server: 570, data: 800 };
const LANE_NAMES: Record<Lane, string> = { user: 'You', agent: 'Agent · MCP client', server: 'MCP server · Web Worker', data: 'Case-study data' };
const EXAMPLES: Record<string, Record<string, unknown>> = { search_projects: { query: 'zero false positives', limit: 2 }, get_metrics: { project: 'ARGUS' }, graph_neighbours: { entity: 'Neo4j' }, get_project: { project: 'VITA' }, not_a_real_tool: { x: 1 } };
const PROJECT_EXAMPLES: Record<string, Record<string, unknown>> = { search_project: { query: 'how does it fail safely', limit: 2 }, get_metrics: {}, list_components: { kind: 'databases' }, explain_step: { step: 1 }, not_a_real_tool: { x: 1 } };
export type ProjectBoot = { id: string; title: string; chunks: { section: string; text: string }[]; metrics: { value: string; label: string }[]; components: Record<'agents' | 'databases' | 'tools' | 'models', { name: string; tech?: string; note?: string }[]>; steps: { actor: string; action: string; detail: string }[] };
type Opts = { project?: ProjectBoot; tasks?: string[] };

export function initMCP(root: HTMLElement, docs: Doc[], metrics: Metric[], graph: { nodes: GNode[]; links: GLink[] }, opts: Opts = {}) {
  const proj = opts.project;
  const names: Record<Lane, string> = proj ? { user: 'You', agent: 'Agent · MCP client', server: `${proj.title} · MCP server`, data: `${proj.title} · case-study data` } : LANE_NAMES;
  const examples = proj ? PROJECT_EXAMPLES : EXAMPLES;
  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const seqSvg = $('svg.mcp-seq') as SVGSVGElement;
  const seqWrap = $('.mcp-seq-wrap') as HTMLElement;
  const logEl = $('ol.mcp-log') as HTMLOListElement;
  const jsonEl = $('pre.mcp-json') as HTMLPreElement;
  const modeSel = $('select.mcp-mode') as HTMLSelectElement;
  const taskIn = $('input.mcp-task') as HTMLInputElement;
  const toolSel = $('select.mcp-tool') as HTMLSelectElement;
  const argsEl = $('textarea.mcp-args') as HTMLTextAreaElement;
  const answerEl = $('.mcp-answer') as HTMLElement;
  const statusEl = $('.mcp-status') as HTMLElement;

  let worker: Worker | null = null;
  let nextId = 1;
  let connected = false;
  let busy = false;
  let session = 0;
  const pending = new Map<number, (m: RpcRes) => void>();
  const seq: Seq[] = [];
  let drawQ: Promise<void> = Promise.resolve();

  // ---------- sequence diagram ----------
  function render(animateLast: boolean) {
    const c = colors();
    const rowH = 34, top = 56;
    const H = top + seq.length * rowH + 24;
    seqSvg.setAttribute('viewBox', `0 0 900 ${H}`);
    seqSvg.replaceChildren();
    (Object.keys(LANES) as Lane[]).forEach((l) => {
      const x = LANES[l];
      svg('rect', { x: x - 92, y: 8, width: 184, height: 28, rx: 6, fill: c.raised, stroke: c.strong }, seqSvg);
      const t = svg('text', { x, y: 26, 'text-anchor': 'middle', 'font-size': 12, fill: c.text }, seqSvg);
      t.textContent = names[l].length > 28 ? `${names[l].slice(0, 26)}…` : names[l];
      svg('line', { x1: x, y1: 36, x2: x, y2: H - 8, stroke: c.border, 'stroke-dasharray': '3 4' }, seqSvg);
    });
    let last: SVGPathElement | null = null;
    seq.forEach((m, i) => {
      const y = top + i * rowH + 14;
      const x1 = LANES[m.from], x2 = LANES[m.to];
      const col = m.kind === 'err' ? '#e5484d' : m.kind === 'res' ? c.ok : m.kind === 'internal' ? c.viz[2] : m.kind === 'note' ? c.text3 : c.text2;
      const dir = Math.sign(x2 - x1);
      const p = svg('path', { d: `M${x1} ${y} L${x2 - dir * 6} ${y}`, stroke: col, 'stroke-width': 1.5, fill: 'none', 'stroke-dasharray': m.kind === 'res' || m.kind === 'err' ? '6 4' : m.kind === 'note' ? '2 3' : 'none' }, seqSvg);
      svg('path', { d: `M${x2} ${y} l${-dir * 8} -4 l0 8 z`, fill: col }, seqSvg);
      const t = svg('text', { x: Math.min(x1, x2) + 8, y: y - 6, 'font-size': 11, fill: c.text, 'font-family': 'var(--font-mono)' }, seqSvg);
      t.textContent = m.label.length > 44 ? `${m.label.slice(0, 42)}…` : m.label;
      if (m.ms != null) {
        const ms = svg('text', { x: Math.max(x1, x2) - 8, y: y + 14, 'text-anchor': 'end', 'font-size': 10, fill: c.text3, 'font-family': 'var(--font-mono)' }, seqSvg);
        ms.textContent = `${fmt(m.ms, 2)} ms`;
      }
      if (i === seq.length - 1) last = p;
    });
    seqWrap.scrollTop = seqWrap.scrollHeight;
    if (animateLast && last) return packet(seqSvg, last, c.accent, 300);
    return Promise.resolve();
  }
  const addSeq = (m: Seq) => {
    const s = session;
    drawQ = drawQ.then(() => { if (s !== session) return; seq.push(m); if (seq.length > 60) seq.shift(); return render(true); });
    return drawQ;
  };

  // ---------- message inspector ----------
  const show = (json: unknown) => (jsonEl.textContent = JSON.stringify(json, null, 2));
  function addLog(dir: 'out' | 'in', json: unknown) {
    const m = json as { id?: number; method?: string; result?: { isError?: boolean }; error?: unknown };
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `mcp-msg ${dir}${m.error || m.result?.isError ? ' bad' : ''}`;
    b.textContent = `${dir === 'out' ? '→' : '←'} ${m.method ?? (m.error ? 'error' : 'result')}${m.id != null ? ` #${m.id}` : ''}`;
    b.addEventListener('click', () => show(json));
    li.append(b);
    logEl.append(li);
    while (logEl.children.length > 40) logEl.firstElementChild?.remove();
    logEl.scrollTop = logEl.scrollHeight;
    show(json);
  }

  // ---------- transport + JSON-RPC ----------
  function boot() {
    if (worker) return worker;
    worker = new Worker(new URL('./mcp-worker.ts', import.meta.url), { type: 'module' });
    // d3-force elsewhere on the page swaps link ids for node objects, so send plain ids
    const lid = (x: unknown) => (typeof x === 'string' ? x : (x as { id: string }).id);
    worker.postMessage({ __boot: { project: proj, docs, metrics, nodes: graph.nodes.map(({ id, label, type }) => ({ id, label, type })), links: graph.links.map((l) => ({ source: lid(l.source), target: lid(l.target) })) } });
    worker.onmessage = (e: MessageEvent) => {
      const m = e.data as RpcRes & { __trace?: string; ms?: number };
      if (m.__trace) { void addSeq({ from: 'server', to: 'data', label: m.__trace, kind: 'internal', ms: m.ms }); return; }
      addLog('in', m);
      const cb = m.id != null ? pending.get(m.id) : undefined;
      if (cb) { pending.delete(m.id!); cb(m); }
    };
    worker.onerror = () => { statusEl.textContent = 'The server worker failed to start in this browser.'; };
    return worker;
  }
  const stateless = () => modeSel.value === 'stateless';
  const withMeta = (params: Record<string, unknown>) => (stateless() ? { ...params, _meta: { 'io.modelcontextprotocol/clientInfo': CLIENT } } : params);
  async function request(method: string, params: Record<string, unknown> = {}, label?: string): Promise<RpcRes> {
    const w = boot();
    const id = nextId++;
    const msg = { jsonrpc: '2.0', id, method, params: withMeta(params) };
    await addSeq({ from: 'agent', to: 'server', label: label ?? `${method} #${id}`, kind: 'req' });
    addLog('out', msg);
    const t0 = performance.now();
    const res = await new Promise<RpcRes>((resolve) => {
      pending.set(id, resolve);
      setTimeout(() => { if (pending.delete(id)) resolve({ id, error: { code: -32000, message: 'No reply within 4 s' } }); }, 4000);
      w.postMessage(msg);
    });
    const ms = performance.now() - t0;
    const bad = !!res.error || !!res.result?.isError;
    const what = res.error ? `error ${res.error.code}` : res.result?.isError ? 'result · isError: true' : method === 'tools/list' ? `${res.result?.tools?.length ?? 0} tools` : method === 'initialize' ? `${res.result?.serverInfo?.name} · ${res.result?.protocolVersion}` : 'result';
    await addSeq({ from: 'server', to: 'agent', label: `${what} #${id}`, kind: bad ? 'err' : 'res', ms });
    bus.emit({ source: 'MCP', name: `${method}${params.name ? ` · ${String(params.name)}` : ''}`, status: bad ? 'error' : 'done', ms, detail: res.error?.message ?? res.result?.content?.[0]?.text?.slice(0, 80) });
    return res;
  }
  async function notify(method: string) {
    const w = boot();
    const msg = { jsonrpc: '2.0', method };
    await addSeq({ from: 'agent', to: 'server', label: `${method} (no reply)`, kind: 'note' });
    addLog('out', msg);
    w.postMessage(msg);
  }

  async function connect() {
    if (connected) return;
    if (!stateless()) {
      const init = await request('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: CLIENT });
      if (init.error) return;
      await notify('notifications/initialized');
    }
    const list = await request('tools/list');
    const tools = list.result?.tools ?? [];
    toolSel.replaceChildren(...tools.map((t) => new Option(`${t.name}${t.title ? ` · ${t.title}` : ''}`, t.name)), new Option('not_a_real_tool · shows a protocol error', 'not_a_real_tool'));
    argsEl.value = JSON.stringify(examples[toolSel.value] ?? {});
    connected = true;
    statusEl.textContent = stateless() ? 'Stateless: no handshake. Every request carries the client’s info in _meta.' : `Connected with the 2025-11-25 handshake · ${tools.length} tools found.`;
  }

  function reset() {
    session++;
    worker?.terminate();
    worker = null;
    connected = false;
    busy = false;
    nextId = 1;
    pending.clear();
    seq.length = 0;
    logEl.replaceChildren();
    jsonEl.textContent = '';
    answerEl.textContent = '';
    statusEl.textContent = 'Not connected yet.';
    toolSel.replaceChildren(new Option('Connect first', ''));
    drawQ = Promise.resolve();
    void render(false);
  }

  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  async function runTask(task: string) {
    if (busy || !task.trim()) return;
    busy = true;
    const T0 = performance.now();
    try {
      await addSeq({ from: 'user', to: 'agent', label: `“${task}”`, kind: 'req' });
      await connect();
      if (proj) {
        const answer = await projectPlan(task);
        await addSeq({ from: 'agent', to: 'user', label: 'answer, built from the tool results', kind: 'res', ms: performance.now() - T0 });
        answerEl.textContent = answer;
        return;
      }
      const low = task.toLowerCase();
      const ent = graph.nodes.filter((n) => ['database', 'tool', 'tech', 'model'].includes(n.type) && n.label.length > 2).find((n) => new RegExp(`(^|[^a-z0-9])${esc(n.label.toLowerCase())}([^a-z0-9]|$)`).test(low));
      let projects: string[] = [];
      if (ent) {
        const r = await request('tools/call', { name: 'graph_neighbours', arguments: { entity: ent.label } }, `tools/call graph_neighbours("${ent.label}")`);
        projects = ((r.result?.structuredContent?.projects as string[]) ?? []).slice(0, 2);
      } else {
        const r = await request('tools/call', { name: 'search_projects', arguments: { query: task, limit: 2 } }, 'tools/call search_projects(…)');
        projects = ((r.result?.structuredContent?.results as { title: string }[]) ?? []).map((x) => x.title);
      }
      const lines: string[] = [];
      for (const p of projects) {
        const r = await request('tools/call', { name: 'get_metrics', arguments: { project: p } }, `tools/call get_metrics("${p}")`);
        const ms = (r.result?.structuredContent?.metrics as { value: string; label: string }[]) ?? [];
        lines.push(`${p}: ${ms.length ? ms.slice(0, 2).map((m) => `${m.value} ${m.label}`).join('; ') : 'no measured results recorded'}`);
      }
      const answer = projects.length ? `${ent ? `${ent.label} is used by ${projects.join(' and ')}.` : `Closest matches: ${projects.join(' and ')}.`}\n${lines.join('\n')}` : 'None of the tools found anything for that.';
      await addSeq({ from: 'agent', to: 'user', label: 'answer, built from the tool results', kind: 'res', ms: performance.now() - T0 });
      answerEl.textContent = answer;
    } finally { busy = false; }
  }

  /** Rule-based tool choice for one project: no LLM, so the plan is visible and repeatable. */
  async function projectPlan(task: string) {
    const low = task.toLowerCase();
    const call = (name: string, args: Record<string, unknown>, label: string) => request('tools/call', { name, arguments: args }, label);
    const text = (r: RpcRes) => r.result?.content?.map((x) => x.text).join('\n') ?? r.error?.message ?? '';
    const parts: string[] = [];
    const kinds: [RegExp, string][] = [[/database|store|data|storage|db\b/, 'databases'], [/agent/, 'agents'], [/tool|mcp|server/, 'tools'], [/model|llm|gpu/, 'models']];
    for (const [re, kind] of kinds) if (re.test(low) && parts.length < 2) parts.push(`${kind[0].toUpperCase()}${kind.slice(1)}:\n${text(await call('list_components', { kind }, `tools/call list_components("${kind}")`))}`);
    if (/result|measure|achiev|metric|fast|accura|how much|how well|numbers?/.test(low)) parts.push(`Results:\n${text(await call('get_metrics', {}, 'tools/call get_metrics()'))}`);
    if (/step|flow|how does|walk|request/.test(low) && proj!.steps.length) {
      const r1 = await call('explain_step', { step: 1 }, 'tools/call explain_step(1)');
      const r2 = await call('explain_step', { step: Math.min(2, proj!.steps.length) }, `tools/call explain_step(${Math.min(2, proj!.steps.length)})`);
      parts.push(`How it starts:\n${text(r1)}\n${text(r2)}`);
    }
    if (!parts.length) parts.push(text(await call('search_project', { query: task, limit: 2 }, 'tools/call search_project(…)')));
    return parts.join('\n\n');
  }

  async function manualCall() {
    if (busy) return;
    busy = true;
    try {
      await connect();
      let args: unknown;
      try { args = JSON.parse(argsEl.value || '{}'); } catch { statusEl.textContent = 'Those arguments aren’t valid JSON, so nothing was sent.'; return; }
      const r = await request('tools/call', { name: toolSel.value, arguments: args }, `tools/call ${toolSel.value}`);
      answerEl.textContent = r.error ? `Protocol error ${r.error.code}: ${r.error.message}` : `${r.result?.isError ? 'Tool error (isError: true): ' : ''}${r.result?.content?.map((x) => x.text).join('\n') ?? ''}`;
    } finally { busy = false; }
  }

  root.querySelector('[data-mcp="connect"]')!.addEventListener('click', () => void connect());
  root.querySelector('[data-mcp="task"]')!.addEventListener('click', () => void runTask(taskIn.value));
  root.querySelector('[data-mcp="call"]')!.addEventListener('click', () => void manualCall());
  root.querySelector('[data-mcp="reset"]')!.addEventListener('click', reset);
  taskIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void runTask(taskIn.value); } });
  toolSel.addEventListener('change', () => (argsEl.value = JSON.stringify(examples[toolSel.value] ?? {})));
  modeSel.addEventListener('change', reset);
  onTheme(() => void render(false));
  reset();
  const tasks = opts.tasks ?? ['Which projects use Neo4j, and what did they achieve?', 'What did the medical device log project measure?', 'Find projects about memory for agents', 'Which projects use Qdrant?'];
  root.closest('dialog')?.addEventListener('close', reset);
  let k = 0;
  let first = true;
  new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && first) { first = false; taskIn.value = tasks[k++ % tasks.length]; void runTask(taskIn.value); } }), { threshold: 0.2 }).observe(seqWrap);
  autoplay(root, 9000, async () => {
    if (seq.length > 40) reset();
    taskIn.value = tasks[k++ % tasks.length];
    await runTask(taskIn.value);
  });
}
