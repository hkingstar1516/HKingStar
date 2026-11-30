// System design per project: agents, an example workflow, internal pipelines,
// data stores, tool families and models. Every item is taken from the project
// design documents or the resume. Example scenarios are labelled as examples;
// components that are designed but not built are marked "(planned)".

export interface Step {
  step: string;
  detail: string;
}
export interface Item {
  name: string;
  tech: string;
  note: string;
}
export interface Design {
  agents?: {
    caption: string;
    orchestrator: { name: string; role: string };
    groups: { name: string; role: string; members: string[] }[];
  };
  walkthrough?: { title: string; example: string; steps: { actor: string; action: string; detail: string }[] };
  pipelines?: { title: string; caption?: string; steps: Step[] }[];
  data?: { caption: string; items: Item[] };
  tools?: { caption: string; items: Item[] };
  models?: { caption: string; items: Item[] };
}

const guardrailFlow: Step[] = [
  { step: 'AI output', detail: 'any proposal from an agent' },
  { step: 'Policy check', detail: 'scope, safety and licence rules' },
  { step: 'Human gate', detail: 'a qualified person approves' },
  { step: 'Allow / block', detail: 'with a full trace' },
];

export const design: Record<string, Design> = {
  'argus-agentic-cyber-defence': {
    agents: {
      caption:
        'Analyst roles across the 28 built security domains (Phases 1–2). The live mesh runs 26 LangGraph agents on a local Qwen3-8B, with capped any-to-any hand-offs.',
      orchestrator: {
        name: 'Mesh router & verdict fusion',
        role: 'Sends each held request to the right analysts, caps hand-offs and fuses one corroborated verdict',
      },
      groups: [
        { name: 'Edge & application', role: 'What is the request trying to do?', members: ['Web application security', 'API security (BOLA / BFLA)', 'AppSec (SAST / DAST)', 'Attack-surface management'] },
        { name: 'Identity & cloud', role: 'Who is acting, and from where?', members: ['Identity & access', 'Cloud posture', 'SaaS posture', 'Insider threat'] },
        { name: 'Threat intelligence', role: 'Has this been seen before?', members: ['Threat intelligence', 'OSINT & recon', 'Threat hunting', 'Deception & honeypots'] },
        { name: 'Forensics & response', role: 'Prove it, contain it, report it', members: ['Malware analysis', 'Forensics & IR', 'Autonomous response', 'Compliance automation'] },
        { name: 'AI, OT & devices', role: 'Attack surfaces beyond the web', members: ['AI / LLM app security', 'OT / ICS protection', 'Email & anti-phishing', 'Mobile & device'] },
        { name: 'Data & supply chain', role: 'What could leak or be poisoned?', members: ['Data security & DLP', 'Software supply chain', 'Vulnerability management', 'Digital risk protection'] },
      ],
    },
    walkthrough: {
      title: 'A new web attack, held and then judged',
      example: 'Example scenario: an unseen request with an encoded SQL-injection payload reaches a customer API.',
      steps: [
        { actor: 'Attacker / user', action: 'Request', detail: 'An unseen request shape reaches the edge.' },
        { actor: 'Edge gateway', action: 'Hold', detail: 'Held before the origin, fails closed, never dropped.' },
        { actor: 'Detection engine', action: 'Scan', detail: 'Signatures and recursive decoding only produce evidence. They cannot block.' },
        { actor: 'Agent mesh', action: 'Reason', detail: 'Specialist analysts reason about the request and call real security tools over MCP.' },
        { actor: 'Zero-FP guards', action: 'Corroborate', detail: 'A block needs an indicator from the request, plus corroboration.' },
        { actor: 'Edge gateway', action: 'Enforce', detail: 'Threat → block. Benign → serve.' },
        { actor: 'Response', action: 'Contain', detail: 'A confirmed threat is contained: block, revoke, rate-limit.' },
        { actor: 'Origin app', action: 'Serve', detail: 'The origin only sees requests with a benign verdict.' },
        { actor: 'SOC console', action: 'Report', detail: 'A MITRE-tagged incident is written for the analyst.' },
      ],
    },
    pipelines: [
      {
        title: 'Edge gateway — verify before serve',
        steps: [
          { step: 'Request arrives', detail: 'held at the edge' },
          { step: 'Fast enforcement', detail: 'rate-limit, blocklist, session revoke' },
          { step: 'Signature scan', detail: 'evidence only, ~5–34 ms' },
          { step: 'Admission queue', detail: 'bounded, drops nothing' },
          { step: 'Warm-verdict cache', detail: 'payload-free benign repeats' },
          { step: 'Route to mesh', detail: 'new or unclear requests' },
          { step: 'Enforce', detail: 'serve benign · block + contain' },
          { step: 'Reconcile', detail: 'every request gets a full verdict' },
        ],
      },
      {
        title: 'Block guardrails',
        steps: [
          { step: 'Agent verdict', detail: 'leads, but does not decide alone' },
          { step: 'Name the token', detail: 'quote a specific attack indicator' },
          { step: 'Corroboration', detail: 'signature hit or grounded evidence' },
          { step: 'Evidence cap', detail: 'confidence capped at what the tools support' },
          { step: 'Signature floor', detail: 'weighted evidence can only raise risk' },
          { step: 'Fuse', detail: 'one final verdict' },
          { step: 'Block or serve', detail: 'grounded block, or default benign' },
        ],
      },
      {
        title: 'Autonomous response with human approval',
        steps: [
          { step: 'Confirmed threat', detail: 'corroborated verdict' },
          { step: 'Select playbook', detail: 'policy-bound SOAR' },
          { step: 'Reversible actions', detail: 'block IP, revoke session, automatic' },
          { step: 'Irreversible actions', detail: 'host isolation waits for approval' },
          { step: 'Execute', detail: 'with full audit' },
          { step: 'Auto-revert', detail: 'time-boxed rollback' },
          { step: 'Case & report', detail: 'incident record, regulator clocks' },
        ],
      },
    ],
    data: {
      caption: 'Everything stays on the box. Nothing leaves the premises.',
      items: [
        { name: 'Search, incidents & audit', tech: 'OpenSearch', note: 'Findings, incidents and the RAG store the analysts search' },
        { name: 'Vector memory', tech: 'Qdrant', note: 'Semantic memory for the agents' },
        { name: 'Threat graph', tech: 'Neo4j', note: 'Assets and attack paths, reached through an MCP server' },
        { name: 'Threat intelligence', tech: 'OpenCTI · MISP', note: 'On-box intelligence feeds' },
      ],
    },
    tools: {
      caption: '20 MCP tool servers give the agents real security tools. Copyleft tools run unmodified and isolated, as evidence-only services.',
      items: [
        { name: 'Network & host sensors', tech: 'Suricata · Zeek · Wazuh', note: 'Evidence, never verdicts' },
        { name: 'Detection rules', tech: 'YARA · Sigma', note: 'Licence filter excludes non-commercial rule sets' },
        { name: 'Forensics', tech: 'Volatility 3 · CAPEv2 · Velociraptor', note: 'Isolated services' },
        { name: 'Threat intel', tech: 'MISP', note: 'On-box intelligence' },
        { name: 'Case management', tech: 'DFIR-IRIS', note: 'Incident records' },
        { name: 'Vulnerability', tech: 'OpenVAS / Greenbone', note: 'Isolated scanner' },
      ],
    },
    models: {
      caption: 'One local model, constrained output, deterministic evidence around it.',
      items: [
        { name: 'Reasoning', tech: 'Qwen3-8B-AWQ on vLLM', note: 'Grammar-constrained structured verdicts; Apache-2.0 weights' },
        { name: 'Hardware', tech: '1× NVIDIA A2', note: 'The whole mesh on one mid-range GPU' },
        { name: 'Deterministic detection', tech: 'Signatures · recursive decode · baselines', note: 'Evidence the agents must cite' },
      ],
    },
  },

  'gsa-sip-climate-geo-intelligence': {
    agents: {
      caption:
        'Agents sit beside the physics, never inside it. They route analysis, fuse data and draft summaries; the solvers compute every hazard number, and a person approves anything that goes out.',
      orchestrator: { name: 'Agent API', role: 'Routes each analysis task to a domain agent on vLLM (three model servers behind LiteLLM)' },
      groups: [
        { name: 'Hazard', role: 'Which perils threaten this place?', members: ['Hazard agent', 'Flood agent', 'Wildfire agent', 'Water agent'] },
        { name: 'Earth observation', role: 'What changed on the ground?', members: ['Change-detection agent', 'Ground-truth agent'] },
        { name: 'Fusion', role: 'Bring the evidence together', members: ['Data-fusion agent', 'RAG over documents (Qdrant)'] },
        { name: 'People', role: 'Approve what leaves the platform', members: ['Analyst approves alerts and reports'] },
      ],
    },
    walkthrough: {
      title: 'A flood question, from data to decision',
      example: 'Example scenario: a portfolio owner asks how deep a 1-in-100-year flood would be at their sites.',
      steps: [
        { actor: 'Analyst', action: 'Ask', detail: 'Picks the sites, the peril and the return period.' },
        { actor: 'Data', action: 'Prepare', detail: 'Terrain, rainfall and forecasts are gathered; HydroMT builds the model domain.' },
        { actor: 'Orchestrator', action: 'Schedule', detail: 'Argo Workflows queue the run; KEDA scales workers.' },
        { actor: 'Solver', action: 'Simulate', detail: 'SFINCS or Delft3D FM computes flood depth.' },
        { actor: 'Scoring', action: 'Quantify', detail: 'P10 / P50 / P90 depths, loss and a confidence score per site.' },
        { actor: 'Agents', action: 'Explain', detail: 'Summarise the result and draft the report text.' },
        { actor: 'Analyst', action: 'Approve', detail: 'Nothing is sent until a person signs off.' },
      ],
    },
    pipelines: [
      {
        title: 'Flood simulation (built)',
        steps: [
          { step: 'Scenario', detail: 'peril, place, return period, climate scenario' },
          { step: 'Domain', detail: 'HydroMT builds the mesh from terrain' },
          { step: 'Solver', detail: 'SFINCS or Delft3D FM, run as isolated processes' },
          { step: 'Post-process', detail: 'flood depth from the solver output' },
          { step: 'Uncertainty', detail: 'P10 / P50 / P90 depth maps' },
          { step: 'Loss & confidence', detail: 'catastrophe loss and a confidence score' },
        ],
      },
      {
        title: 'Orchestration (built)',
        steps: [
          { step: 'Submit', detail: 'single or bulk, with a credit check first' },
          { step: 'Queue', detail: 'Argo Workflows on Kubernetes' },
          { step: 'Scale', detail: 'KEDA adds workers as the queue grows' },
          { step: 'Checkpoint', detail: 'long runs resume after a failure' },
          { step: 'Events', detail: 'progress on Kafka' },
        ],
      },
      {
        title: 'Satellite and weather data (built, partly stubbed)',
        steps: [
          { step: 'Forecasts', detail: 'NOAA HRRR every 3 hours' },
          { step: 'Climate', detail: 'CMIP6 scenarios' },
          { step: 'AI weather', detail: 'daily ensemble job, stub until GPUs are wired' },
          { step: 'Imagery', detail: 'segmentation and change detection on CPU' },
          { step: 'Damage', detail: 'Detectron2 damage detection' },
        ],
      },
    ],
    data: {
      caption: 'What the team deployed. Open formats (STAC, COG, Zarr) keep results portable.',
      items: [
        { name: 'Result maps', tech: 'MinIO', note: 'Flood-depth rasters and other run outputs' },
        { name: 'Document vectors', tech: 'Qdrant', note: 'RAG for the agents' },
        { name: 'Agent cache', tech: 'Valkey', note: 'Short-lived agent state' },
        { name: 'Relationship graph', tech: 'ArangoDB', note: 'Links between assets, hazards and documents' },
        { name: 'Run events', tech: 'Kafka', note: 'Simulation progress from the orchestrator' },
      ],
    },
    models: {
      caption: 'Physics computes the numbers; models only explain them.',
      items: [
        { name: 'Flood physics', tech: 'SFINCS · Delft3D FM', note: 'Deterministic solvers' },
        { name: 'Image models', tech: 'Detectron2 · segmentation', note: 'Damage and change detection on CPU' },
        { name: 'Agent LLMs', tech: 'vLLM (3 servers) · LiteLLM', note: 'Route, explain and draft; never compute hazard values' },
        { name: 'Embeddings', tech: 'Text Embeddings Inference', note: 'For document search' },
        { name: 'AI weather (planned)', tech: 'GraphCast · NeuralGCM · Aurora · FourCastNet', note: 'Hooks exist; runtimes not yet wired' },
      ],
    },
  },

  'bioai-multi-agent-bioinformatics': {
    agents: {
      caption:
        'A LangGraph planner fans the question out to specialist agents that run in parallel lanes. Each agent may only use the tools in its scope, enforced by the MCP gateway, and every agent proposes; only a scientist approves.',
      orchestrator: { name: 'Planner', role: 'Splits a research question into parallel agent lanes, with a token budget and human approval for costly plans (H1)' },
      groups: [
        { name: 'Intake & safety', role: 'Is this a research question?', members: ['Intake & Safety Gate'] },
        { name: 'Evidence gatherers', role: 'Find what is known', members: ['Literature', 'Genomics', 'Protein', 'Pathway & Disease', 'Chemistry & Drug', 'Clinical Trials'] },
        { name: 'Checkers', role: 'Is every claim supported?', members: ['Evidence Validator', 'Scientific Critic'] },
        { name: 'Synthesis', role: 'What follows, and what is still unknown?', members: ['Hypothesis & Gap', 'Report'] },
        { name: 'Graph', role: 'Keep the knowledge graph honest', members: ['KG Curator (deterministic)'] },
        { name: 'Specialist labs', role: 'Deeper work on demand', members: ['Visualisation', 'Simulation', 'Reaction mechanist', 'Process economist', 'Literature watcher'] },
      ],
    },
    walkthrough: {
      title: 'One research question, end to end',
      example: 'A real run from the platform: “What is known about LRRK2 G2019S in Parkinson disease?”',
      steps: [
        { actor: 'Intake & Safety Gate', action: 'Screen', detail: 'Checks it is a research question, not a question about one person’s care.' },
        { actor: 'Planner', action: 'Plan', detail: 'Splits the question into literature, genomics and protein lanes.' },
        { actor: 'Specialist agents', action: 'Gather', detail: 'Call PubMed, ClinVar, UniProt and others through the MCP gateway; every result carries its provenance.' },
        { actor: 'Evidence Validator', action: 'Check', detail: 'Re-fetches each citation, confirms the quoted passage and grades the evidence E1–E6.' },
        { actor: 'Scientific Critic', action: 'Challenge', detail: 'Lists objections by severity. Here 3 claims were validated, 1 held as candidate, 2 rejected.' },
        { actor: 'Hypothesis & Gap', action: 'Propose', detail: 'A hypothesis with its confidence, the research gap and a suggested experiment.' },
        { actor: 'Scientist', action: 'Review (H2)', detail: 'Approves or rejects with a reason. No gate is ever auto-approved.' },
        { actor: 'Report', action: 'Release (H3)', detail: 'Released only after sign-off.' },
      ],
    },
    pipelines: [
      {
        title: 'Anti-fabrication',
        caption: 'Measured: 0 invented citations reached the end of the pipeline, and every real one was kept.',
        steps: [
          { step: 'Claim', detail: 'made by an agent' },
          { step: 'Own IDs only', detail: 'may cite only what its own tools returned' },
          { step: 'Passage check', detail: 'quoted text must exist in the tool output' },
          { step: 'Re-resolve', detail: 'the citation is fetched again' },
          { step: 'Retraction check', detail: 'withdrawn papers are rejected' },
          { step: 'Grade', detail: 'evidence level E1–E6 and a readable confidence' },
        ],
      },
      {
        title: 'Hybrid retrieval',
        caption: 'Measured on a frozen benchmark: recall@10 0.98, MRR 1.0, nDCG@10 0.73.',
        steps: [
          { step: 'Query', detail: 'from an agent' },
          { step: 'Dense search', detail: 'Qdrant, all-MiniLM-L6-v2 vectors' },
          { step: 'Full-text search', detail: 'PostgreSQL' },
          { step: 'Fuse', detail: 'Reciprocal Rank Fusion, k = 60' },
          { step: 'Rerank', detail: 'top 20, with a per-paper diversity cap' },
        ],
      },
      {
        title: 'Tool gateway',
        steps: [
          { step: 'Agent asks', detail: 'a named tool, with arguments' },
          { step: 'Scope check', detail: 'is this tool allowed for this agent?' },
          { step: 'Quotas', detail: '150 calls per run, 40 per agent' },
          { step: 'Call', detail: 'rate-limited, egress allow-listed' },
          { step: 'Scan', detail: 'prompt-injection check on the result' },
          { step: 'Envelope', detail: 'provenance attached, audit logged' },
        ],
      },
    ],
    data: {
      caption: 'Each tenant is isolated in the database with row-level security.',
      items: [
        { name: 'Runs, claims & checkpoints', tech: 'PostgreSQL', note: 'Workflow state, evidence, audit and full-text search' },
        { name: 'Knowledge graph', tech: 'Neo4j', note: 'Assertions with required provenance; restricted licences blocked at write' },
        { name: 'Literature vectors', tech: 'Qdrant', note: 'Dense half of hybrid retrieval' },
        { name: 'Rate limits & cache', tech: 'Valkey', note: 'Per-source rate limits and tool-result cache' },
        { name: 'Sign-in', tech: 'Keycloak', note: 'OpenID Connect with PKCE, roles per route' },
      ],
    },
    tools: {
      caption: '26 MCP servers with 130+ tools, all reached through one gateway. Sources are licence-gated.',
      items: [
        { name: 'Literature', tech: 'PubMed · Europe PMC · bioRxiv', note: 'Search, metadata, open full text, retraction checks' },
        { name: 'Genomics', tech: 'Ensembl VEP · ClinVar · GWAS Catalog', note: 'Variants and their assertions' },
        { name: 'Protein', tech: 'UniProt · RCSB PDB · AlphaFold DB · STRING', note: 'Entries, structures, interactions' },
        { name: 'Pathway & disease', tech: 'Reactome · Open Targets', note: 'Membership, enrichment, associations' },
        { name: 'Chemistry & drug', tech: 'PubChem · ChEMBL · RDKit', note: 'Compounds, bioactivity, properties' },
        { name: 'Clinical', tech: 'ClinicalTrials.gov · openFDA', note: 'Trials, results and labels' },
      ],
    },
    models: {
      caption: 'Agents ask for a tier; configuration decides the model. It can run fully on a local model.',
      items: [
        { name: 'Route', tech: 'gpt-oss-20b or Qwen (hosted) → local Qwen 2.5 7B', note: 'Intake, routing, query expansion' },
        { name: 'Reason', tech: 'Qwen (hosted) → local Qwen 2.5 7B', note: 'Domain agents, critic, hypothesis, report' },
        { name: 'Extract', tech: 'Qwen (hosted) → local Qwen 2.5 7B', note: 'Strict JSON claim extraction, asked again if invalid' },
        { name: 'Embeddings', tech: 'all-MiniLM-L6-v2', note: '384 dimensions' },
      ],
    },
  },

  'agentic-sales-outreach-platform': {
    agents: {
      caption:
        '70 agents in eight hubs, on PydanticAI with typed output. 42 of them research through the platform’s own MCP server before writing. LangGraph gates hold anything that leaves the company for a person.',
      orchestrator: { name: 'Autopilot', role: 'Thinks, gates and acts within the autonomy level an admin sets; a sample always goes to a person' },
      groups: [
        { name: 'Catalogue', role: 'What do we sell, and with what proof?', members: ['Sales kit', 'Product documents', 'Approved claims'] },
        { name: 'Signal radar', role: 'Who needs it now?', members: ['Tenders', 'Funding calls', 'Job adverts', 'News'] },
        { name: 'Company data', role: 'Who are they, and who decides?', members: ['Company research', 'Real contacts (revealed on approval)', 'Account memory'] },
        { name: 'Outreach', role: 'Say something specific', members: ['Lead offer', 'Dossier & pitch', 'Client brief', 'Reply drafts'] },
        { name: 'Deals & partners', role: 'Move it to a decision', members: ['Call coach', 'Proposal', 'Contract', 'Partners'] },
        { name: 'Insights & control', role: 'Learn and stay in control', members: ['Lessons back to the kit', 'Approvals', 'Autonomy', 'Send pause'] },
      ],
    },
    walkthrough: {
      title: 'A salesperson’s day, 30 to 45 minutes',
      example: 'The routine the platform is built around; the agents do the preparation overnight and through the day.',
      steps: [
        { actor: 'Today', action: 'See what needs you', detail: 'Approvals, hot replies, tasks, calls and demos in one place.' },
        { actor: 'Approvals', action: 'Review drafts', detail: 'Read each first email, its client brief and each reply draft; approve, edit, ask for a rewrite or reject.' },
        { actor: 'Inbox', action: 'Answer replies', detail: 'When a client proposes a time, book it straight from the reply.' },
        { actor: 'Calendar', action: 'Prepare calls', detail: 'The call coach prepares each call from the account’s research.' },
        { actor: 'Pipeline', action: 'Move deals on', detail: 'A lost deal needs its reason, which feeds back into the sales kit.' },
      ],
    },
    pipelines: [
      {
        title: 'From signal to first email',
        steps: [
          { step: 'Signal', detail: 'a tender, funding call, job advert or news item' },
          { step: 'Match', detail: 'to a catalogue product and its sales kit' },
          { step: 'Research', detail: 'agents call the platform’s read-only MCP tools' },
          { step: 'Lead offer', detail: 'one offer per account' },
          { step: 'Brief & email', detail: 'every sentence tied to a source' },
          { step: 'Approve', detail: 'a person decides' },
          { step: 'Send', detail: 'in the recipient’s working hours' },
        ],
      },
      {
        title: 'Evidence-bound client brief',
        steps: [
          { step: 'Draft', detail: 'title, need, solution, flow, figures, next step' },
          { step: 'Source check', detail: 'request, approved claim or product document' },
          { step: 'Strip', detail: 'code removes unsupported sentences' },
          { step: 'Gap check', detail: 'title, product, 3+ deliverables, next step, no placeholders' },
          { step: 'One rewrite', detail: 'sent back to the writer with the gaps named' },
          { step: 'Show gaps', detail: 'anything still missing is shown with it' },
        ],
      },
      {
        title: 'Self-repair, every five minutes',
        steps: [
          { step: 'Check', detail: 'services, workers, model server, public link' },
          { step: 'Restart', detail: 'frozen services and silent workers' },
          { step: 'Wait safely', detail: 'agent jobs queue while the model is away' },
          { step: 'Renew', detail: 'the public tunnel if it stops answering' },
          { step: 'Tell', detail: 'admins get an in-app note and a phone push' },
        ],
      },
    ],
    data: {
      caption: 'One database for records, vectors, jobs and agent checkpoints.',
      items: [
        { name: 'Records, vectors & jobs', tech: 'PostgreSQL + pgvector', note: '101 tables, LangGraph checkpoints and Procrastinate job queue' },
        { name: 'Embeddings', tech: 'bge-m3', note: 'Runs locally for search and matching' },
        { name: 'Signatures & booking', tech: 'DocuSeal · Cal.com', note: 'Self-hosted e-signatures and meeting booking' },
        { name: 'Backups', tech: 'pgBackRest · restic', note: 'Nightly backup, weekly restore test' },
      ],
    },
    tools: {
      caption: 'Self-hosted services around the platform; nothing depends on an outside AI service.',
      items: [
        { name: 'Platform MCP server', tech: 'FastMCP', note: 'Read-only research tools for 42 agents and outside MCP clients' },
        { name: 'Translation', tech: 'OPUS-MT', note: 'Local English to Finnish, Swedish and Polish' },
        { name: 'Safety', tech: 'ClamAV · DMARC reports · injection guard', note: 'Attachments, email authentication, prompt injection' },
        { name: 'Operations', tech: 'Caddy · ntfy · Beszel · Umami', note: 'HTTPS, phone alerts, monitoring, analytics' },
      ],
    },
    models: {
      caption: 'A cost-capped router chooses the model for each agent call.',
      items: [
        { name: 'Default', tech: 'Qwen3.5-9B on vLLM', note: 'Local, on the company’s own GPU server' },
        { name: 'Optional', tech: 'Claude · Mistral', note: 'Only when switched on, under a monthly spend cap' },
        { name: 'Embeddings', tech: 'bge-m3', note: 'Local' },
      ],
    },
  },

  'agentic-hrms': {
    agents: {
      caption: 'A LangGraph coordinator sends each plain-language request to specialist agents. They share A-MEM knowledge memory.',
      orchestrator: { name: 'Coordinator', role: 'Plans the workflow and routes each step. HR approves every recommendation.' },
      groups: [
        { name: 'Hiring', role: 'From job to shortlist', members: ['Recruitment', 'Resume Parser', 'Candidate Matcher'] },
        { name: 'Scheduling & onboarding', role: 'From offer to day one', members: ['Interview Scheduler', 'Onboarding'] },
        { name: 'People operations', role: 'Ongoing support', members: ['Performance', 'HR Chatbot'] },
      ],
    },
    pipelines: [
      {
        title: 'Self-correcting agentic RAG',
        steps: [
          { step: 'Question', detail: 'policy or record lookup' },
          { step: 'Retrieve', detail: 'HR policies and records' },
          { step: 'Check support', detail: 'does the context answer it?' },
          { step: 'Re-query', detail: 'when it does not' },
          { step: 'Answer', detail: 'grounded in the documents' },
          { step: 'HR review', detail: 'a person reviews it' },
        ],
      },
    ],
  },

  'mop-agent-llm-evaluation': {
    pipelines: [
      {
        title: 'CI evaluation pipeline, end to end',
        steps: [
          { step: 'Push', detail: 'prompt, skill or code change' },
          { step: 'Select', detail: 'change-aware suites only' },
          { step: 'Shard', detail: '2 parallel shards' },
          { step: 'Bridge', detail: 'Node.js → one shared Python process' },
          { step: 'Call LLM', detail: 'Azure gateway (MSAL), 16 concurrent, 429 back-off' },
          { step: 'Judge', detail: 'LLM-as-a-judge + asserts, temperature 0' },
          { step: 'Cache', detail: 'complete answers only' },
          { step: 'Report', detail: 'JUnit XML → merge request' },
        ],
      },
    ],
  },

  'a-mem-vehicle-climate-agents': {
    agents: {
      caption: 'Four LLM agents coordinate one cabin action over shared A-MEM memory. Python orchestration sits on a Rust (Tokio) embedded layer.',
      orchestrator: { name: 'Orchestrator + verification hook', role: 'Coordinates the agents, picks a local or cloud LLM, and sends any action outside 18–32 °C back to its agent with the reason' },
      groups: [
        { name: 'Memory agent', role: 'Recalls linked context', members: ['Health profile', 'Comfort preferences', 'Weather & time patterns'] },
        { name: 'Blower agent', role: 'Sets fan speed for the agreed cabin action', members: [] },
        { name: 'Ventilation agent', role: 'Sets vents and airflow direction', members: [] },
        { name: 'Window agent', role: 'Sets window position', members: [] },
      ],
    },
    pipelines: [
      {
        title: 'A-MEM memory loop',
        caption: 'Zettelkasten-style notes. Memories are linked and evolve instead of being overwritten.',
        steps: [
          { step: 'Interaction', detail: '“I’m feeling cold”' },
          { step: 'Structured note', detail: 'each interaction stored' },
          { step: 'Link', detail: 'to related notes' },
          { step: 'Recall', detail: 'connected context for the agents' },
          { step: 'Decide', detail: 'one cabin action' },
          { step: 'Verify', detail: 'safety limits, e.g. 18–32 °C' },
          { step: 'Update', detail: 'memory evolves with the outcome' },
        ],
      },
    ],
    data: {
      caption: 'Agent memory backends and model routing.',
      items: [
        { name: 'Memory vectors', tech: 'Qdrant · ChromaDB', note: 'A-MEM note storage and retrieval' },
        { name: 'Local LLM', tech: 'Ollama', note: 'On-device model' },
        { name: 'Cloud LLMs', tech: 'OpenAI · Anthropic · Gemini APIs', note: 'Routed fallback' },
        { name: 'Tracing & guardrails', tech: 'LangSmith · NeMo Guardrails', note: 'Observability and safety' },
      ],
    },
  },

  'medical-device-log-rca': {
    agents: {
      caption: 'Five LangGraph agents in a stateful chain, each passing its findings on. Qwen 3 (8B) fine-tuned on device documentation and FDA MAUDE.',
      orchestrator: { name: 'LangGraph stateful chain', role: 'Carries the growing case context from agent to agent' },
      groups: [
        { name: 'Log Parser', role: 'Normalizes XML, JSON and binary device logs', members: [] },
        { name: 'Issue Detection', role: 'Isolates abnormal events in 10,000+ lines', members: [] },
        { name: 'Error Analysis', role: 'Matches error signatures to past incidents (hybrid RAG + re-ranking)', members: [] },
        { name: 'Root Cause Identification', role: 'Uses Bayesian reasoning over the chained context to find the fault and its fix', members: [] },
        { name: 'Compliance', role: 'Writes the report for FDA 21 CFR Part 820 and ISO 13485', members: [] },
      ],
    },
    pipelines: [
      {
        title: 'Hybrid retrieval over past incidents',
        steps: [
          { step: 'Error signature', detail: 'from the Error Analysis agent' },
          { step: 'Dense retrieval', detail: 'semantic match' },
          { step: 'BM25', detail: 'lexical match on codes' },
          { step: 'Merge', detail: 'hybrid candidate set' },
          { step: 'Re-rank', detail: 'cross-encoder' },
          { step: 'Evidence', detail: 'to the Root Cause agent' },
        ],
      },
    ],
    data: {
      caption: 'Knowledge base and models.',
      items: [
        { name: 'Incident knowledge base', tech: 'ChromaDB', note: '~230 curated logs, 20 unique incidents' },
        { name: 'Domain model', tech: 'Qwen 3 (8B), fine-tuned', note: 'Device documentation + FDA MAUDE' },
        { name: 'Service layer', tech: 'FastAPI · PostgreSQL · Redis', note: 'Pipeline service and storage' },
        { name: 'Tracing', tech: 'LangSmith', note: 'Agent-chain observability' },
      ],
    },
  },

  'genai-unit-test-generation': {
    agents: {
      caption: 'A four-stage LangGraph loop. Each stage is a node, and failures loop back.',
      orchestrator: { name: 'LangGraph loop', role: 'Repeats until tests compile, pass and reach coverage' },
      groups: [
        { name: 'Analyzer', role: 'Parses source code with Tree-sitter: signatures, types and branches', members: [] },
        { name: 'Generator', role: 'Writes unit tests with the LLM, based on the parse', members: [] },
        { name: 'Validator', role: 'Compiles and runs the tests', members: [] },
        { name: 'Optimizer', role: 'Feeds failures and RAG fixes (Stack Overflow, GitHub, docs) back to the LLM; raises coverage', members: [] },
      ],
    },
    pipelines: [
      {
        title: 'RAG-based error resolution',
        steps: [
          { step: 'Failure', detail: 'compile or test error' },
          { step: 'Retrieve', detail: 'Stack Overflow, GitHub, official docs' },
          { step: 'Fix', detail: 'LLM applies a grounded fix' },
          { step: 'Re-run', detail: 'Validator' },
          { step: 'Trace', detail: 'Langfuse + coverage dashboard' },
        ],
      },
    ],
  },

  'persona-prediction-dynamic-qos': {
    pipelines: [
      {
        title: 'MLOps loop',
        steps: [
          { step: 'Live signals', detail: '15+ per user' },
          { step: 'Features', detail: 'streaming, within milliseconds' },
          { step: 'LSTM', detail: 'persona classification' },
          { step: 'QoS', detail: 'DSCP + dynamic queues' },
          { step: 'Drift', detail: 'monitored' },
          { step: 'Retrain', detail: 'MLflow versioning' },
        ],
      },
    ],
  },

  'vita-medical-simulation-platform': {
    agents: {
      caption: 'One orchestrator routes every AI task to supervisor families and specialist agents. Traced in Langfuse and policy-gated, always beside the physiology loop, never inside it.',
      orchestrator: { name: 'AI orchestrator', role: 'Routes tasks to supervisor families over gRPC / REST' },
      groups: [
        { name: 'Language & knowledge', role: 'On-prem LLM hub', members: ['Clinical RAG', 'Guidelines & formularies', 'SOPs & literature'] },
        { name: 'Agents & copilots', role: 'LangGraph', members: ['Instructor', 'Scribe', 'Triage', 'Care-pathway', 'Lab'] },
        { name: 'Perception', role: 'Teaching only', members: ['Imaging', 'Pathology (WSI)'] },
        { name: 'Adaptive learning', role: 'Personalised practice', members: ['Observe', 'Adapt', 'Score', 'Recommend'] },
      ],
    },
    pipelines: [
      { title: 'Clinical RAG', steps: [{ step: 'Query', detail: 'learner or instructor' }, { step: 'Retrieve', detail: 'guidelines, SOPs, literature' }, { step: 'Generate', detail: 'on-prem LLM' }, { step: 'Cite', detail: 'sources attached' }] },
      { title: 'Agent action', steps: [{ step: 'Request', detail: 'task for an agent' }, { step: 'Plan', detail: 'LangGraph' }, { step: 'Act', detail: 'tools' }, { step: 'Trace / approve', detail: 'Langfuse + human gate' }] },
      { title: 'Guardrail', steps: guardrailFlow },
    ],
    data: {
      caption: 'Data, interop and trust layer (design).',
      items: [
        { name: 'Data commons', tech: 'FAIR', note: 'Findable, accessible, interoperable, reusable' },
        { name: 'Clinical interop', tech: 'FHIR · DICOM · OMOP', note: 'Standards-based exchange' },
        { name: 'Identity & consent', tech: 'IAM', note: 'Who may see what' },
        { name: 'Provenance', tech: 'Licence gate', note: 'Every asset and model traced' },
      ],
    },
  },

  'praxis-industrial-ai-xr': {
    agents: {
      caption: 'An on-prem agent layer sends tasks to supervisor families, traced and behind a human approval gate.',
      orchestrator: { name: 'AI orchestrator', role: 'Routes perception, copilot and generative tasks' },
      groups: [
        { name: 'Import & vision', role: 'See the asset', members: ['Disassembly planning', 'Defect detection', 'OCR & segmentation', 'Borescope / NDT'] },
        { name: 'Technician copilot', role: 'On-prem LLM + RAG over manuals', members: ['Voice “what next / why”'] },
        { name: 'Generative', role: 'Draft content', members: ['Procedures from manuals', 'Fault scenarios'] },
        { name: 'Adaptive skill', role: 'Certify people', members: ['Observe', 'Adapt', 'Score', 'Certify'] },
      ],
    },
    pipelines: [
      { title: 'Technician copilot (RAG)', steps: [{ step: 'Query', detail: 'by voice or text' }, { step: 'Retrieve', detail: 'manuals and procedures' }, { step: 'Answer / draft', detail: 'on-prem LLM' }, { step: 'Cite', detail: 'source section' }] },
      { title: 'AI inspection', steps: [{ step: 'Capture', detail: 'camera or borescope' }, { step: 'Infer / measure', detail: 'RT-DETR, SAM 2' }, { step: 'Grade', detail: 'against limits' }, { step: 'Sign evidence', detail: 'audit trail' }] },
      { title: 'Fault training', steps: [{ step: 'Model', detail: 'asset model' }, { step: 'Inject fault', detail: 'fault engine' }, { step: 'Propagate symptoms', detail: 'what the trainee sees' }, { step: 'Troubleshoot', detail: 'scored' }] },
      { title: 'Guardrail', steps: guardrailFlow },
    ],
  },

  'motus-vehicle-operator-simulation': {
    agents: {
      caption: 'One orchestrator hands work to ~29 supervisors and ~130 specialist agents (design). All traced and policy-gated, and never inside the fixed-step loop.',
      orchestrator: { name: 'Orchestrator', role: 'Breaks a request down and routes it to supervisors, one accountable entry point.' },
      groups: [
        { name: 'Scenario', role: 'Author and adapt scenarios', members: ['Supervisor + specialists'] },
        { name: 'Scoring', role: 'Assess performance', members: ['Supervisor + specialists'] },
        { name: 'World-build', role: 'Generate environments', members: ['Supervisor + specialists'] },
        { name: 'Ops', role: 'Run the training estate', members: ['Supervisor + specialists'] },
      ],
    },
    pipelines: [
      {
        title: 'Agent orchestration',
        steps: [
          { step: 'Receive task', detail: 'request' },
          { step: 'Orchestrator plans', detail: 'task plan' },
          { step: 'Dispatch supervisors', detail: 'supervisor tasks' },
          { step: 'Run specialists', detail: 'proposals only' },
          { step: 'Gate + trace', detail: 'policy and audit' },
          { step: 'Return result', detail: 'gated result' },
        ],
      },
      {
        title: 'Grounded answers (RAG)',
        caption: 'Manuals, regulations and SOPs are embedded per tenant. One customer’s documents never reach another’s answers.',
        steps: [
          { step: 'Embed query', detail: 'BGE-M3' },
          { step: 'Retrieve passages', detail: 'per-tenant index' },
          { step: 'Assemble context', detail: 'prompt context' },
          { step: 'Serve LLM', detail: 'vLLM, on-prem' },
          { step: 'Attach citations', detail: 'source passages' },
          { step: 'Return answer', detail: 'grounded' },
        ],
      },
    ],
  },
};

/**
 * What the system does when something goes wrong — the error / safety path
 * shown under each request lifecycle. Each line restates a guarantee already
 * documented in that project's case study (flow, metrics or "what I built").
 */
export const failure: Record<string, string> = {
  'agentic-sales-outreach-platform': 'If the model server is away, agent jobs wait in the queue and run when it returns; approvals, sending and manual work keep going.',
  'argus-agentic-cyber-defence':
    'Under load, the gateway queues and retries. It never serves unverified traffic and never drops a request. Irreversible responses, such as host isolation, wait for human approval.',
  'mop-agent-llm-evaluation':
    'Calls run at temperature 0 with retries, so one flaky model call does not fail the suite. A failing test posts its input, answer, verdict and reason to the merge request.',
  'a-mem-vehicle-climate-agents':
    'A deterministic check keeps the cabin inside 18–32 °C whatever the agents propose. The on-device model falls back to a cloud LLM when needed.',
  'genai-unit-test-generation':
    'Compile errors, failing tests and retrieved fixes go back to the LLM. The loop repeats until the tests compile, pass and reach coverage.',
  'persona-prediction-dynamic-qos': 'Drift in the live signals triggers retraining through MLflow instead of quiet degradation.',
  'agentic-hrms': 'No recommendation takes effect until HR has reviewed it.',
  'bioai-multi-agent-bioinformatics': 'A claim that its evidence does not carry is rejected, and a question about one person’s care is refused before any model runs.',
  'gsa-sip-climate-geo-intelligence': 'Agents only draft alerts and reports; an analyst approves them before anything is sent.',
  'vita-medical-simulation-platform': 'Every AI output passes a policy check and a qualified person’s sign-off, with a full trace, before use.',
  'praxis-industrial-ai-xr': 'Every AI output passes a policy check and a qualified person’s sign-off, with a full trace, before use.',
  'motus-vehicle-operator-simulation': 'The AI layer stays outside the real-time loop. Its outputs pass a policy check and a human gate, with a full trace.',
};
