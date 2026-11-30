// Diagram engine for the project visuals.
//
// One spec per project, drawn as a technical system diagram from that
// project's own architecture (component names come from the case study and
// the design documents). The same spec renders two ways:
//   - mode 'web'   → CSS custom properties + SMIL motion (the live site)
//   - mode 'figma' → flat hex colours, no motion (imported into the Figma file)
// so the design file and the site never drift apart.

/** Dark-theme hex values, identical to the Figma "Color · Dark" collection. */
export const HEX = {
  bg: '#09090B',
  surface: '#111114',
  raised: '#18181C',
  border: '#222228',
  'border-strong': '#34343C',
  text: '#F4F4F5',
  'text-2': '#A1A1AA',
  'text-3': '#8B8B94',
  accent: '#F0652F',
  'accent-subtle': '#2A1710',
  ok: '#4ADE80',
  'data-muted': '#3F3F46',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function kit(mode) {
  const web = mode === 'web';
  const col = (role) => (web ? `var(--${role})` : HEX[role]);
  const fill = (role, op) =>
    web
      ? `style="fill:${col(role)}${op != null ? `;fill-opacity:${op}` : ''}"`
      : `fill="${col(role)}"${op != null ? ` fill-opacity="${op}"` : ''}`;
  const stroke = (role, w = 1, extra = '') => {
    if (web) return `style="fill:none;stroke:${col(role)};stroke-width:${w}${extra ? ';' + extra : ''}"`;
    const attrs = extra
      .split(';')
      .filter(Boolean)
      .map((p) => {
        const [k2, v] = p.split(':');
        return ` ${k2}="${v}"`;
      })
      .join('');
    return `fill="none" stroke="${col(role)}" stroke-width="${w}"${attrs}`;
  };
  const both = (f, s, w = 1) =>
    web ? `style="fill:${col(f)};stroke:${col(s)};stroke-width:${w}"` : `fill="${col(f)}" stroke="${col(s)}" stroke-width="${w}"`;
  /** Text. opts: size, weight, role, mono, anchor, upper */
  const text = (x, y, str, o = {}) => {
    const size = o.size ?? 11;
    const weight = o.weight ?? 400;
    const role = o.role ?? 'text';
    const anchor = o.anchor ?? 'start';
    const s = o.upper ? String(str).toUpperCase() : str;
    const ls = o.mono ? 0.4 : 0;
    if (web) {
      const fam = o.mono ? 'var(--font-mono)' : 'var(--font-sans)';
      return `<text x="${x}" y="${y}" text-anchor="${anchor}" style="font:${weight} ${size}px ${fam};letter-spacing:${ls}px;fill:${col(role)}">${esc(s)}</text>`;
    }
    const fam = o.mono ? 'Geist Mono' : 'Geist';
    return `<text x="${x}" y="${y}"${anchor === 'start' ? '' : ` text-anchor="${anchor}"`} font-family="${fam}" font-size="${size}" font-weight="${weight}"${ls ? ` letter-spacing="${ls}"` : ''} fill="${col(role)}">${esc(s)}</text>`;
  };
  return { web, col, fill, stroke, both, text, uid: 'a' };
}

function renderNode(k, n) {
  const tone = n.tone ?? 'default';
  const f = tone === 'accent' ? 'accent-subtle' : 'raised';
  const s = tone === 'accent' ? 'accent' : 'border-strong';
  const rx = n.kind === 'pill' ? n.h / 2 : 6;
  let out = `<g class="nd${tone === 'accent' ? ' nd-a' : ''}">`;
  if (n.kind === 'db') {
    const ry = 5;
    out += `<path d="M${n.x} ${n.y + ry} v${n.h - ry * 2} a${n.w / 2} ${ry} 0 0 0 ${n.w} 0 v${-(n.h - ry * 2)}" ${k.both(f, s)}/>`;
    out += `<ellipse cx="${n.x + n.w / 2}" cy="${n.y + ry}" rx="${n.w / 2}" ry="${ry}" ${k.both(f, s)}/>`;
  } else {
    out += `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${rx}" ${k.both(f, s)}/>`;
  }
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2 + (n.kind === 'db' ? 3 : 0);
  if (n.t) out += k.text(cx, n.s ? cy - 1.5 : cy + 4, n.t, { size: n.size ?? 11, weight: 500, anchor: 'middle' });
  if (n.s) out += k.text(cx, cy + 11, n.s, { size: 9, anchor: 'middle', role: tone === 'accent' ? 'accent' : 'text-3', mono: true });
  return out + '</g>';
}

function renderEdge(k, e, i) {
  const role = e.role ?? 'border-strong';
  const dash = e.dash ? 'stroke-dasharray:3 4' : '';
  let out = `<path d="${e.d}" ${k.stroke(role, 1, dash)}${e.arrow === false ? '' : ` marker-end="url(#ah-${k.uid})"`}/>`;
  if (e.flow) {
    if (k.web) {
      const dur = e.dur ?? 2.8;
      const begin = e.begin ?? (i * 0.37) % dur;
      out += `<path d="${e.d}" class="fl" ${k.stroke('accent', 1.25, 'stroke-dasharray:4 8')}/>`;
      out += `<circle r="2.6" class="pk" ${k.fill('accent')}><animateMotion dur="${dur}s" begin="-${begin}s" repeatCount="indefinite" path="${e.d}"/></circle>`;
    } else {
      out += `<path d="${e.d}" ${k.stroke('accent', 1.25, 'stroke-dasharray:4 8')}/>`;
    }
  }
  if (e.label) {
    const [lx, ly, anchor] = e.label.at;
    out += k.text(lx, ly, e.label.t, { size: 8.5, mono: true, role: 'text-3', anchor: anchor ?? 'start', upper: true });
  }
  return out;
}

/**
 * Render a spec to an SVG string.
 * @param {object} spec
 * @param {{mode?: 'web'|'figma', uid?: string, title?: string, fit?: 'meet'|'slice'}} opts
 */
export function renderArt(spec, opts = {}) {
  const mode = opts.mode ?? 'web';
  const k = kit(mode);
  k.uid = (opts.uid ?? 'a').replace(/[^a-z0-9-]/gi, '');
  const [W, H] = spec.vb ?? [480, 270];
  let body = '';
  for (const g of spec.groups ?? []) {
    body += `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="8" ${k.stroke('border-strong', 1, 'stroke-dasharray:2 4')}/>`;
    if (g.label) body += k.text(g.x + 10, g.y + 15, g.label, { size: 8.5, mono: true, role: 'text-3', upper: true });
  }
  if (spec.under) body += spec.under(k);
  (spec.edges ?? []).forEach((e, i) => (body += renderEdge(k, e, i)));
  for (const n of spec.nodes ?? []) body += renderNode(k, n);
  if (spec.over) body += spec.over(k);
  for (const st of spec.stats ?? []) {
    body += k.text(st.x, st.y, st.v, { size: st.size ?? 20, weight: 600, role: st.role ?? 'text', anchor: st.anchor });
    body += k.text(st.x, st.y + 14, st.l, { size: 8.5, mono: true, role: 'text-3', upper: true, anchor: st.anchor });
  }
  if (mode === 'figma') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${HEX.surface}"/>${body.replace(/ marker-end="[^"]*"/g, '')}</svg>`;
  }
  const defs = `<defs><marker id="ah-${k.uid}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0.5 L7 4 L0 7.5" ${k.stroke('text-3', 1.2)}/></marker></defs>`;
  // merge a per-element custom property (style="--i:n") into the paint style
  body = body.replace(/style="(--i:[^"]*)"((?:\s+[a-z-]+="[^"]*")*?)\s+style="([^"]*)"/g, 'style="$3;$1"$2');
  const par = opts.fit === 'slice' ? 'xMidYMid slice' : 'xMidYMid meet';
  return `<svg class="art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="${par}" role="img" aria-label="${esc(opts.title ?? spec.title ?? 'System diagram')}" data-art>${defs}${body}</svg>`;
}

/* ---------- shared builders ---------- */

/** Horizontal architecture bands (used for the platform designs). */
function layers(bands, accent) {
  const top = 16;
  const gap = 6;
  const h = Math.floor((270 - top - 14 - gap * (bands.length - 1)) / bands.length);
  return {
    vb: [480, 270],
    over: (k) => {
      let o = '';
      bands.forEach((b, i) => {
        const y = top + i * (h + gap);
        const a = i === accent;
        o += `<g class="band" style="--i:${i}">`;
        o += `<rect x="16" y="${y}" width="448" height="${h}" rx="6" ${k.both(a ? 'accent-subtle' : 'raised', a ? 'accent' : 'border-strong')}/>`;
        o += k.text(28, y + h / 2 + 3.5, b.name, { size: 9, mono: true, upper: true, role: a ? 'accent' : 'text-2' });
        let x = 456;
        const chips = [];
        for (const it of b.items.slice().reverse()) {
          const w = Math.round(it.length * 5.15 + 14);
          if (x - w < 150) break;
          x -= w;
          chips.unshift({ it, x, w });
          x -= 5;
        }
        for (const c of chips) {
          o += `<rect x="${c.x}" y="${y + (h - 18) / 2}" width="${c.w}" height="18" rx="4" ${k.both('surface', 'border')}/>`;
          o += k.text(c.x + c.w / 2, y + h / 2 + 3.5, c.it, { size: 9.5, anchor: 'middle' });
        }
        o += '</g>';
      });
      return o;
    },
  };
}

/* ---------- per-project specs ---------- */

export const art = {
  'argus-agentic-cyber-defence': {
    title: 'ARGUS request path: clients, edge proxy, an agent panel whose threat votes must quote the attack, origin; a behaviour analyst, a deep LangGraph swarm over MCP security tools, response and a SOC console; a closed loop that learns new signatures and hot-loads them into the triage gate',
    edges: [
      { d: 'M116 52 H132', flow: true },
      { d: 'M236 52 H252', flow: true },
      { d: 'M356 52 H372', flow: true, label: { t: 'serve', at: [364, 26, 'middle'] } },
      { d: 'M160 74 V90 H66 V108', flow: true, dur: 3.2, label: { t: 'session', at: [74, 101] } },
      { d: 'M200 74 V108', flow: true, dur: 3.4, label: { t: 'async', at: [206, 95] } },
      { d: 'M304 74 V108', dash: true, label: { t: 'evidence', at: [310, 95] } },
      { d: 'M236 130 H252', dash: true },
      { d: 'M66 152 V186', flow: true, dur: 3.6, label: { t: 'incidents', at: [72, 173] } },
      { d: 'M184 152 V186', flow: true, dur: 3.2, label: { t: 'contain', at: [178, 173, 'end'] } },
      { d: 'M224 152 V170 H304 V186', dash: true, label: { t: 'missed', at: [264, 166, 'middle'] } },
      { d: 'M356 208 H364 V64 H358', flow: true, dur: 4.2, label: { t: 'hot-load', at: [370, 96] } },
    ],
    nodes: [
      { x: 16, y: 30, w: 100, h: 44, t: 'Clients', s: 'HTTP / API' },
      { x: 132, y: 30, w: 104, h: 44, t: 'Edge proxy', s: 'reflex · rate' },
      { x: 252, y: 30, w: 104, h: 44, t: 'Agent panel', s: '4–8 of 27 vote', tone: 'accent' },
      { x: 372, y: 30, w: 92, h: 44, t: 'Origin', s: 'no public port' },
      { x: 16, y: 108, w: 100, h: 44, t: 'Behaviour', s: 'session patterns' },
      { x: 132, y: 108, w: 104, h: 44, t: 'Deep swarm', s: 'LangGraph' },
      { x: 252, y: 108, w: 104, h: 44, t: 'MCP tools', s: '280 · 19 servers' },
      { x: 16, y: 186, w: 100, h: 44, t: 'SOC console', s: 'MITRE-tagged' },
      { x: 132, y: 186, w: 104, h: 44, t: 'Response', s: 'contain · playbooks' },
      { x: 252, y: 186, w: 104, h: 44, t: 'Closed loop', s: '154 learned', tone: 'accent' },
    ],
    stats: [
      { x: 464, y: 132, v: '5 / 29,251', l: 'false positives', anchor: 'end', size: 15 },
      { x: 464, y: 210, v: '91.0%', l: 'known attacks', anchor: 'end' },
    ],
    over: (k) => k.text(16, 258, 'on-prem or air-gapped · 1× NVIDIA A2 · local model on vLLM', { size: 8.5, mono: true, upper: true, role: 'text-3' }),
  },

  'mop-agent-llm-evaluation': {
    title: 'MOP Agent CI pipeline: push, select, run, judge, report; 672 tests; memory and runtime before and after',
    edges: [
      { d: 'M96 44 H110', flow: true },
      { d: 'M190 44 H204', flow: true },
      { d: 'M284 44 H298', flow: true },
      { d: 'M378 44 H392', flow: true },
    ],
    nodes: [
      { x: 16, y: 26, w: 80, h: 36, t: 'Push' },
      { x: 110, y: 26, w: 80, h: 36, t: 'Select' },
      { x: 204, y: 26, w: 80, h: 36, t: 'Run', s: '2 shards', tone: 'accent' },
      { x: 298, y: 26, w: 80, h: 36, t: 'LLM judge' },
      { x: 392, y: 26, w: 72, h: 36, t: 'MR report' },
    ],
    over: (k) => {
      let o = k.text(16, 98, '672 tests · 20 suites · 1 cell = 4', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      if (k.web) {
        o += '<g class="grid">';
        for (let i = 0; i < 168; i++) {
          o += `<rect class="cell" style="--i:${i}" x="${16 + (i % 24) * 9}" y="${108 + Math.floor(i / 24) * 9}" width="7" height="7" rx="1.5" ${k.fill('accent', 0.55)}/>`;
        }
        o += '</g>';
      } else {
        let d = '';
        for (let i = 0; i < 168; i++) d += `M${16 + (i % 24) * 9} ${108 + Math.floor(i / 24) * 9}h7v7h-7z`;
        o += `<path d="${d}" ${k.fill('accent', 0.55)}/>`;
      }
      const bar = (y, label, before, after, bTxt, aTxt) => {
        let b = k.text(264, y, label, { size: 8.5, mono: true, upper: true, role: 'text-3' });
        b += `<rect x="264" y="${y + 8}" width="${before}" height="10" rx="2" ${k.fill('data-muted')}/>`;
        b += k.text(264 + before + 6, y + 17, bTxt, { size: 9.5, role: 'text-2' });
        b += `<rect class="bar-a" x="264" y="${y + 22}" width="${after}" height="10" rx="2" ${k.fill('accent')}/>`;
        b += k.text(264 + after + 6, y + 31, aTxt, { size: 9.5, weight: 600 });
        return b;
      };
      o += bar(98, 'peak CI memory / pod', 160, 28, '3.7 GB', '~650 MB');
      o += bar(150, 'full run / shard', 160, 21, '45 min', '~6 min');
      o += k.text(16, 196, 'every push · temperature 0 · verdict + reason in the MR', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      return o;
    },
    stats: [
      { x: 16, y: 236, v: '83 → 672', l: 'regression tests' },
      { x: 180, y: 236, v: '−83%', l: 'peak CI memory' },
      { x: 320, y: 236, v: '40 → 100%', l: 'right prompt loaded' },
    ],
  },

  'medical-device-log-rca': {
    title: 'Medical device log RCA: device logs pass through five agents (Log Parser, Issue Detection, Error Analysis, Root Cause Identification and Compliance) and come out as an FDA-compliant report',
    edges: [
      { d: 'M156 43 H172', flow: true },
      { d: 'M244 58 V72', flow: true },
      { d: 'M244 102 V116', flow: true },
      { d: 'M244 146 V160', flow: true },
      { d: 'M244 190 V204', flow: true },
      { d: 'M316 219 H324 V101 H332', flow: true },
    ],
    nodes: [
      { x: 172, y: 28, w: 144, h: 30, t: 'Log Parser', kind: 'pill' },
      { x: 172, y: 72, w: 144, h: 30, t: 'Issue Detection', kind: 'pill' },
      { x: 172, y: 116, w: 144, h: 30, t: 'Error Analysis', kind: 'pill' },
      { x: 172, y: 160, w: 144, h: 30, t: 'Root Cause Identification', kind: 'pill', tone: 'accent', size: 9.5 },
      { x: 172, y: 204, w: 144, h: 30, t: 'Compliance', kind: 'pill' },
    ],
    under: (k) => {
      let o = `<rect x="16" y="24" width="140" height="222" rx="6" ${k.both('raised', 'border-strong')}/>`;
      o += k.text(26, 42, 'device logs', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      const ws = [92, 70, 110, 64, 98, 112, 76, 104, 58, 88, 112, 72, 96];
      o += '<g class="logs">';
      ws.forEach((w, i) => {
        o += `<rect x="26" y="${54 + i * 13}" width="${w}" height="5" rx="2" ${k.fill(i === 6 ? 'accent' : 'data-muted')}/>`;
      });
      o += '</g>';
      o += k.text(26, 236, '10,000+ lines / case', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      o += `<rect x="332" y="24" width="132" height="154" rx="6" ${k.both('raised', 'border-strong')}/>`;
      o += k.text(344, 42, 'rca report', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      [96, 80, 104, 66, 92, 58].forEach((w, i) => {
        o += `<rect x="344" y="${54 + i * 13}" width="${w}" height="5" rx="2" ${k.fill('data-muted')}/>`;
      });
      o += `<path d="M346 148 l7 7 l13 -14" ${k.stroke('ok', 2, 'stroke-linecap:round;stroke-linejoin:round')}/>`;
      o += k.text(372, 157, '21 CFR 820', { size: 9, mono: true, role: 'text-2' });
      return o;
    },
    stats: [{ x: 332, y: 214, v: '3–4 d → 10 min', l: 'fault diagnosis', size: 16 }],
  },

  'gsa-sip-climate-geo-intelligence': {
    title: 'GSA-SIP: a pin, box or question is planned into capabilities, run on live data from about forty open sources, validated (a refusal is a result), answered with evidence and limits, recorded and reviewed by a person; standing regions are watched against nineteen rules',
    edges: [
      { d: 'M116 52 H132', flow: true },
      { d: 'M236 52 H252', flow: true },
      { d: 'M356 52 H372', flow: true },
      { d: 'M418 74 V108', flow: true },
      { d: 'M372 130 H356', flow: true },
      { d: 'M252 130 H236', flow: true },
      { d: 'M66 108 V92 H170 V74', dash: true, label: { t: '6 · 24 · 72 h', at: [74, 86] } },
      { d: 'M356 208 H364 V64 H358', dash: true },
    ],
    nodes: [
      { x: 16, y: 30, w: 100, h: 44, t: 'Ask', s: 'pin or question' },
      { x: 132, y: 30, w: 104, h: 44, t: 'Planner', s: '27 capabilities' },
      { x: 252, y: 30, w: 104, h: 44, t: 'Run', s: 'on live data' },
      { x: 372, y: 30, w: 92, h: 44, t: 'Validate', s: 'can it see?', tone: 'accent' },
      { x: 372, y: 108, w: 92, h: 44, t: 'Answer', s: 'evidence · limits' },
      { x: 252, y: 108, w: 104, h: 44, t: 'Record', s: 'hash-chained' },
      { x: 132, y: 108, w: 104, h: 44, t: 'Review', s: 'confirm / reject', tone: 'accent' },
      { x: 16, y: 108, w: 100, h: 44, t: 'Watch', s: '247 regions' },
      { x: 252, y: 186, w: 104, h: 44, t: 'Sources', s: '~40 open' },
    ],
    stats: [{ x: 464, y: 210, v: '~30', l: 'questions / pin', anchor: 'end' }],
    over: (k) => {
      let o = `<rect x="16" y="192" width="220" height="32" rx="6" ${k.both('accent-subtle', 'accent')}/>`;
      o += k.text(126, 212, 'My part: architecture, plans, UI', { size: 10, weight: 500, anchor: 'middle' });
      o += k.text(16, 258, 'one server · on-prem or air-gapped · a refusal is a result', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      return o;
    },
  },

  'a-mem-vehicle-climate-agents': {
    title: 'A-MEM climate control: a spoken request, linked agentic memory, four agents, a safety hook and the Rust actuator layer',
    edges: [
      { d: 'M112 134 H140', flow: true },
      { d: 'M244 134 C258 134 258 49 272 49', flow: true },
      { d: 'M244 134 C258 134 258 95 272 95', flow: true, begin: 0.4 },
      { d: 'M244 134 C258 134 258 141 272 141', flow: true, begin: 0.8 },
      { d: 'M244 134 C258 134 258 187 272 187', flow: true, begin: 1.2 },
      { d: 'M364 49 C376 49 376 104 388 104', arrow: false },
      { d: 'M364 95 C376 95 376 108 388 108', arrow: false },
      { d: 'M364 141 C376 141 376 112 388 112', arrow: false },
      { d: 'M364 187 C376 187 376 116 388 116', arrow: false },
      { d: 'M426 136 V178', flow: true },
      { d: 'M388 222 H192 V180', flow: true, dur: 3.6, label: { t: 'outcome written back', at: [290, 214, 'middle'] } },
    ],
    nodes: [
      { x: 16, y: 110, w: 96, h: 48, t: '“I’m cold”', s: 'voice' },
      { x: 140, y: 92, w: 104, h: 84, t: 'A-MEM', s: 'linked memory', tone: 'accent' },
      { x: 272, y: 34, w: 92, h: 30, t: 'Memory' },
      { x: 272, y: 80, w: 92, h: 30, t: 'Blower' },
      { x: 272, y: 126, w: 92, h: 30, t: 'Ventilation' },
      { x: 272, y: 172, w: 92, h: 30, t: 'Window' },
      { x: 388, y: 84, w: 76, h: 52, t: 'Verify', s: '18–32 °C' },
      { x: 388, y: 178, w: 76, h: 52, t: 'Rust layer', s: 'actuate' },
    ],
    over: (k) => {
      const pts = [[158, 108], [176, 102], [170, 118], [196, 112], [226, 106]];
      let o = '';
      [[0, 1], [1, 2], [1, 3], [2, 3], [3, 4]].forEach(([a, b]) => {
        o += `<line x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}" ${k.stroke('accent', 0.8)}/>`;
      });
      pts.forEach(([x, y], i) => (o += `<circle class="note" style="--i:${i}" cx="${x}" cy="${y}" r="2.6" ${k.fill('accent')}/>`));
      o += k.text(16, 30, '4 cooperating agents · Qualcomm SA8255P', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      return o;
    },
  },

  'bioai-multi-agent-bioinformatics': {
    title: 'BioAI research workflow: question, safety gate, planner, parallel specialist agents, evidence validator, critic, scientist review and report, with every tool call through one MCP gateway',
    edges: [
      { d: 'M108 50 H124', flow: true },
      { d: 'M224 50 H240', flow: true },
      { d: 'M340 50 H356', flow: true },
      { d: 'M410 124 V150', flow: true },
      { d: 'M356 172 H340', flow: true },
      { d: 'M240 172 H224', flow: true },
      { d: 'M124 172 H108', flow: true },
      { d: 'M410 194 V210', dash: true, arrow: false },
    ],
    nodes: [
      { x: 16, y: 28, w: 92, h: 44, t: 'Question', s: 'plain English' },
      { x: 124, y: 28, w: 100, h: 44, t: 'Safety gate', s: 'research only' },
      { x: 240, y: 28, w: 100, h: 44, t: 'Planner', s: 'parallel lanes' },
      ...['Literature', 'Genomics', 'Protein', 'Clinical trials'].map((t, i) => ({ x: 356, y: 16 + i * 27, w: 108, h: 23, t, kind: 'pill', size: 10 })),
      { x: 356, y: 150, w: 108, h: 44, t: 'Validator', s: 'citations · E1–E6' },
      { x: 240, y: 150, w: 100, h: 44, t: 'Critic', s: 'objections · gaps' },
      { x: 124, y: 150, w: 100, h: 44, t: 'Scientist', s: 'review gate H2', tone: 'accent' },
      { x: 16, y: 150, w: 92, h: 44, t: 'Report', s: 'release gate H3' },
    ],
    over: (k) => {
      let o = `<rect x="16" y="210" width="448" height="30" rx="6" ${k.both('accent-subtle', 'accent')}/>`;
      o += k.text(240, 229, 'MCP gateway · 26 servers · 130+ tools · provenance on every result', { size: 10.5, weight: 500, anchor: 'middle' });
      o += k.text(16, 260, 'LangGraph · Postgres checkpoints · Qdrant + full-text · Neo4j', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      return o;
    },
  },

  'agentic-sales-outreach-platform': {
    title: 'Sales Engine loop: catalogue, signals, research, draft, human approval, outreach and deals, with lessons fed back to the sales kit',
    edges: [
      { d: 'M108 50 H124', flow: true },
      { d: 'M224 50 H240', flow: true },
      { d: 'M340 50 H356', flow: true },
      { d: 'M410 72 V150', flow: true, label: { t: 'draft', at: [418, 114] } },
      { d: 'M356 172 H340', flow: true },
      { d: 'M240 172 H224', flow: true },
      { d: 'M124 172 H108', flow: true },
      { d: 'M62 150 V72', dash: true, label: { t: 'lessons', at: [70, 114] } },
    ],
    nodes: [
      { x: 16, y: 28, w: 92, h: 44, t: 'Catalogue', s: 'sales kit' },
      { x: 124, y: 28, w: 100, h: 44, t: 'Signals', s: 'tenders · news' },
      { x: 240, y: 28, w: 100, h: 44, t: 'Research', s: 'MCP tools' },
      { x: 356, y: 28, w: 108, h: 44, t: 'Dossier', s: 'one offer' },
      { x: 356, y: 150, w: 108, h: 44, t: 'Approval', s: 'a person decides', tone: 'accent' },
      { x: 240, y: 150, w: 100, h: 44, t: 'Outreach', s: 'working hours' },
      { x: 124, y: 150, w: 100, h: 44, t: 'Replies', s: 'drafted' },
      { x: 16, y: 150, w: 92, h: 44, t: 'Deal', s: 'proposal' },
    ],
    over: (k) => {
      let o = `<rect x="16" y="210" width="448" height="30" rx="6" ${k.both('accent-subtle', 'accent')}/>`;
      o += k.text(240, 229, '107 agents · 58 MCP tools · local Qwen3.5-9B on vLLM', { size: 10.5, weight: 500, anchor: 'middle' });
      o += k.text(16, 260, 'self-hosted · no outside AI by default · every send approved', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      return o;
    },
  },

  'agentic-hrms': {
    title: 'Agentic HRMS: a coordinator routes Recruitment, Resume Parser, Candidate Matcher, Interview Scheduler, Onboarding, Performance and HR Chatbot agents over shared A-MEM memory, with HR approval',
    edges: [
      { d: 'M100 125 H184', flow: true, label: { t: 'request', at: [142, 118, 'middle'] } },
      { d: 'M184 147 H100', flow: true, begin: 1.4, label: { t: 'approve', at: [142, 162, 'middle'] } },
      { d: 'M296 135 H380', dash: true, arrow: false },
      { d: 'M200 111 L69 54', arrow: false, flow: true },
      { d: 'M228 111 L183 54', arrow: false },
      { d: 'M252 111 L297 54', arrow: false, flow: true, begin: 1 },
      { d: 'M280 111 L411 54', arrow: false },
      { d: 'M212 159 L126 216', arrow: false },
      { d: 'M240 159 L240 216', arrow: false, flow: true, begin: 0.6 },
      { d: 'M268 159 L354 216', arrow: false },
    ],
    nodes: [
      { x: 16, y: 111, w: 84, h: 48, t: 'HR', s: 'approves' },
      { x: 184, y: 111, w: 112, h: 48, t: 'Coordinator', s: 'LangGraph', tone: 'accent' },
      { x: 380, y: 111, w: 84, h: 48, t: 'A-MEM', s: 'policy RAG', kind: 'db' },
      ...['Recruitment', 'Resume Parser', 'Candidate Matcher', 'Interview Scheduler'].map((t, i) => ({ x: 16 + i * 114, y: 28, w: 106, h: 26, t, kind: 'pill', size: 10 })),
      ...['Onboarding', 'Performance', 'HR Chatbot'].map((t, i) => ({ x: 73 + i * 114, y: 216, w: 106, h: 26, t, kind: 'pill', size: 10 })),
    ],
  },

  'persona-prediction-dynamic-qos': {
    title: 'Persona QoS: live signals into a three-layer LSTM, a persona class, and a bandwidth decision, retrained on drift',
    under: (k) => {
      let o = `<rect x="16" y="24" width="96" height="196" rx="6" ${k.both('raised', 'border-strong')}/>`;
      o += k.text(26, 42, '15+ signals', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      const base = [0, 6, 2, 10, 4, 12, 6];
      for (let r = 0; r < 6; r++) {
        const y0 = 66 + r * 26;
        const d = base.map((v, j) => `${j ? 'L' : 'M'}${26 + j * 12.3} ${y0 - ((v + r * 3) % 12)}`).join(' ');
        o += `<path d="${d}" class="spark" style="--i:${r}" ${k.stroke(r === 2 ? 'accent' : 'text-3', 1.1)}/>`;
      }
      const cols = [152, 184, 216];
      const ys = [64, 96, 128, 160, 192];
      let wires = '';
      cols.slice(0, 2).forEach((x, ci) => ys.forEach((y1) => ys.forEach((y2) => (wires += `M${x} ${y1}L${cols[ci + 1]} ${y2}`))));
      o += `<path d="${wires}" ${k.stroke('border', 0.7)}/>`;
      cols.forEach((x) => ys.forEach((y, j) => (o += `<circle cx="${x}" cy="${y}" r="5" class="neu" style="--i:${j}" ${k.both('raised', 'border-strong')}/>`)));
      o += k.text(184, 42, '3-layer LSTM', { size: 8.5, mono: true, upper: true, role: 'text-3', anchor: 'middle' });
      o += `<path d="M112 128 H140" ${k.stroke('border-strong')}/>`;
      return o;
    },
    edges: [
      { d: 'M228 128 C240 128 240 81 252 81', flow: true, arrow: false },
      { d: 'M228 128 H252', flow: true, begin: 0.5, arrow: false },
      { d: 'M228 128 C240 128 240 175 252 175', flow: true, arrow: false, begin: 1 },
      { d: 'M420 226 V246 H64 V226', dash: true, label: { t: 'drift → retrain · MLflow', at: [242, 240, 'middle'] } },
    ],
    nodes: [
      { x: 252, y: 64, w: 100, h: 34, t: 'Learning', kind: 'pill' },
      { x: 252, y: 111, w: 100, h: 34, t: 'Productivity', kind: 'pill', tone: 'accent' },
      { x: 252, y: 158, w: 100, h: 34, t: 'Entertainment', kind: 'pill' },
    ],
    over: (k) => {
      let o = k.text(376, 42, 'DSCP queues', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      [[81, 52, 'data-muted'], [128, 88, 'accent'], [175, 30, 'data-muted']].forEach(([y, w, c], i) => {
        o += `<rect x="376" y="${y - 6}" width="88" height="12" rx="2" ${k.fill('raised')}/>`;
        o += `<rect class="bw" style="--i:${i}" x="376" y="${y - 6}" width="${w}" height="12" rx="2" ${k.fill(c)}/>`;
      });
      o += k.text(376, 214, '120+ apps', { size: 9.5, role: 'text-2' });
      return o;
    },
  },

  'genai-unit-test-generation': {
    title: 'GenAI unit testing loop: Analyzer, Generator, Validator and Optimizer agents repeat until tests compile and pass',
    under: (k) => {
      let o = `<rect x="16" y="24" width="120" height="222" rx="6" ${k.both('raised', 'border-strong')}/>`;
      o += k.text(26, 42, 'source → AST', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      [[26, 70], [34, 56], [34, 84], [42, 40], [26, 64], [34, 72]].forEach(([x, w], i) => {
        o += `<rect x="${x}" y="${54 + i * 12}" width="${w}" height="5" rx="2" ${k.fill(i === 2 ? 'accent' : 'data-muted')}/>`;
      });
      const tn = [[76, 146], [48, 176], [104, 176], [36, 206], [60, 206], [92, 206], [116, 206]];
      [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]].forEach(([a, b]) => {
        o += `<line x1="${tn[a][0]}" y1="${tn[a][1]}" x2="${tn[b][0]}" y2="${tn[b][1]}" ${k.stroke('border-strong')}/>`;
      });
      tn.forEach(([x, y], i) => (o += `<circle cx="${x}" cy="${y}" r="4" ${k.both(i === 2 ? 'accent-subtle' : 'raised', i === 2 ? 'accent' : 'border-strong')}/>`));
      o += k.text(26, 236, 'tree-sitter', { size: 8.5, mono: true, upper: true, role: 'text-3' });
      const loop = 'M300 46 A108 89 0 1 1 299.9 46 Z';
      o += `<path d="${loop}" ${k.stroke('border-strong')}/>`;
      if (k.web) {
        o += `<path d="${loop}" class="fl" ${k.stroke('accent', 1.25, 'stroke-dasharray:4 8')}/>`;
        o += `<circle r="3" ${k.fill('accent')}><animateMotion dur="6s" repeatCount="indefinite" path="${loop}"/></circle>`;
      }
      return o;
    },
    nodes: [
      { x: 252, y: 28, w: 96, h: 36, t: 'Analyzer' },
      { x: 360, y: 117, w: 96, h: 36, t: 'Generator', tone: 'accent' },
      { x: 252, y: 206, w: 96, h: 36, t: 'Validator', s: 'compile · run' },
      { x: 148, y: 117, w: 96, h: 36, t: 'Optimizer', s: 'fix · RAG' },
    ],
    over: (k) =>
      k.text(300, 130, 'until pass', { size: 8.5, mono: true, upper: true, role: 'text-3', anchor: 'middle' }) +
      k.text(300, 146, 'Go · Python · Java', { size: 10.5, weight: 500, anchor: 'middle' }),
  },

  'vita-medical-simulation-platform': {
    title: 'VITA architecture: six layers from experience to data, interop and trust, with the AI spine highlighted',
    ...layers(
      [
        { name: 'Experience', items: ['VR / AR / MR', 'WebXR', 'Instructor console'] },
        { name: 'Applications', items: ['Train', 'Assess & OSCE', 'Discover', 'Validate'] },
        { name: 'Domains', items: ['Clinical skills', 'Surgical & haptic', 'Imaging'] },
        { name: 'AI spine', items: ['LLM hub + RAG', 'Agent fabric', 'Guardrails'] },
        { name: 'Core', items: ['UE5', 'Pulse physiology', 'Scenario engine'] },
        { name: 'Data & trust', items: ['FHIR / DICOM', 'Consent', 'Provenance'] },
      ],
      3,
    ),
  },

  'praxis-industrial-ai-xr': {
    title: 'PRAXIS architecture: six layers from tablet AR experience to data and trust, with the AI agent fabric highlighted',
    ...layers(
      [
        { name: 'Experience', items: ['Tablet AR', 'MR', 'VR', 'Desktop & web'] },
        { name: 'Applications', items: ['Learn', 'Practise', 'Perform', 'Certify'] },
        { name: 'Domains', items: ['Asset packs', 'Fault engine', 'Inspection'] },
        { name: 'AI fabric', items: ['Vision', 'Technician copilot', 'Approval gate'] },
        { name: 'Core', items: ['Unity 6', 'Part-tree import', 'Authoring'] },
        { name: 'Data & trust', items: ['Knowledge graph', 'Digital thread'] },
      ],
      3,
    ),
  },

  'motus-vehicle-operator-simulation': {
    title: 'MOTUS architecture: domains on editions, one AI spine and one shared deterministic simulation core',
    ...layers(
      [
        { name: 'Domains', items: ['Road', 'Heavy', 'Air', 'Sea', 'Rail'] },
        { name: 'Editions', items: ['Train', 'Assess', 'Validate', 'Rehearse'] },
        { name: 'AI spine', items: ['Agents', 'On-prem LLM + RAG', 'Scoring'] },
        { name: 'Core', items: ['Fixed-step', 'UE5 IG', 'Scenario engine'] },
        { name: 'Interop', items: ['OpenUSD', 'OpenSCENARIO', 'FMI 3.0'] },
        { name: 'Security', items: ['Air-gapped', 'SBOM + ML-BOM'] },
      ],
      2,
    ),
  },
};

/** Hero diagram: the common shape of the agentic systems across the work. */
export const heroArt = {
  title: 'How I build agentic systems: a request is planned by an orchestrator, run by specialist agents with tools and memory, verified, then approved',
  vb: [520, 420],
  groups: [{ x: 132, y: 92, w: 256, h: 236, label: 'LangGraph runtime' }],
  edges: [
    { d: 'M260 64 V112', flow: true, label: { t: 'goal', at: [268, 92] } },
    { d: 'M220 156 C200 172 188 180 188 196', flow: true, arrow: false },
    { d: 'M260 156 V196', flow: true, begin: 0.6, arrow: false },
    { d: 'M300 156 C320 172 332 180 332 196', flow: true, begin: 1.2, arrow: false },
    { d: 'M150 218 H72', dash: true, arrow: false },
    { d: 'M370 218 H448', dash: true, arrow: false },
    { d: 'M260 240 V272', flow: true },
    { d: 'M260 316 V356', flow: true, label: { t: 'verified', at: [268, 340] } },
    { d: 'M384 294 H412 V134 H324', dash: true, label: { t: 'retry', at: [404, 212, 'end'] } },
  ],
  nodes: [
    { x: 196, y: 24, w: 128, h: 40, t: 'Request', s: 'user · event' },
    { x: 196, y: 112, w: 128, h: 44, t: 'Planner', s: 'orchestrator', tone: 'accent' },
    { x: 150, y: 196, w: 72, h: 44, t: 'Agent', s: 'retrieve' },
    { x: 224, y: 196, w: 72, h: 44, t: 'Agent', s: 'reason' },
    { x: 298, y: 196, w: 72, h: 44, t: 'Agent', s: 'act' },
    { x: 8, y: 194, w: 64, h: 48, t: 'Tools', s: 'MCP' },
    { x: 448, y: 194, w: 64, h: 48, t: 'Memory', s: 'A-MEM', kind: 'db' },
    { x: 136, y: 272, w: 248, h: 44, t: 'Verify', s: 'guardrails · evals · grounding' },
    { x: 196, y: 356, w: 128, h: 44, t: 'Action', s: 'human-approved', tone: 'accent' },
  ],
};

/* ---------- case-study renderers (generated from src/data/design.ts) ---------- */

/** Database type from its technology name: what the store is good at. */
export const DB_KINDS = [
  { kind: 'Vector DB', test: /qdrant|chroma|pinecone|a-mem/i, why: 'Semantic similarity search over embeddings' },
  { kind: 'Graph DB', test: /neo4j|apache age|arango/i, why: 'Multi-hop relationship traversal' },
  { kind: 'Search engine', test: /opensearch|elastic/i, why: 'Full-text search and aggregations' },
  { kind: 'Key-value', test: /valkey|redis/i, why: 'In-memory counters and cache, sub-millisecond' },
  { kind: 'Event stream', test: /kafka/i, why: 'Durable, ordered events between services' },
  { kind: 'Object store', test: /seaweed|minio|s3/i, why: 'Large binary artefacts' },
  { kind: 'Time series', test: /questdb|influx|timescale/i, why: 'High-rate, time-stamped writes' },
  { kind: 'Lakehouse', test: /delta lake|iceberg/i, why: 'Versioned analytical tables' },
  { kind: 'Raster catalogue', test: /stac|zarr|cog/i, why: 'Analysis-ready satellite and raster data' },
  { kind: 'Digital-twin state', test: /ditto/i, why: 'Live state per physical asset' },
  { kind: 'Relational', test: /postgre|postgis|sql/i, why: 'Transactional records, joins and checkpoints' },
];
export function dbKind(tech) {
  return DB_KINDS.find((k) => k.test.test(tech)) ?? null;
}

/**
 * Request-lifecycle swimlane: one lane per actor, steps left to right.
 * @param {{steps:{actor:string,action:string}[]}} w
 */
export function swimlane(w) {
  const actors = [...new Set(w.steps.map((s) => s.actor))];
  const LW = 156;
  const CW = 112;
  const LH = 40;
  const top = 12;
  const n = w.steps.length;
  const W = LW + n * CW + 8;
  const H = top + actors.length * LH + 12;
  const pos = w.steps.map((s, i) => ({ x: LW + i * CW + 8, y: top + actors.indexOf(s.actor) * LH + 7, w: CW - 16, h: 26 }));
  let route = '';
  pos.forEach((p, i) => {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    if (i === 0) route = `M${cx} ${cy}`;
    else {
      const q = pos[i - 1];
      const qy = q.y + q.h / 2;
      const mx = q.x + q.w + 8;
      route += ` H${mx} V${cy} H${cx}`;
      void qy;
    }
  });
  return {
    vb: [W, H],
    title: 'Request lifecycle: ' + w.steps.map((s) => `${s.actor} ${s.action}`).join(', '),
    under: (k) => {
      let o = '';
      actors.forEach((a, i) => {
        const y = top + i * LH;
        if (i % 2 === 0) o += `<rect x="0" y="${y}" width="${W}" height="${LH}" ${k.fill('raised', 0.55)}/>`;
        o += k.text(12, y + LH / 2 + 3.5, a, { size: 9, mono: true, upper: true, role: 'text-2' });
      });
      o += `<line x1="${LW - 6}" y1="${top}" x2="${LW - 6}" y2="${H - 12}" ${k.stroke('border-strong')}/>`;
      o += `<path d="${route}" ${k.stroke('border-strong', 1)}/>`;
      if (k.web) {
        o += `<path d="${route}" class="fl" ${k.stroke('accent', 1.25, 'stroke-dasharray:4 8')}/>`;
        o += `<circle r="3.2" class="pk sl-pk" ${k.fill('accent')}><animateMotion dur="${n * 1.1}s" repeatCount="indefinite" path="${route}"/></circle>`;
      }
      return o;
    },
    over: (k) => {
      let o = '';
      w.steps.forEach((s, i) => {
        const p = pos[i];
        o += `<g class="sl-step" data-step="${i}">`;
        o += `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="${p.h / 2}" ${k.both('surface', 'border-strong')}/>`;
        o += k.text(p.x + 12, p.y + p.h / 2 + 3.5, String(i + 1).padStart(2, '0'), { size: 8.5, mono: true, role: 'accent' });
        o += k.text(p.x + 30, p.y + p.h / 2 + 3.8, s.action, { size: 10.5, weight: 500 });
        o += '</g>';
      });
      return o;
    },
  };
}

/**
 * Data architecture: the system hub on the left, one row per store on the
 * right with its database type, what it holds and why that type fits.
 * @param {{items:{name:string,tech:string,note:string,by?:string[]}[]}} data
 * @param {string} hub label for the system node
 */
export function dataMap(data, hub) {
  const rows = data.items;
  const RH = 58;
  const top = 12;
  const H = top + rows.length * RH + 4;
  const W = 960;
  const hubY = H / 2;
  return {
    vb: [W, H],
    title: `Data architecture of ${hub}: ` + rows.map((r) => `${r.name} on ${r.tech}`).join(', '),
    under: (k) => {
      let o = '';
      rows.forEach((_r, i) => {
        const y = top + i * RH + RH / 2 - 4;
        const d = `M212 ${hubY} C300 ${hubY} 300 ${y} 388 ${y}`;
        o += `<path d="${d}" ${k.stroke('border-strong')}/>`;
        if (k.web) {
          o += `<path d="${d}" class="fl" ${k.stroke('accent', 1.25, 'stroke-dasharray:4 8')}/>`;
          o += `<circle r="2.6" class="pk" ${k.fill('accent')}><animateMotion dur="2.4s" begin="-${(i * 0.4).toFixed(1)}s" repeatCount="indefinite" path="${d}"/></circle>`;
        }
      });
      return o;
    },
    nodes: [{ x: 24, y: hubY - 34, w: 188, h: 68, t: hub, s: `${rows.length} data stores`, tone: 'accent' }],
    over: (k) => {
      let o = '';
      rows.forEach((r, i) => {
        const y = top + i * RH;
        const kd = dbKind(r.tech);
        o += `<g class="db-row" data-db="${i}">`;
        o += `<rect x="392" y="${y + 4}" width="${W - 400}" height="${RH - 10}" rx="6" ${k.both('raised', 'border-strong')}/>`;
        const cx = 418;
        const cy = y + 14;
        o += `<path d="M${cx - 11} ${cy} v18 a11 4 0 0 0 22 0 v-18" ${k.both('accent-subtle', 'accent')}/>`;
        o += `<ellipse cx="${cx}" cy="${cy}" rx="11" ry="4" ${k.both('accent-subtle', 'accent')}/>`;
        o += k.text(442, y + 22, r.name, { size: 11, weight: 500 });
        o += k.text(442 + r.name.length * 6.6 + 12, y + 22, r.tech, { size: 9.5, mono: true, role: 'accent' });
        o += k.text(442, y + 38, r.note, { size: 9.5, role: 'text-2' });
        if (kd) {
          o += k.text(W - 22, y + 22, kd.kind, { size: 8.5, mono: true, upper: true, role: 'text-3', anchor: 'end' });
          o += k.text(W - 22, y + 38, kd.why, { size: 8.5, role: 'text-3', anchor: 'end' });
        }
        o += '</g>';
      });
      return o;
    },
  };
}
