/// <reference lib="webworker" />
// A real MCP server, running in a Web Worker. It speaks JSON-RPC 2.0 and the
// Model Context Protocol tool methods (initialize, notifications/initialized,
// ping, tools/list, tools/call) over postMessage instead of stdio or HTTP.
// Its tools read this site's case-study data. A separate, non-MCP "trace"
// message reports what each tool did inside the server, for the diagram.

type Doc = { id: string; title: string; text: string; category?: string; status?: string };
type Metric = { project: string; value: string; label: string };
type GNode = { id: string; label: string; type: string };
type GLink = { source: string; target: string };
type Msg = { jsonrpc?: string; id?: number | string; method?: string; params?: Record<string, unknown> };

const SUPPORTED = ['2025-11-25', '2025-06-18'];
const SERVER = { name: 'portfolio-tools', title: 'Portfolio tools', version: '1.0.0' };
let docs: Doc[] = [], metrics: Metric[] = [], nodes: GNode[] = [], links: GLink[] = [];
type Comp = { name: string; tech?: string; note?: string };
type Project = { id: string; title: string; chunks: { section: string; text: string }[]; metrics: { value: string; label: string }[]; components: Record<'agents' | 'databases' | 'tools' | 'models', Comp[]>; steps: { actor: string; action: string; detail: string }[] };
let project: Project | null = null;

type Prop = { type: string; description?: string; minimum?: number; maximum?: number; enum?: string[] };
type Tool = { name: string; title: string; description: string; inputSchema: { type: 'object'; properties: Record<string, Prop>; required: string[] }; annotations?: Record<string, boolean> };
const GLOBAL_TOOLS: Tool[] = [
  { name: 'search_projects', title: 'Search projects', description: 'Keyword search over the 13 case studies. Returns the best matching projects with a score.', inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What to look for' }, limit: { type: 'integer', minimum: 1, maximum: 12, description: 'How many results (default 3)' } }, required: ['query'] }, annotations: { readOnlyHint: true } },
  { name: 'get_metrics', title: 'Get measured results', description: 'The measured results recorded for one project.', inputSchema: { type: 'object', properties: { project: { type: 'string', description: 'Project id or name, e.g. ARGUS' } }, required: ['project'] }, annotations: { readOnlyHint: true } },
  { name: 'graph_neighbours', title: 'Graph neighbours', description: 'Projects connected to a technology, database, tool or model in the knowledge graph.', inputSchema: { type: 'object', properties: { entity: { type: 'string', description: 'For example Neo4j, LangGraph or Qdrant' } }, required: ['entity'] }, annotations: { readOnlyHint: true } },
  { name: 'get_project', title: 'Get project', description: 'Title, category, status and summary for one project.', inputSchema: { type: 'object', properties: { project: { type: 'string', description: 'Project id or name' } }, required: ['project'] }, annotations: { readOnlyHint: true } },
];

let TOOLS: Tool[] = GLOBAL_TOOLS;
const projectTools = (p: Project): Tool[] => [
  { name: 'search_project', title: 'Search this project', description: `Keyword search inside the ${p.title} case study. Returns the best matching passages.`, inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What to look for' }, limit: { type: 'integer', minimum: 1, maximum: 5, description: 'How many passages (default 2)' } }, required: ['query'] }, annotations: { readOnlyHint: true } },
  { name: 'get_metrics', title: 'Get measured results', description: `The results recorded for ${p.title}.`, inputSchema: { type: 'object', properties: {}, required: [] }, annotations: { readOnlyHint: true } },
  { name: 'list_components', title: 'List components', description: `The agents, databases, tools or models in ${p.title}’s design.`, inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['agents', 'databases', 'tools', 'models'], description: 'Which part of the design' } }, required: ['kind'] }, annotations: { readOnlyHint: true } },
  ...(p.steps.length ? [{ name: 'explain_step', title: 'Explain a step', description: `One step of how a request flows through ${p.title}.`, inputSchema: { type: 'object' as const, properties: { step: { type: 'integer', minimum: 1, maximum: p.steps.length, description: `Step number, 1 to ${p.steps.length}` } }, required: ['step'] }, annotations: { readOnlyHint: true } }] : []),
];
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
const reply = (id: Msg['id'], result: unknown) => post({ jsonrpc: '2.0', id, result });
const fail = (id: Msg['id'] | null, code: number, message: string) => post({ jsonrpc: '2.0', id, error: { code, message } });
const trace = (what: string, ms: number) => post({ __trace: what, ms });
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
const findProject = (q: string) => { const k = q.toLowerCase(); return docs.find((d) => d.id === k || d.title.toLowerCase() === k) ?? docs.find((d) => d.title.toLowerCase().includes(k) || d.id.includes(k)); };

function validate(schema: Tool['inputSchema'], args: Record<string, unknown>) {
  const errs: string[] = [];
  for (const r of schema.required) if (args[r] == null || args[r] === '') errs.push(`“${r}” is required`);
  for (const [k, v] of Object.entries(args)) {
    const p = schema.properties[k];
    if (!p) { errs.push(`unknown argument “${k}”`); continue; }
    if (p.type === 'string' && typeof v !== 'string') errs.push(`“${k}” must be a string`);
    if (p.enum && !p.enum.includes(String(v))) errs.push(`“${k}” must be one of ${p.enum.join(', ')}`);
    if (p.type === 'integer' && (!Number.isInteger(v) || (p.minimum != null && (v as number) < p.minimum) || (p.maximum != null && (v as number) > p.maximum))) errs.push(`“${k}” must be a whole number from ${p.minimum} to ${p.maximum}`);
  }
  return errs;
}

function runProject(p: Project, name: string, a: Record<string, unknown>): { text: string; data: unknown } | { error: string } {
  const t0 = performance.now();
  if (name === 'search_project') {
    const q = words(String(a.query));
    const hits = p.chunks.map((c) => { const t = words(c.text); return { c, score: q.reduce((s, w) => s + t.filter((x) => x === w || x.startsWith(w.slice(0, 5))).length, 0) / Math.sqrt(t.length || 1) }; }).filter((x) => x.score > 0).sort((x, y) => y.score - x.score).slice(0, Number(a.limit ?? 2));
    trace(`searched ${p.chunks.length} passages for ${q.length} words`, performance.now() - t0);
    return { text: hits.length ? hits.map((h) => `[${h.c.section}] ${h.c.text}`).join('\n') : 'Nothing in this case study matches that.', data: { passages: hits.map((h) => ({ section: h.c.section, text: h.c.text, score: Number(h.score.toFixed(3)) })) } };
  }
  if (name === 'get_metrics') {
    trace(`read ${p.metrics.length} metric rows`, performance.now() - t0);
    return { text: p.metrics.length ? p.metrics.map((m) => `${m.value} ${m.label}`).join('\n') : 'No measured results: this one is a design.', data: { metrics: p.metrics } };
  }
  if (name === 'list_components') {
    const kind = String(a.kind) as keyof Project['components'];
    const items = p.components[kind] ?? [];
    trace(`read ${items.length} ${kind} from the design`, performance.now() - t0);
    return { text: items.length ? items.map((i) => `${i.name}${i.tech ? ` (${i.tech})` : ''}${i.note ? `: ${i.note}` : ''}`).join('\n') : `The design doesn’t list any ${kind}.`, data: { kind, items } };
  }
  if (name === 'explain_step') {
    const st = p.steps[Number(a.step) - 1];
    trace(`read walkthrough step ${a.step}`, performance.now() - t0);
    return { text: `${a.step}. ${st.actor} · ${st.action}: ${st.detail}`, data: st };
  }
  return { error: `No handler for ${name}` };
}

function run(name: string, a: Record<string, unknown>): { text: string; data: unknown } | { error: string } {
  if (project) return runProject(project, name, a);
  const t0 = performance.now();
  if (name === 'search_projects') {
    const q = words(String(a.query));
    const scored = docs.map((d) => { const t = words(`${d.title} ${d.text}`); return { d, score: q.reduce((s, w) => s + t.filter((x) => x === w).length, 0) / Math.sqrt(t.length) }; }).filter((x) => x.score > 0).sort((x, y) => y.score - x.score).slice(0, Number(a.limit ?? 3));
    trace(`scanned ${docs.length} case studies for ${q.length} words`, performance.now() - t0);
    const results = scored.map((x) => ({ id: x.d.id, title: x.d.title, score: Number(x.score.toFixed(3)) }));
    return { text: results.length ? results.map((r) => `${r.title} (${r.score})`).join('\n') : 'No matching projects.', data: { results } };
  }
  if (name === 'get_metrics' || name === 'get_project') {
    const p = findProject(String(a.project));
    if (!p) return { error: `No project called “${a.project}”. Try search_projects first.` };
    if (name === 'get_project') {
      trace(`read project record ${p.id}`, performance.now() - t0);
      return { text: `${p.title} · ${p.category} · ${p.status}\n${p.text.slice(0, 220)}…`, data: { id: p.id, title: p.title, category: p.category, status: p.status } };
    }
    const m = metrics.filter((x) => x.project === p.title);
    trace(`read ${m.length} metric rows for ${p.title}`, performance.now() - t0);
    return { text: m.length ? m.map((x) => `${x.value} ${x.label}`).join('\n') : `No measured results recorded for ${p.title}.`, data: { project: p.title, metrics: m.map(({ value, label }) => ({ value, label })) } };
  }
  if (name === 'graph_neighbours') {
    const k = String(a.entity).toLowerCase();
    const pick = (n: GNode) => n.type !== 'project' && n.type !== 'agent';
    const node = nodes.find((n) => pick(n) && n.label.toLowerCase() === k) ?? nodes.find((n) => pick(n) && n.label.toLowerCase().includes(k));
    if (!node) return { error: `“${a.entity}” isn’t in the knowledge graph.` };
    const ps = links.filter((l) => l.source === node.id || l.target === node.id).map((l) => (l.source === node.id ? l.target : l.source)).filter((id) => id.startsWith('p:')).map((id) => nodes.find((n) => n.id === id)?.label ?? id);
    trace(`walked ${node.label}: ${ps.length} project edges`, performance.now() - t0);
    return { text: `${node.label} (${node.type}) is used by: ${ps.join(', ') || 'no projects'}`, data: { entity: node.label, type: node.type, projects: ps } };
  }
  return { error: `No handler for ${name}` };
}

self.onmessage = (e: MessageEvent) => {
  const m = e.data as Msg & { __boot?: { docs: Doc[]; metrics: Metric[]; nodes: GNode[]; links: GLink[]; project?: Project } };
  if (m.__boot) {
    ({ docs, metrics, nodes, links } = m.__boot);
    project = m.__boot.project ?? null;
    if (project) { TOOLS = projectTools(project); SERVER.name = `${project.id}-tools`; SERVER.title = `${project.title} tools`; }
    return;
  }
  if (m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fail(m.id ?? null, -32600, 'Invalid Request');
  if (m.id === undefined) return; // a notification, e.g. notifications/initialized: no response
  const p = m.params ?? {};
  switch (m.method) {
    case 'initialize': {
      const asked = String(p.protocolVersion ?? '');
      return reply(m.id, { protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0], capabilities: { tools: { listChanged: false } }, serverInfo: SERVER, instructions: project ? `Read-only tools over the ${project.title} case study.` : 'Read-only tools over the portfolio case studies.' });
    }
    case 'ping': return reply(m.id, {});
    case 'tools/list': return reply(m.id, { tools: TOOLS });
    case 'tools/call': {
      const name = String(p.name ?? '');
      const tool = TOOLS.find((t) => t.name === name);
      if (!tool) return fail(m.id, -32602, `Unknown tool: ${name}`);
      const args = (p.arguments ?? {}) as Record<string, unknown>;
      const errs = validate(tool.inputSchema, args);
      if (errs.length) return reply(m.id, { content: [{ type: 'text', text: `Invalid arguments: ${errs.join('; ')}` }], isError: true });
      const out = run(name, args);
      if ('error' in out) return reply(m.id, { content: [{ type: 'text', text: out.error }], isError: true });
      return reply(m.id, { content: [{ type: 'text', text: out.text }], structuredContent: out.data, isError: false });
    }
    default: return fail(m.id, -32601, `Method not found: ${m.method}`);
  }
};
