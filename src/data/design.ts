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
        'Analyst roles across the 28 built security domains (Phases 1–2). The live mesh runs 26 LangGraph agents on a local Qwen3-8B, with bounded any-to-any hand-offs.',
      orchestrator: {
        name: 'Mesh router & verdict fusion',
        role: 'Routes each held request to the right analysts, bounds hand-offs and fuses one corroborated verdict',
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
      title: 'A novel web attack, held and judged',
      example: 'Example scenario: a first-seen request carrying an encoded SQL-injection payload reaches a customer API.',
      steps: [
        { actor: 'Attacker / user', action: 'Request', detail: 'A first-seen request shape arrives at the edge.' },
        { actor: 'Edge gateway', action: 'Hold', detail: 'Held before the origin — fail-closed, never dropped.' },
        { actor: 'Detection engine', action: 'Scan', detail: 'Signatures and recursive decoding produce evidence only; they cannot block.' },
        { actor: 'Agent mesh', action: 'Reason', detail: 'Specialist analysts reason over the request and call real security tools over MCP.' },
        { actor: 'Zero-FP guards', action: 'Corroborate', detail: 'A block must name a request-derived indicator and be corroborated.' },
        { actor: 'Edge gateway', action: 'Enforce', detail: 'Threat → block. Benign → serve.' },
        { actor: 'Response', action: 'Contain', detail: 'A confirmed threat is contained: block, revoke, rate-limit.' },
        { actor: 'Origin app', action: 'Serve', detail: 'The origin only ever sees requests with a benign verdict.' },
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
          { step: 'Admission queue', detail: 'bounded, never drops' },
          { step: 'Warm-verdict cache', detail: 'payload-free benign repeats' },
          { step: 'Route to mesh', detail: 'novel or ambiguous requests' },
          { step: 'Enforce', detail: 'serve benign · block + contain' },
          { step: 'Reconcile', detail: 'every request gets a full verdict' },
        ],
      },
      {
        title: 'Zero-false-positive guardrails',
        steps: [
          { step: 'Agent verdict', detail: 'leads, but is not the sole arbiter' },
          { step: 'Name the token', detail: 'quote a concrete attack indicator' },
          { step: 'Corroboration', detail: 'signature hit or grounded evidence' },
          { step: 'Evidence cap', detail: 'confidence capped to what tools support' },
          { step: 'Signature floor', detail: 'weighted evidence can only raise risk' },
          { step: 'Fuse', detail: 'one authoritative verdict' },
          { step: 'Block or serve', detail: 'grounded block, or default benign' },
        ],
      },
      {
        title: 'Autonomous response with human approval',
        steps: [
          { step: 'Confirmed threat', detail: 'corroborated verdict' },
          { step: 'Select playbook', detail: 'policy-bound SOAR' },
          { step: 'Reversible actions', detail: 'block IP, revoke session — automatic' },
          { step: 'Irreversible actions', detail: 'host isolation waits for approval' },
          { step: 'Execute', detail: 'with full audit' },
          { step: 'Auto-revert', detail: 'time-boxed rollback' },
          { step: 'Case & report', detail: 'incident record, regulator clocks' },
        ],
      },
    ],
    data: {
      caption: 'Threat graph and data stay on the box — nothing leaves the premises.',
      items: [
        { name: 'Threat graph', tech: 'Neo4j', note: 'Assets, findings and attack paths' },
        { name: 'Search & audit', tech: 'OpenSearch', note: 'Findings and audit, full-text and aggregations' },
        { name: 'RAG memory', tech: 'Qdrant', note: 'Vector memory the analysts retrieve from' },
        { name: 'Edge counters', tech: 'Valkey', note: 'Rate-limit counters at the gateway' },
        { name: 'Event stream', tech: 'Kafka', note: 'Streaming between edge, mesh and response' },
        { name: 'Object store', tech: 'SeaweedFS', note: 'Artefacts — replaced MinIO for licence-clean shipping' },
      ],
    },
    tools: {
      caption: '15 MCP tool servers give the agents real security tooling. Copyleft tools run unmodified and isolated, as evidence-only services.',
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
        'LangGraph supervisors route every AI task. Physics solvers and warnings never depend on an LLM; humans approve warnings, reports and plans.',
      orchestrator: { name: 'Supervisor router', role: 'LangGraph + FastAPI on vLLM, traced in Langfuse, policy-gated with OPA' },
      groups: [
        { name: 'Earth observation', role: 'See the planet', members: ['Acquire & licence-tag scenes', 'Pre-process & catalogue (STAC)', 'EO foundation models', 'Change & damage grading'] },
        { name: 'Weather & climate', role: 'Forecast what comes', members: ['Nowcast 0–6 h', 'Medium-range ensemble', 'Downscaling', 'CMIP6 projections'] },
        { name: 'Hazard simulation', role: 'Simulate the physics', members: ['Flood (SFINCS / SCHISM)', 'Wildfire', 'Seismic PSHA', 'Cyclone ensembles', 'FNO what-if surrogate'] },
        { name: 'Twin & IoT', role: 'Keep the twin live', members: ['Twin sync (Eclipse Ditto)', 'SentinelAgent anomalies', 'Auto-trigger simulations', 'Alerts'] },
        { name: 'ESG & reporting', role: 'Turn risk into reports', members: ['Framework mapping', 'GHG Scope 1–3 metrics', 'NarrativeAgent (verified)', 'Citations (W3C PROV-O)'] },
        { name: 'Early warning', role: 'Warn — with human approval', members: ['Impact forecast', 'Draft CAP alert', 'Agency approval', 'Dissemination'] },
      ],
    },
    walkthrough: {
      title: 'Flood event: detect, simulate, warn',
      example: 'Example scenario: heavy rain over a river basin; radar and gauges start rising.',
      steps: [
        { actor: 'Radar & sensors', action: 'Heavy rain', detail: 'Radar and gauges detect the event.' },
        { actor: 'Weather ensemble', action: 'Nowcast', detail: '0–6 hour ensemble forecast.' },
        { actor: 'Hazard engine', action: 'Simulate flood', detail: 'GPU solvers with P10 / P50 / P90 uncertainty.' },
        { actor: 'Digital twin', action: 'Impact', detail: 'People, roads and hospitals inside the flood extent.' },
        { actor: 'Early warning', action: 'Draft CAP alert', detail: 'Multilingual draft for the agency.' },
        { actor: 'National agency', action: 'Approve', detail: 'An authorised forecaster signs off — never autonomous.' },
        { actor: 'Early warning', action: 'Send', detail: 'Cell broadcast, SMS, sirens.' },
        { actor: 'Earth observation', action: 'Track', detail: 'Damage mapped from SAR imagery.' },
        { actor: 'Agency', action: 'Review', detail: 'After-event report feeds back into the models.' },
      ],
    },
    pipelines: [
      {
        title: 'GPU hazard simulation engine',
        steps: [
          { step: 'Scenario', detail: 'peril, place, return period, SSP' },
          { step: 'Hazard inputs', detail: 'forecast, climate, terrain' },
          { step: 'Physics solvers', detail: 'SFINCS, SCHISM, Delft3D, OpenQuake' },
          { step: 'GPU execution', detail: 'Kubernetes GPU pools' },
          { step: 'Uncertainty', detail: 'ensembles → P10/P50/P90' },
          { step: 'AI surrogate', detail: 'FNO what-if < 2 s' },
          { step: 'Confidence score', detail: '4-factor, 0–1' },
          { step: 'To twin & finance', detail: 'hazard fields per asset' },
        ],
      },
      {
        title: 'IoT, edge & live monitoring',
        steps: [
          { step: 'Protocols', detail: 'MQTT, OPC UA, Modbus, AIS' },
          { step: 'Edge gateway', detail: 'filter, buffer, offline' },
          { step: 'Stream bus', detail: 'Kafka' },
          { step: 'Time series', detail: 'QuestDB 10K msg/s' },
          { step: 'Anomaly detection', detail: 'SentinelAgent' },
          { step: 'Auto-trigger', detail: 'severe events start simulations' },
          { step: 'Twin & alerts', detail: 'globe, console, webhooks' },
        ],
      },
      {
        title: 'Earth observation pipeline',
        steps: [
          { step: 'Sources', detail: 'Sentinel, Landsat, NISAR…' },
          { step: 'Acquire', detail: 'scheduled or event-triggered' },
          { step: 'Licence tag', detail: 'Data-BOM record per scene' },
          { step: 'Pre-process', detail: 'calibration, cloud masks' },
          { step: 'Catalogue', detail: 'STAC items, COG / Zarr' },
          { step: 'Foundation models', detail: 'Prithvi-EO-2.0, TerraMind, SAM 2' },
          { step: 'Change & damage', detail: 'SAR / optical grading' },
          { step: 'Serve', detail: 'tiles, OGC API, twin updates' },
        ],
      },
    ],
    data: {
      caption: 'Open formats everywhere, so results never get locked in.',
      items: [
        { name: 'EO catalogue', tech: 'STAC · COG · Zarr', note: 'Analysis-ready satellite and raster data' },
        { name: 'Geospatial', tech: 'PostGIS', note: 'Assets, sites and portfolios' },
        { name: 'Twin / cascade graph', tech: 'Apache AGE on PostgreSQL', note: 'Migrated from ArangoDB for licence-clean delivery' },
        { name: 'Lakehouse', tech: 'Delta Lake', note: 'Data and EO lakehouse' },
        { name: 'Stream bus', tech: 'Kafka', note: 'Sensor, vessel and grid streams' },
        { name: 'Time series', tech: 'QuestDB', note: '10K messages per second' },
        { name: 'Twin state', tech: 'Eclipse Ditto', note: 'Live state per asset' },
      ],
    },
    models: {
      caption: 'Licence-clean model stack — non-commercial weights were removed.',
      items: [
        { name: 'AI weather', tech: 'AIFS · NeuralGCM', note: 'Ensemble core' },
        { name: 'What-if surrogate', tech: 'Fourier Neural Operator', note: '50,000 SFINCS runs · TensorRT' },
        { name: 'EO foundation models', tech: 'Prithvi-EO-2.0 · TerraMind · Clay · SAM 2', note: 'Apache-2.0 / CC BY weights' },
        { name: 'Object detection', tech: 'RT-DETR · D-FINE', note: 'Replaced AGPL YOLO' },
        { name: 'Agent LLMs', tech: 'Qwen / Mistral on vLLM', note: 'Route, explain, draft — never compute hazard numbers' },
      ],
    },
  },

  'bioai-multi-agent-bioinformatics': {
    agents: {
      caption:
        'Hierarchical + swarm hybrid: a supervisor owns the plan graph; inside each step the domain team hands off peer-to-peer. Built: the 8-agent disease-ID swarm over MCP; the first POC ran an orchestrator over three agents — Research, Analysis and Personalization. Planned: CONDUCTOR, CURATOR, RUNNER, CODER, KEEPER and 28 domain agents.',
      orchestrator: { name: 'CONDUCTOR (planned)', role: 'Turns a request into a plan graph, picks domain teams, estimates credits and time, re-plans on failure' },
      groups: [
        { name: 'Intake', role: 'Validate, detect personal data, check scope', members: ['GATEKEEPER'] },
        { name: 'Disease-ID swarm', role: 'Variant verdict, structure, evidence', members: ['VERDICT', 'FOLD', 'WEAVE', 'COMPASS'] },
        { name: 'Evidence', role: 'Literature, evidence tables, citation checks', members: ['SCHOLAR'] },
        { name: 'Report & audit', role: 'Every number vs provenance, every claim vs citation', members: ['SCRIBE', 'AUDITOR'] },
        { name: 'Platform (planned)', role: 'Data QC, pipelines, sandboxed code, memory', members: ['CURATOR', 'RUNNER', 'CODER', 'KEEPER'] },
        { name: 'First POC (built)', role: 'Orchestrator over three agents with episodic, semantic and procedural memory', members: ['Research — literature mining & evidence', 'Analysis — variants, risk, ESM-2', 'Personalization — recommendations'] },
      ],
    },
    walkthrough: {
      title: 'Run lifecycle',
      example: 'Example scenario: a researcher uploads a VCF and asks whether a BRCA1 variant is likely pathogenic (research use only).',
      steps: [
        { actor: 'GATEKEEPER', action: 'Intake', detail: 'Validates the VCF, scans for personal data, checks scope and biosafety policy.' },
        { actor: 'CONDUCTOR', action: 'Plan', detail: 'Builds a plan graph from templates with a credit and time estimate. The scientist approves or edits.' },
        { actor: 'Disease-ID swarm', action: 'Execute', detail: 'VERDICT classifies the variant with ACMG/AMP evidence; FOLD adds structure and pLDDT context via MCP tools.' },
        { actor: 'SCHOLAR', action: 'Evidence', detail: 'Literature and knowledge-graph evidence, each item cited.' },
        { actor: 'AUDITOR', action: 'Verify', detail: 'Numbers vs tool provenance, claims vs citations. Failures loop back to the responsible agent.' },
        { actor: 'SCRIBE', action: 'Report', detail: 'Cited report with a 3D variant view. The scientist signs off.' },
        { actor: 'Memory', action: 'Learn', detail: 'Approved findings are stored in project memory for the next run.' },
      ],
    },
    pipelines: [
      {
        title: 'Agentic memory (A-MEM)',
        caption: 'Four memory types — episodic, semantic, procedural, working — scoped per project so memory never crosses users.',
        steps: [
          { step: 'Write note', detail: 'each finding becomes a structured note' },
          { step: 'Link', detail: 'connected to related notes' },
          { step: 'Evolve', detail: 'updated as new evidence arrives' },
          { step: 'Scope', detail: 'per tenant and project' },
          { step: 'Recall', detail: 'agents retrieve the evidence chain' },
        ],
      },
      {
        title: 'Evidence retrieval — RAG + knowledge graph',
        steps: [
          { step: 'Question', detail: 'from the plan step' },
          { step: 'Literature search', detail: 'PubMed · bioRxiv' },
          { step: 'Knowledge graph', detail: 'genes, variants, diseases, drugs, pathways' },
          { step: 'Memory recall', detail: 'prior project findings (A-MEM)' },
          { step: 'Evidence table', detail: 'SCHOLAR, with citations' },
          { step: 'Citation check', detail: 'AUDITOR' },
        ],
      },
      {
        title: 'Genomic variant pipeline',
        steps: [
          { step: 'Parse', detail: '23andMe · Ancestry · VCF 4.2' },
          { step: 'QC', detail: 'call rate, Ti/Tv, heterozygosity' },
          { step: 'Normalise', detail: 'GRCh38' },
          { step: 'Annotate', detail: 'variant annotation' },
          { step: 'Embed proteins', detail: 'ESM-2 · ProtT5' },
          { step: 'Score', detail: 'risk & pharmacogenomic alerts' },
        ],
      },
    ],
    data: {
      caption: 'Isolation is per tenant and project — memory, graph overlays and vectors never mix.',
      items: [
        { name: 'Relational & checkpoints', tech: 'PostgreSQL', note: 'Runs, plans and LangGraph PostgresSaver checkpoints' },
        { name: 'Knowledge graph', tech: 'Neo4j', note: 'Genes, variants, diseases, drugs, pathways, papers' },
        { name: 'Vectors', tech: 'ChromaDB / Pinecone', note: 'Literature and memory embeddings, namespaced per project' },
        { name: 'Event stream', tech: 'Kafka', note: 'tool.called · job.progress events for the live execution view' },
        { name: 'Runtime store', tech: 'Redis', note: 'Runtime infrastructure' },
        { name: 'Observability', tech: 'Prometheus · Grafana · Langfuse', note: 'Metrics and LLM traces' },
      ],
    },
    tools: {
      caption: 'Six MCP server families behind one gateway with licence, version and safety metadata per tool (tool mesh is planned beyond the built swarm).',
      items: [
        { name: 'Knowledge MCP', tech: 'BioMCP · PubTator3 · UniProt · PDB', note: 'Literature, variants, genes, proteins, pathways' },
        { name: 'Pipeline MCP', tech: 'nf-core · GATK · bcftools · Scanpy', note: 'Validated workflows via Nextflow on Kubernetes' },
        { name: 'Model MCP', tech: 'ESM-2 · ESMFold · OpenFold · Boltz-2', note: 'Biology model inference on a GPU pool' },
        { name: 'Vision MCP', tech: 'Cellpose · StarDist · SAM 2', note: 'Segmentation and measurement' },
        { name: 'Viz MCP', tech: 'PyMOL · plotly · Quarto', note: 'Structure images and figures' },
        { name: 'Lab-data MCP', tech: 'ELN / LIMS · tenant data lake', note: 'Customer systems' },
      ],
    },
    models: {
      caption: 'Model tiers behind one gateway with fallbacks (plan).',
      items: [
        { name: 'T0 Router', tech: 'small open model', note: 'Classification, routing, short tool calls' },
        { name: 'T1 Agent reasoning', tech: 'larger open model', note: 'Planning, tool use, interpretation, reports' },
        { name: 'T2 Frontier', tech: 'frontier API (escalation)', note: 'Hard plans, long synthesis' },
        { name: 'T3 Vision', tech: 'open VLM', note: 'Figures and slides — descriptions only' },
        { name: 'T4 Biology models', tech: 'ESM-2 · ESMFold · Boltz-2', note: 'Deterministic tools, not chat' },
        { name: 'T5 Embeddings', tech: 'embedding model', note: 'RAG over papers, protocols, memory' },
      ],
    },
  },

  'agentic-hrms': {
    agents: {
      caption: 'A LangGraph coordinator routes each plain-language request to specialist agents that share A-MEM knowledge memory.',
      orchestrator: { name: 'Coordinator', role: 'Plans the workflow and routes each step; HR approves every recommendation' },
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
          { step: 'HR review', detail: 'human-in-the-loop' },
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
      caption: 'Four LLM agents coordinate one cabin action, reasoning over shared A-MEM memory; Python orchestration over a Rust (Tokio) embedded layer.',
      orchestrator: { name: 'Orchestrator + verification hook', role: 'Coordinates the agents, routes between a local and a cloud LLM, and sends any action outside 18–32 °C back to its agent with the reason' },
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
        caption: 'Zettelkasten-style notes: memories are linked and evolve instead of being overwritten.',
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
      caption: 'Agentic memory backends and model routing.',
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
      caption: 'Five LangGraph agents in a stateful chain — each passes its findings to the next. Qwen 3 (8B) fine-tuned on device documentation and FDA MAUDE.',
      orchestrator: { name: 'LangGraph stateful chain', role: 'Carries the growing case context from agent to agent' },
      groups: [
        { name: 'Log Parser', role: 'Normalizes XML, JSON and binary device logs', members: [] },
        { name: 'Issue Detection', role: 'Isolates abnormal events in 10,000+ lines', members: [] },
        { name: 'Error Analysis', role: 'Matches error signatures to past incidents (hybrid RAG + re-ranking)', members: [] },
        { name: 'Root Cause Identification', role: 'Bayesian reasoning over the chained context to pinpoint the fault and its fix', members: [] },
        { name: 'Compliance', role: 'Writes the report per FDA 21 CFR Part 820 and ISO 13485', members: [] },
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
      caption: 'A four-stage LangGraph loop; each stage is a node and failures loop back.',
      orchestrator: { name: 'LangGraph loop', role: 'Repeats until tests compile, pass and reach coverage' },
      groups: [
        { name: 'Analyzer', role: 'Parses source code with Tree-sitter — signatures, types, branches', members: [] },
        { name: 'Generator', role: 'Writes unit tests with the LLM, grounded in the parse', members: [] },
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
      caption: 'One orchestrator routes every AI task to supervisor families and specialist agents — traced in Langfuse, policy-gated, always beside (never inside) the physiology loop.',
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
      caption: 'An on-prem agent fabric — traced and always behind a human-approval gate — routes tasks to supervisor families.',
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
      caption: 'One orchestrator delegating to ~29 supervisors and ~130 specialist agents (design) — traced, policy-gated and never inside the fixed-step loop.',
      orchestrator: { name: 'Orchestrator', role: 'Decomposes a request and routes it to supervisors — one accountable entry point' },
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
        caption: 'Manuals, regulations and SOPs are embedded per tenant — one customer’s documents never reach another’s answers.',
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
  'argus-agentic-cyber-defence':
    'Under load the gateway queues and retries — it never serves unverified traffic and never drops a request. Irreversible responses such as host isolation wait for human approval.',
  'mop-agent-llm-evaluation':
    'Calls run at temperature 0 with retries, so one flaky model call does not fail the suite. A failing test posts its input, answer, verdict and reason in the merge request.',
  'a-mem-vehicle-climate-agents':
    'A deterministic post-action hook keeps the cabin inside 18–32 °C whatever the agents propose, and the on-device model falls back to a cloud LLM when needed.',
  'genai-unit-test-generation':
    'Compile errors and failing tests, plus retrieved fixes, go back to the LLM; the loop repeats until the tests compile, pass and reach coverage.',
  'persona-prediction-dynamic-qos': 'Drift in the live signals triggers retraining through MLflow instead of silently degrading.',
  'agentic-hrms': 'No recommendation takes effect until HR has reviewed it.',
  'bioai-multi-agent-bioinformatics': 'The Auditor checks every claim in the report against its evidence before the report is released.',
  'gsa-sip-climate-geo-intelligence': 'Agents only draft alerts and reports; an analyst approves them before anything is sent.',
  'vita-medical-simulation-platform': 'Every AI output passes a policy check and a qualified human gate, with a full trace, before it is used.',
  'praxis-industrial-ai-xr': 'Every AI output passes a policy check and a qualified human gate, with a full trace, before it is used.',
  'motus-vehicle-operator-simulation': 'The AI spine stays outside the real-time loop; its outputs pass a policy check and a human gate, with a full trace.',
};
