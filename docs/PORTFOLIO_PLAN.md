# Keyur Hirpara — Portfolio Build & Launch Plan

> Status: **Live at https://hkingstar1516.github.io/HKingStar/portfolio/** as a single page (About, Experience, Projects with case-study pop-ups, Skills, Research, Contact). §4 below describes the earlier multi-page plan.
> Implementation note: shipped with hand-written token CSS and vanilla TypeScript instead of Tailwind and React islands (smaller JS, no config), and `.md` content instead of MDX (frontmatter carries all structure).
> Remaining: enable Pages + merge to `main` (Phase 6 launch), assets in §10, Phase 7 growth items.
> Repo: `hkingstar1516/HKingStar` · Branch: `claude/lucid-faraday-w9t3s8`

---

## 1. Goal

Ship a fast, credible, live personal portfolio that positions Keyur Hirpara as a
**Senior Generative AI Engineer — agentic AI & LLM systems**, and turns
recruiter and client visits into interviews and contact requests.

**Success criteria**

| Metric | Target |
|---|---|
| Live on a public URL with HTTPS | Day 1 of the build (deploy pipeline first) |
| Lighthouse (Perf / A11y / Best-practices / SEO) | ≥ 95 on all four, mobile |
| Core Web Vitals | LCP < 1.5 s, CLS < 0.05, INP < 200 ms |
| JS shipped on home page | < 80 KB gzipped |
| Accessibility | WCAG 2.2 AA (axe: 0 violations) |
| Time for a recruiter to find "what he does + proof + contact" | < 10 seconds, above the fold |
| Content check | 0 denylisted terms in the built site (CI-enforced; denylist kept in a repository secret) |

---

## 2. Content inventory

| Input | Gives the site |
|---|---|
| Resume (Nov 2026) | Summary, skills, Capgemini experience (5 client engagements), research, independent projects, education, awards |
| Design dossiers: ARGUS, GSA-SIP | Architecture, components, measured results of the built phases |
| Design dossier: BioAI | Engines built, agent system, platform design |
| Design dossiers: VITA, PRAXIS, MOTUS | Platform architectures and specifications |
| Capability notes: applied AI, simulation / XR / digital twins | The "What I build" section |

**Build status (drives the badges in §5.3):** ARGUS and GSA-SIP have built
phases with measured numbers. BioAI has its core engines built. VITA, PRAXIS
and MOTUS are platform architectures and specifications. Every project carries
its real status, so every claim on the site survives a deep technical
follow-up in an interview.

---

## 3. Positioning & messaging

**Headline:** Keyur Hirpara — Senior Generative AI Engineer

**One-liner (hero):** I build agentic AI systems that hold up in production —
multi-agent orchestration, agentic memory, LLM evaluation and sovereign,
on-prem deployment.

**Proof strip (under the hero, mono numerals):**

- 4+ years shipping GenAI · Capgemini Engineering
- Peer-reviewed — RASSE 2025 (stateful chain-of-reasoning for surgical robotics)
- 91.0% recall at 0.00% false positives — air-gapped agentic WAF on one GPU
- 672-test LLM regression suite in CI · 83% less memory · 45 → 6 min
- 4× GEM + 2× WOW awards · Rank 56 of 10,000+ in the Global Data Science Challenge

**Audiences**

| Audience | Needs to see | Where |
|---|---|---|
| Recruiter / HR (30-second scan) | Title, years, domains, employer, awards, resume PDF, contact | Hero, proof strip, "Resume" in nav |
| Hiring manager / tech lead | Real architecture, trade-offs, measured results, own role | Case studies |
| Founder / client | What you can build for them, examples, how to reach you | "What I build", contact |

**Voice:** first person, plain, specific, numbers over adjectives. No hype words
("revolutionary", "cutting-edge"). Every metric states its conditions
(e.g. "on a single NVIDIA A2").

---

## 4. Information architecture

```
/                     Home
/work                 All projects (filterable grid)
/work/<slug>          Case study (one per project)
/experience           Capgemini timeline + awards
/research             RASSE 2025 paper + R&D work
/about                Story, skills matrix, education, certifications
/resume               HTML resume + PDF download
/contact              Contact form + links
/writing              Blog (phase 7 — 3 starter posts)
/404, /rss.xml, /sitemap-index.xml, /robots.txt
```

**Primary nav (max 5):** Work · Experience · Research · About · Contact —
plus a "Resume" button (secondary) and a theme toggle.

### Home page sections (in order)

1. **Hero** — name, title, one-liner, CTAs: *View work* (primary), *Download resume* (secondary). Availability line ("Open to senior GenAI / agentic-AI roles").
2. **Proof strip** — the 5 numbers above.
3. **Featured work** — 4 cards: ARGUS, MOP Agent (LLM CI), Medical Log RCA (RASSE), GSA-SIP.
4. **What I build** — 6 capability tiles: Agentic systems & copilots · RAG & agentic memory · LLM evaluation & guardrails · Fine-tuning & local serving · AI security · Simulation, XR & digital twins.
5. **Experience teaser** — Capgemini, 2023–present, 3 bullets + link.
6. **Research** — RASSE 2025 card + "LLMs from scratch" card.
7. **Stack** — grouped chips (LangGraph, MCP, vLLM, Qwen3, Qdrant, Neo4j, Kubernetes, Rust…).
8. **Contact CTA** — one sentence + email button + LinkedIn / GitHub.

---

## 5. Content plan

### 5.1 Project roster

| # | Project (public title) | Category | Status badge | Context |
|---|---|---|---|---|
| 1 | **MOP Agent — LLM evaluation & testing in CI/CD** | LLMOps & Eval | Running in CI | Capgemini |
| 2 | **A-MEM — agentic in-vehicle climate control** | Agentic AI · Automotive | Built | Capgemini |
| 3 | **Medical-device log intelligence & root-cause analysis** | Agentic AI · Healthcare | Built · Published | Capgemini + RASSE 2025 |
| 4 | **User-persona prediction & dynamic QoS** | ML · Networking | Built | Capgemini |
| 5 | **GenAI unit-test generation, compilation & debugging** | Agentic AI · Dev tools | Built | Capgemini |
| 6 | **ARGUS — air-gapped agentic-AI cyber-defence** | AI Security | Built & measured | Independent |
| 7 | **GSA-SIP — climate & geo-intelligence digital twin** | Climate & Geo AI | Built & measured | Independent |
| 8 | **BioAI — multi-agent bioinformatics & health platform** | Bio & Health AI | Core built | Independent |
| 9 | **Agentic AI HRMS** | Agentic AI · Enterprise | Built | Independent |
| 10 | **VITA — medical simulation & healthcare-AI platform** | Simulation & XR | System design | Independent |
| 11 | **PRAXIS — industrial AI + XR maintenance platform** | Simulation & XR | System design | Independent |
| 12 | **MOTUS — universal vehicle-operator simulation** | Simulation & XR | System design | Independent |
| R1 | **Stateful chain-of-reasoning for surgical robotics (RASSE 2025)** | Research | Published | — |
| R2 | **LLMs from scratch** (decoder-only, RoPE, GQA, INT4/INT8 QAT, multi-GPU) | Research | R&D | — |
| R3 | **Multimodal web generation** (SDXL + Phi-3.5 Vision → HTML/CSS/JS, agent refinement loop) | Research | R&D | — |
| R4 | **Agentic framework benchmark** (LangGraph vs CrewAI vs AutoGen vs Strands, MCP, A-MEM) | Research | R&D | — |

Capgemini client work (#1–#5) appears under Experience **and** as case studies.
Client names stay anonymous ("Tier-1 telecom client", "surgical-device maker").

**Work grid filters:** All · Agentic AI · LLMOps & Eval · AI Security ·
Climate & Geo · Bio & Health · Simulation & XR · Research.

### 5.2 Case-study template (every `/work/<slug>` page)

1. **Header** — title, one-line summary, status badge, role, timeframe, stack chips.
2. **The problem** — 2–3 sentences, user pain in plain words.
3. **Constraints** — e.g. air-gapped, single GPU, FDA reporting, embedded Rust.
4. **What I built** — architecture diagram (SVG, theme-aware) + 4–6 bullets.
5. **Key decisions & trade-offs** — 3 short "Why X over Y" blocks. (What senior interviewers read first.)
6. **Results** — metric cards, each with its conditions.
7. **Responsible-AI boundary** — the safety line the system keeps (defensive-only, decision support, training-only, human approval).
8. **What's next** — 2–3 lines; roadmap items marked *design target*.
9. **Prev / next project** navigation.

### 5.3 Status badges

| Badge | Meaning |
|---|---|
| **Running in CI / Shipped** | Used by a real team today |
| **Built & measured** | Implemented, with measured numbers on stated hardware |
| **Core built** | Main engines exist; product layer designed, not finished |
| **System design** | Architecture and specification; not built |
| **Published** | Peer-reviewed output |

Roadmap-scale counts ("121 domains", "~755 agents", "186 domains") are not used
as headline numbers: they read as implausible for one engineer and invite
skepticism. Case studies go deep on the built phases and give the roadmap one
short paragraph.

### 5.4 Key facts per flagship

**ARGUS — air-gapped agentic-AI WAF + autonomous SOC**
- Verify-before-serve edge: every request is held and verified before it reaches the origin; fails closed.
- 26-agent LangGraph mesh on local Qwen3-8B-AWQ served by vLLM; 15 MCP tool servers; deterministic zero-false-positive guards (a block must be grounded in a request-derived indicator).
- Measured on one NVIDIA A2: **91.0% recall over 3,551 blind attacks, 0.00% false positives over 638,682 legitimate requests**, ~799 req/s fast lane; prompt injection 98.6%, jailbreak 100%, tool injection 100%.
- Data: OpenSearch, Qdrant, Neo4j, Valkey, Kafka; Kubernetes + air-gapped Helm.
- Licence-clean engineering: CycloneDX SBOM + model-BOM, CI gate blocking SSPL/BSL/linked-AGPL (MinIO → SeaweedFS, Redis → Valkey, Vault → OpenBao, Kong → Envoy).
- Boundary: defensive only; red-teaming limited to authorised breach-and-attack simulation of the operator's own estate.

**GSA-SIP — climate & geo-intelligence digital twin**
- GPU flood simulation (Delft3D FM / SFINCS / SCHISM): 10 km² at 10 m in < 5 min with P10/P50/P90 rasters; 1,000 runs per 24 h, zero failures.
- Fourier Neural Operator surrogate trained on 50,000 SFINCS runs: what-if sliders update inundation in < 2 s (TensorRT p99 < 1 s).
- Wildfire (GPU perimeter + SAM 2 burn scars), seismic PSHA (OpenQuake, isolated), 100-member cyclone ensembles in < 10 min, drought, urban heat, coastal sea-level rise to 2100 across 4 SSPs.
- Digital twin (Eclipse Ditto); IoT bridges (MQTT / OPC-UA / Modbus / AIS) into Kafka + QuestDB at 10K msg/s; CesiumJS globe at 60 fps with 15 layers.
- Stack: LangGraph, FastAPI, vLLM, Langfuse, OPA; STAC / COG / Zarr, PostGIS, Apache AGE, Kubernetes, Cilium zero-egress.
- Boundary: decision support only; public warnings are issued by the authorised agency; physics never depends on an LLM.

**BioAI** — ESM-2 / ProtT5 protein embeddings; VCF / 23andMe variant pipeline with QC and GRCh38 normalisation; RAG over PubMed / bioRxiv plus a Neo4j knowledge graph; A-MEM four-type memory; 8-agent LangGraph swarm over MCP (GATEKEEPER → VERDICT → FOLD → WEAVE → SCHOLAR → COMPASS → SCRIBE → AUDITOR); 3Dmol.js variant viewer with pLDDT colouring. Boundary: research use only.

**VITA / PRAXIS / MOTUS (system design)** — architecture showcases: layered
diagram, core engine choices and why (UE5 + Pulse physiology; Unity 6 +
RT-DETR / SAM 2 inspection + RAG copilot; UE5 + JSBSim / Project Chrono / PX4 +
FMI 3.0 bring-your-own-model + CIGI / DIS / HLA interop), AI spine, safety
boundaries (training-only, never inside a safety loop, no weapons content),
licence-clean component choices.

### 5.5 Publishing rules

- No client names, confidential data, source code or internal configuration.
- Every metric states hardware and conditions; targets are labelled *design target*.
- Screenshots are scrubbed of names and metadata (EXIF stripped at build).
- A CI step fails the build if any term from the `CONTENT_DENYLIST` repository secret appears in `src/` or `dist/`.
- `ecc:opensource-sanitizer` agent pass before launch (names, secrets, PII).

### 5.6 Consistency fixes (resume ↔ site)

| Item | Resume | Measured build records | Action |
|---|---|---|---|
| ARGUS agent count | 27 specialist agents | 26-agent mesh (22 of 26 observed firing live) | Use 26 on the site; update the resume |
| ARGUS tools | 260+ security tools via MCP | 15 MCP tool servers | "15 MCP tool servers wrapping 260+ tools" if accurate, else "15 MCP tool servers" |
| Phone number | On resume | — | Not published on the site (spam); email + form only |

---

## 6. Design system

Generated with the **ui-ux-pro-max** skill, then tuned for a technical,
dark-first identity.

- **Style:** dark-first, precise, "engineering notebook" — grid hairlines, mono labels, restrained motion. Light theme fully supported.
- **Pattern:** Trust & Authority (proof before ask) + Portfolio Grid (filterable work).
- **Typography:** Inter (UI & body) + JetBrains Mono (labels, metrics, code), self-hosted via `@fontsource`, `font-display: swap`. Scale 12 / 14 / 16 / 18 / 24 / 32 / 48 / 64. Body 16–18 px, line-height 1.6, max 70 ch.
- **Colour tokens (dark):** bg `#0B1120`, surface `#111827`, card `#161F33`, border `rgba(255,255,255,.08)`, text `#F8FAFC`, muted `#94A3B8`, accent `#22D3EE` (cyan, "signal"), accent-2 `#22C55E` (measured / success), warning `#F59E0B` (design-target badges). Light theme: bg `#FAFAFA`, text `#09090B`, accent `#0E7490`. All text pairs checked ≥ 4.5:1.
- **Icons:** Lucide (SVG), 1.5 px stroke, no emoji.
- **Motion:** 150–300 ms, ease-out on enter, faster exit; scroll reveal with 40 ms stagger; View Transitions between pages; all off under `prefers-reduced-motion`.
- **Signature element:** architecture diagrams drawn as theme-aware inline SVG with the same tokens — the site's visual identity *is* system diagrams.
- **Avoid:** template look, gradient-blob heroes, stock 3D art, emoji, carousels, auto-playing video.

The design system is persisted as `design-system/MASTER.md` at the start of the
build so every page follows it.

---

## 7. Technical architecture

| Concern | Choice | Why |
|---|---|---|
| Framework | **Astro 5** + TypeScript | Static HTML by default, near-zero JS, content collections + MDX — ideal for case studies; React islands only where needed |
| Styling | Tailwind CSS v4 + CSS custom-property tokens | Token-driven light / dark themes |
| Content | MDX in `src/content/` with typed (zod) schemas | One file per project; status, metrics and stack are typed fields |
| Interactivity | Small React islands: work filter, ⌘K command palette, theme toggle | Keeps home JS < 80 KB |
| Diagrams | Hand-built SVG components for the 6 flagships; Mermaid pre-rendered at build for the rest | Crisp, themeable, accessible (`<title>` / `<desc>`) |
| Search | Pagefind (static), phase 7 | No backend |
| Contact form | Web3Forms or Formspree free tier + `mailto:` fallback | No server to run |
| SEO | `@astrojs/sitemap`, RSS, canonical URLs, JSON-LD (`Person`, `ScholarlyArticle`, `CreativeWork`), per-page OG images generated at build | Rank for "Keyur Hirpara" and "agentic AI engineer" |
| Analytics | Cloudflare Web Analytics or GoatCounter (cookie-less) | No consent banner |
| Hosting | **GitHub Pages via GitHub Actions** (default); alternatives Cloudflare Pages / Vercel | Free; deploys on every push to `main` |
| Domain | Custom domain recommended (e.g. `keyurhirpara.dev`, ~US$12/yr) | Professional, portable across hosts |
| Quality gates | `astro check`, ESLint, Prettier, Playwright smoke + axe, Lighthouse CI, lychee link check, denylist check | Every PR stays green |

### Repository layout

```
.
├── astro.config.mjs
├── package.json
├── design-system/MASTER.md
├── docs/PORTFOLIO_PLAN.md
├── public/                 resume.pdf, favicons, og/, images/
├── src/
│   ├── content/
│   │   ├── config.ts       zod schemas (project, experience, research, post)
│   │   ├── projects/*.mdx
│   │   ├── research/*.mdx
│   │   ├── experience/*.md
│   │   └── posts/*.mdx
│   ├── components/         Hero, ProofStrip, ProjectCard, StatusBadge, MetricCard,
│   │                       ArchDiagram/*, Timeline, SkillMatrix, ContactForm, CommandPalette
│   ├── layouts/            Base, CaseStudy, Page
│   ├── pages/              index, work/, experience, research, about, resume, contact, 404, rss.xml
│   └── styles/tokens.css
├── tests/                  Playwright (smoke, a11y, links)
└── .github/workflows/      ci.yml, deploy.yml
```

---

## 8. Build phases

Each phase ends with a deploy, so the site is live from Phase 1 onwards.

### Phase 0 — Decisions & assets (Keyur)
- [ ] Answer decisions D1–D6 (§11).
- [ ] Send assets (§10).

### Phase 1 — Foundation & live pipeline
- [ ] Scaffold Astro + TypeScript + Tailwind + MDX; persist the design system.
- [ ] Tokens, base layout, nav, footer, theme toggle, skip link, 404.
- [ ] `ci.yml` (build, type-check, lint, denylist check) + `deploy.yml` (GitHub Pages).
- [ ] **First live deploy** with a holding home page.

### Phase 2 — Content
- [ ] Content schemas; 12 project case studies + 4 research entries.
- [ ] Experience timeline, awards, education, certifications.
- [ ] HTML resume page + ATS-friendly PDF.
- [ ] Copy-edit pass for voice and AI-sounding phrasing.

### Phase 3 — Visual system & pages
- [ ] Home (8 sections), Work grid with filters, case-study layout, About, Research, Contact.
- [ ] Architecture SVG diagrams: ARGUS, GSA-SIP, BioAI, MOP Agent, Medical RCA, A-MEM; Mermaid for the rest.
- [ ] Per-page OG images, favicons, social cards.

### Phase 4 — Interaction polish
- [ ] Scroll reveals, View Transitions, ⌘K command palette, filter animations (reduced-motion safe).
- [ ] Optional "agent trace replay" on ARGUS / Medical RCA pages: animates a recorded agent run step by step. Uses **real exported traces only** (Langfuse / LangSmith JSON); otherwise labelled "illustrative".

### Phase 5 — Quality gates
- [ ] Accessibility audit (WCAG 2.2 AA, keyboard, screen reader).
- [ ] SEO audit (meta, JSON-LD, sitemap, canonical, heading order).
- [ ] Performance budget (Lighthouse ≥ 95, Core Web Vitals targets).
- [ ] Cross-device QA at 375 / 768 / 1024 / 1440 px, both themes.
- [ ] Sanitiser + denylist pass; link check.
- [ ] Full code review.

### Phase 6 — Launch
- [ ] Custom domain + HTTPS; Google Search Console + sitemap submission.
- [ ] Analytics on.
- [ ] Resume, LinkedIn (featured link + headline) and GitHub profile README point to the site.
- [ ] LinkedIn launch post (draft provided).

### Phase 7 — Growth (after launch, optional)
- [ ] `/writing` with 3 starter posts: "Cutting LLM-eval CI memory by 83%", "Zero-false-positive guardrails for LLM agents", "A-MEM: agentic memory in practice".
- [ ] **"Ask my portfolio"** — a small RAG assistant over the site's own content (Cloudflare Worker + Claude Haiku API, rate-limited, no personal-data logging). A live demo of the exact skill on offer. Needs an API key and a spend cap.

---

## 9. Skills, plugins & agents per phase

| Phase | Skills / plugins | Agents |
|---|---|---|
| Plan | `ui-ux-pro-max` (design system — done), `ecc:plan`, `product-management:write-spec` | `ecc:planner` |
| Content | `ecc:brand-voice`, `ecc:article-writing`, `ecc:content-engine` | `voltagent-biz:technical-writer`, `voltagent-biz:content-quality-editor` (strips AI-sounding copy), `ecc:opensource-sanitizer` |
| Design | `ui-ux-pro-max` (`--persist`), `ecc:frontend-design-direction`, `ecc:design-system`, `anthropic-skills:theme-factory`, `ecc:make-interfaces-feel-better`, Figma MCP (optional mockups) | `voltagent-core-dev:ui-designer` |
| Build | `ecc:frontend-patterns`, `ecc:vite-patterns`, `ecc:motion-foundations`, `ecc:motion-patterns`, `ecc:react-patterns`, `dataviz` (metric cards), `ecc:documentation-lookup` / Context7 MCP (Astro & Tailwind docs) | `voltagent-core-dev:frontend-developer`, `voltagent-lang:typescript-pro` |
| Quality | `ecc:frontend-a11y`, `accessibility-compliance:wcag-audit-patterns`, `ecc:seo`, `ecc:browser-qa`, `ecc:e2e-testing`, Playwright MCP, `code-review`, `security-review`, `ecc:verification-loop` | `ecc:a11y-architect`, `ecc:seo-specialist`, `ecc:performance-optimizer`, `accessibility-compliance:ui-visual-validator`, `ecc:code-reviewer` |
| Deploy | `ecc:deployment-patterns`, `ecc:github-ops`, GitHub MCP | `voltagent-infra:deployment-engineer` |
| Launch & growth | `ecc:social-publisher`, `ecc:crosspost`, `ecc:marketing-campaign`, `claude-api` (optional AI assistant) | `ecc:marketing-agent`, `voltagent-data-ai:llm-architect` |

---

## 10. Assets needed

| Asset | Why | Required? |
|---|---|---|
| Professional headshot (square, ≥ 800 px) | Hero / About, trust | Strongly recommended |
| Screenshots or short recordings: ARGUS SOC console, GSA-SIP globe, BioAI 3D viewer, MOP Agent merge-request report (no client names or confidential data) | Visual proof beats text | Strongly recommended |
| RASSE 2025 paper link / DOI / PDF | Research page + JSON-LD | Required |
| Award and certificate links (GEM, WOW, Global Data Science Challenge, AWS, IBM) | Proof | Recommended |
| LinkedIn URL; which GitHub account to show (`keyurhirpara` or `hkingstar1516`) | Contact + footer | Required |
| Public repos to link (if any) | Code proof | Optional |
| Exported agent traces (Langfuse / LangSmith JSON) | Trace-replay feature | Optional |
| Domain name | Launch | Optional (D2) |

---

## 11. Decisions (recommended defaults)

| # | Decision | Recommended default |
|---|---|---|
| D1 | Hosting | **GitHub Pages from this repo** (free). One click: *Settings → Pages → Source: GitHub Actions*. Repo must be public, or on GitHub Pro. |
| D2 | Domain | Buy **`keyurhirpara.dev`** (or `.com`); use the free GitHub Pages URL until then. |
| D3 | Project titles | Lead every card with a **descriptive title** ("Air-gapped agentic-AI firewall"); codename (ARGUS, GSA-SIP, …) secondary. |
| D4 | Role per platform project | Per project: **solo build / led a team / architected** — case-study wording must match what can be defended in an interview. |
| D5 | Launch scope | All 12 projects + research; system-design projects grouped under "Platform architecture". |
| D6 | Optional AI assistant | Defer until after launch. |

---

## 12. Definition of done

- Site live on HTTPS at the chosen URL, deploying automatically from `main`.
- All pages in §4 exist; 12 case studies + 4 research entries published with correct status badges.
- Lighthouse ≥ 95 ×4 on mobile for Home, Work and one case study; axe 0 violations.
- Denylist check green; sanitiser report PASS.
- Resume PDF, LinkedIn and GitHub profile all link to the site.
