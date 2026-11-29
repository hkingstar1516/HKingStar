// Builds the portfolio knowledge graph from the case studies and the design
// documents: projects → agents, data stores, tools, models and stack. Shared
// technologies (e.g. LangGraph, Neo4j) become one node linked to every
// project that uses them.
import type { CollectionEntry } from 'astro:content';
import { design } from '../data/design';
import { dbKind } from './art.mjs';

export type KType = 'project' | 'tech' | 'agent' | 'database' | 'tool' | 'model';
export type GNode = { id: string; label: string; type: KType; href?: string; project?: string };
export type GLink = { source: string; target: string };

const norm = (s: string) => s.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').replace(/[^a-z0-9+.]+/g, ' ').trim();

export function buildGraph(projects: CollectionEntry<'projects'>[], base: string, members = false) {
  const nodes = new Map<string, GNode>();
  const links: GLink[] = [];
  const seen = new Set<string>();
  const add = (n: GNode) => { if (!nodes.has(n.id)) nodes.set(n.id, n); return n.id; };
  const link = (a: string, b: string) => { const k = a < b ? `${a}|${b}` : `${b}|${a}`; if (a !== b && !seen.has(k)) { seen.add(k); links.push({ source: a, target: b }); } };
  // technology names that are data stores, so stack items reuse the same node
  const dbNames = new Map<string, string>();
  for (const p of projects) for (const it of design[p.id]?.data?.items ?? []) for (const t of it.tech.split(/\s*[·/]\s*/)) if (dbKind(t)) dbNames.set(norm(t), t);
  for (const p of projects) {
    const pid = add({ id: `p:${p.id}`, label: p.data.codename ?? p.data.title.split(' ').slice(0, 3).join(' '), type: 'project', href: `${base}#project-${p.id}`, project: p.id });
    const d = design[p.id];
    if (d?.agents) {
      const o = add({ id: `a:${p.id}:${d.agents.orchestrator.name}`, label: d.agents.orchestrator.name, type: 'agent', project: p.id });
      link(pid, o);
      for (const g of d.agents.groups) {
        const gid = add({ id: `a:${p.id}:${g.name}`, label: g.name, type: 'agent', project: p.id });
        link(o, gid);
        if (members) for (const m of g.members.slice(0, 4)) { const mid = add({ id: `a:${p.id}:${m}`, label: m.split(' — ')[0], type: 'agent', project: p.id }); link(gid, mid); }
      }
    }
    for (const it of d?.data?.items ?? []) for (const t of it.tech.split(/\s*[·/]\s*/)) { const isDb = !!dbKind(t); const id = add({ id: `${isDb ? 'd' : 'x'}:${norm(t)}`, label: t, type: isDb ? 'database' : 'tool' }); link(pid, id); }
    for (const it of d?.tools?.items ?? []) for (const t of it.tech.split(/\s*·\s*/).slice(0, 3)) { const id = add({ id: `x:${norm(t)}`, label: t, type: 'tool' }); link(pid, id); }
    for (const it of d?.models?.items ?? []) for (const t of it.tech.split(/\s*·\s*/).slice(0, 2)) { const id = add({ id: `m:${norm(t)}`, label: t, type: 'model' }); link(pid, id); }
    for (const s of p.data.stack) {
      const n = norm(s);
      const id = dbNames.has(n) ? add({ id: `d:${n}`, label: dbNames.get(n)!, type: 'database' }) : nodes.has(`m:${n}`) ? `m:${n}` : nodes.has(`x:${n}`) ? `x:${n}` : add({ id: `t:${n}`, label: s, type: 'tech' });
      link(pid, id);
    }
  }
  return { nodes: [...nodes.values()], links };
}

/** One project's neighbourhood, plus the other projects that share its non-agent nodes. */
export function subgraph(g: { nodes: GNode[]; links: GLink[] }, projectId: string) {
  const pid = `p:${projectId}`;
  const keep = new Set<string>([pid]);
  for (const n of g.nodes) if (n.project === projectId) keep.add(n.id);
  const direct = g.links.filter((l) => l.source === pid || l.target === pid).map((l) => (l.source === pid ? l.target : l.source));
  direct.forEach((id) => keep.add(id));
  for (const l of g.links) {
    const [a, b] = [l.source, l.target];
    if (direct.includes(a) && b.startsWith('p:') && !a.startsWith('a:')) keep.add(b);
    if (direct.includes(b) && a.startsWith('p:') && !b.startsWith('a:')) keep.add(a);
  }
  return { nodes: g.nodes.filter((n) => keep.has(n.id)), links: g.links.filter((l) => keep.has(l.source) && keep.has(l.target)) };
}
