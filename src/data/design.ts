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
        '62 agents on the roster: 27 active and 35 standing specialists, all on one local model. Each request is investigated by the 4 to 8 most relevant active agents; running all 27 multiplies the time on one GPU. The groups below hold the 27 active agents.',
      orchestrator: {
        name: 'Deep-swarm coordinator',
        role: 'LangGraph: an event router picks the specialists, they investigate in parallel with real tools, a hand-off gate and a risk aggregator fuse one verdict, and a response router acts. An agent error fails closed to “needs review”.',
      },
      groups: [
        { name: 'Network & web', role: 'What is the request or flow doing?', members: ['Network intelligence', 'Web security', 'API security', 'Attack-surface management'] },
        { name: 'Identity & insiders', role: 'Who is acting, and is it really them?', members: ['Identity & access', 'Fraud', 'Insider threat', 'Cloud security'] },
        { name: 'Intel & hunting', role: 'Have we seen this before?', members: ['Threat intelligence', 'OSINT', 'Threat hunting (Sigma, Hayabusa)', 'Deception & canaries'] },
        { name: 'Malware & forensics', role: 'Prove what happened', members: ['Malware analysis', 'Digital forensics', 'Endpoint security', 'Red team (scoped, approved)'] },
        { name: 'Data & compliance', role: 'What could leak, and which rules apply?', members: ['Data security & DLP', 'Privacy', 'Compliance (GDPR, PCI, NIS2…)', 'Software supply chain'] },
        { name: 'AI, OT & physical', role: 'Attack surfaces beyond the web', members: ['AI / LLM security', 'OT / ICS', 'Mobile', 'Physical security'] },
        { name: 'Response & continuity', role: 'Contain it and recover', members: ['Incident response & SOAR', 'Business continuity', 'Vulnerability management'] },
      ],
    },
    walkthrough: {
      title: 'One request, from the edge to a permanent lesson',
      example: 'Example scenario: an unseen request with an encoded SQL-injection payload reaches a protected API.',
      steps: [
        { actor: 'Client', action: 'Request', detail: 'Every request reaches the edge proxy first. The protected app has no public port of its own.' },
        { actor: 'Edge proxy', action: 'Hold', detail: 'Fast gates first: rate limits and the application’s block list refuse a repeat attacker in milliseconds. Everything else is held until it has a verdict.' },
        { actor: 'Agent panel', action: 'Investigate', detail: 'The detection engine adds evidence, never the decision. 4 to 8 specialists drawn from 27 investigate with real tools (reputation checks, signature scans, threat intelligence, behaviour history) and vote.' },
        { actor: 'Fusion', action: 'Veto', detail: 'Votes are fused. A threat vote counts only if the agent quotes the part of the request that is the attack and the quote is really there.' },
        { actor: 'Edge proxy', action: 'Enforce', detail: 'Block: 403, IP ban and a SOC feed. Serve: forwarded to the origin.' },
        { actor: 'Behaviour analyst', action: 'Watch the session', detail: 'Catches payload-free abuse, such as ID enumeration, from the session pattern and can contain it after the fact.' },
        { actor: 'Deep swarm', action: 'Investigate', detail: 'In the background the router picks specialists; they call MCP tools in parallel and a risk aggregator fuses one verdict.' },
        { actor: 'Response', action: 'Contain', detail: 'Tickets and alerts run at once; blocking, isolation and account actions wait for a person. An Airflow playbook records the case.' },
        { actor: 'Closed loop', action: 'Learn', detail: 'When the agents catch an attack the engine missed, they draft a signature. It goes live only if it matches no genuine traffic in the test set, passes a speed check and catches the attack.' },
        { actor: 'SOC console', action: 'Report', detail: 'A MITRE-tagged incident appears in the console, built on OpenSearch.' },
      ],
    },
    pipelines: [
      {
        title: 'How a request is decided',
        caption: 'A missing tool answers an honest error, never a fake “safe”. No verdict means not served: the client retries.',
        steps: [
          { step: 'Hold', detail: 'every request waits at the edge' },
          { step: 'Fast gates', detail: 'rate limit and block list, in milliseconds' },
          { step: 'Engine evidence', detail: 'about 76 attack classes + 154 learned signatures' },
          { step: 'Route', detail: '4 to 8 relevant specialists of 27' },
          { step: 'Investigate', detail: 'reputation, signatures, intel, behaviour' },
          { step: 'Vote & fuse', detail: 'a threat vote must quote the attack' },
          { step: 'Enforce', detail: '403 and block list, or served' },
        ],
      },
      {
        title: 'Deep swarm (LangGraph)',
        steps: [
          { step: 'Event router', detail: 'picks specialists by event type and severity' },
          { step: 'Specialists', detail: 'in parallel, each with its own tools' },
          { step: 'Hand-off gate', detail: 'bounded hand-offs between specialists' },
          { step: 'Risk aggregator', detail: 'fuses the findings into one verdict' },
          { step: 'Response router', detail: 'decides what to contain' },
          { step: 'Fail closed', detail: 'an agent error means “needs review”' },
        ],
      },
      {
        title: 'Closed loop: learning a new signature',
        steps: [
          { step: 'Missed attack', detail: 'confirmed by the deep swarm' },
          { step: 'Draft', detail: 'the agents write a signature' },
          { step: 'Genuine traffic', detail: 'must match none of 11,000–88,000 samples' },
          { step: 'Speed check', detail: 'no catastrophic backtracking' },
          { step: 'Recall check', detail: 'must catch the attack' },
          { step: 'Go live', detail: 'signed file; 154 learned so far' },
        ],
      },
      {
        title: 'Protecting a new application',
        caption: 'The application itself does not change.',
        steps: [
          { step: 'Register', detail: 'a name, its address and a security contact' },
          { step: 'Lock the origin', detail: 'a firewall change: accept traffic only from ARGUS' },
          { step: 'Point users', detail: 'DNS or links move to the protected address' },
          { step: 'Monitor', detail: 'every request judged and recorded, nothing blocked' },
          { step: 'Block', detail: 'switched on per application, and reversible' },
        ],
      },
      {
        title: 'Response with a person in charge',
        steps: [
          { step: 'Verdict', detail: 'from the triage gate or the deep swarm' },
          { step: 'Plan', detail: 'actions proposed over the evidence' },
          { step: 'Auto tier', detail: 'ticket, notify, watch, enrich' },
          { step: 'Approval tier', detail: 'block IP, isolate host, disable account, revoke token' },
          { step: 'Playbook', detail: 'Airflow: ransomware, credentials, C2, cloud IAM…' },
          { step: 'Evidence', detail: 'DFIR-IRIS case, RFC 3161 timestamps' },
          { step: 'Recover', detail: 'a recovery agent plans the restoration' },
        ],
      },
    ],
    data: {
      caption: 'Everything stays on the box. Nothing leaves the premises.',
      items: [
        { name: 'Findings & SIEM', tech: 'OpenSearch', note: 'Incidents, events and threat-intel indices that the agents search' },
        { name: 'Network telemetry', tech: 'Kafka', note: 'Zeek network logs stream in through a Kafka producer' },
        { name: 'Attack graph', tech: 'Neo4j', note: 'Assets and threat actors; blast radius and kill-chain traces' },
        { name: 'Memory & anomaly', tech: 'Qdrant', note: 'Agent memory and the benign / attack clusters for novel-request scoring' },
        { name: 'Live state', tech: 'Redis', note: 'Sessions, verdicts and counters' },
        { name: 'Threat intelligence', tech: 'OpenCTI · MISP', note: 'Indicators and actors, fed by MITRE, AlienVault and CISA KEV connectors' },
      ],
    },
    tools: {
      caption: '280 security tools on 19 MCP servers (4 October 2026), each wrapping a real open-source security tool. Real tool names below.',
      items: [
        { name: 'Network intelligence', tech: 'Zeek · Arkime · subfinder · sslyze', note: 'ip_reputation, zeek_query, arkime_pcap, dnstwist_scan' },
        { name: 'Endpoint & EDR', tech: 'osquery · Velociraptor · Falco', note: 'osquery_sql, velociraptor_collect, memory_dump, process_kill' },
        { name: 'Response & evidence', tech: 'DFIR-IRIS · Airflow', note: 'firewall_block, credential_rotate, iris_create, rfc3161_timestamp' },
        { name: 'Malware sandbox', tech: 'Cuckoo3 · CAPA · YARA', note: 'cuckoo3_submit, capa_analyze, yara_scan, olevba_scan' },
        { name: 'Threat intel', tech: 'MISP · OpenCTI · OTX', note: 'misp_ioc_search, opencti_threat_actor, abuseipdb_check' },
        { name: 'Vulnerability & SBOM', tech: 'Nuclei · Grype · Trivy', note: 'nuclei_scan, syft_sbom, epss_lookup, kev_check' },
        { name: 'Threat hunting', tech: 'Chainsaw · Hayabusa · Sigma', note: 'sigma_compile, hayabusa_timeline, pageindex_rag_query' },
        { name: 'Offensive validation', tech: 'sqlmap · Katana · Caldera', note: 'Scoped and approved only: sqlmap_test, caldera_adversary' },
        { name: 'WAF & canaries', tech: 'Detection engine · canary tokens', note: 'waf_deep_inspect, waf_block_ip, canary_create' },
        { name: 'Attack graph', tech: 'Neo4j Cypher', note: 'blast_radius_calc, kill_chain_trace, crown_jewel_distance' },
        { name: 'AI security', tech: 'garak · prompt scanners', note: 'prompt_injection_test, scan_prompt, scan_model_file' },
        { name: 'SIEM & SOAR', tech: 'OpenSearch · IRIS · Slack', note: 'alert_history, multi_incident_correlate, sla_escalate' },
      ],
    },
    models: {
      caption: 'One local open-weight model for every agent, with deterministic evidence around it. No cloud AI service is configured.',
      items: [
        { name: 'Reasoning', tech: 'Qwen3.5-9B on vLLM', note: 'W4A16, since November 2026 (Qwen3-8B-AWQ before); continuous batching and tool calls' },
        { name: 'Hardware', tech: '1× NVIDIA A2 16 GB', note: 'Reference server; each A2 adds about 2.5 full investigations at once' },
        { name: 'Embeddings', tech: 'bge-small-en-v1.5 on CPU', note: 'Scores how far a request is from known benign and attack traffic' },
        { name: 'Detection', tech: '~76 attack classes · 154 learned', note: '152 drafted by the agents, 2 from the CISA KEV list; evidence only' },
      ],
    },
  },

  'gsa-sip-climate-geo-intelligence': {
    agents: {
      caption:
        'Generative AI models and an agentic pipeline of specialist agents and tools. The planner decides which capabilities a question needs and the writer explains the result; every figure comes from a capability run on live data. The 27 capabilities fall into these families.',
      orchestrator: { name: 'Question planner', role: 'Plans which capabilities to run, runs them on live data, validates the results, then writes the answer with the capabilities used, the steps and the evidence' },
      groups: [
        { name: 'Objects & movement', role: 'What is on the ground, and what moves?', members: ['Objects at a point (aircraft, vehicles, buildings)', 'Airfield geometry', 'Aircraft now (ADS-B)', 'Ships, including non-transmitting'] },
        { name: 'Change', role: 'What changed, and why?', members: ['Land change between two dates', 'Change under cloud or at night (radar)', 'Building-scale change', 'Kind of change and possible causes'] },
        { name: 'Hazards', role: 'What could happen here?', members: ['Ten-peril assessment', 'Landslide nowcast', 'Earthquake hazard', 'Ground a flood or fire would take'] },
        { name: 'Climate & forecast', role: 'What comes next?', members: ['Climate 2030–2100 (three SSPs)', '24-hour neural wind forecast', 'Land-cover projection', 'Open water and flooding now'] },
        { name: 'Corroboration', role: 'Is anyone else seeing this?', members: ['USGS, NASA EONET and FIRMS', 'Imagery freshness', 'Next satellite passes', 'Platform memory of earlier findings'] },
        { name: 'Watch & report', role: 'Keep watching and write it up', members: ['Watch places and alert', 'Printable alert card', 'Area sweep', 'Climate disclosure draft'] },
      ],
    },
    walkthrough: {
      title: 'One pin, one question, a checked answer',
      example: 'Example scenario: an analyst drops a pin on an airfield and asks what is parked there and what changed this month.',
      steps: [
        { actor: 'Analyst', action: 'Ask', detail: 'Drops a pin, draws a box or picks two dates, and asks in plain English.' },
        { actor: 'Planner', action: 'Plan', detail: 'Chooses which of the 27 capabilities the question needs.' },
        { actor: 'Capabilities', action: 'Run', detail: 'Run on live data: Sentinel radar and optical imagery, terrain, weather and hazard catalogues.' },
        { actor: 'Validator', action: 'Check', detail: 'If the scene was too cloudy or the signal too weak, it says so with the measurement instead of an empty answer.' },
        { actor: 'Writer', action: 'Answer', detail: 'Writes the answer with the capabilities used, the steps, the evidence, the confidence and the limits.' },
        { actor: 'Ledger', action: 'Record', detail: 'The run is stored as a record (plan, execute, validate, write) in a hash-chained audit trail.' },
        { actor: 'Analyst', action: 'Review', detail: 'Confirms or rejects each model output, and the decision is stored.' },
      ],
    },
    pipelines: [
      {
        title: 'Ten perils for a portfolio',
        steps: [
          { step: 'Sites', detail: 'a list of places to assess' },
          { step: 'Ten perils', detail: 'flood, earthquake, wildfire, cyclone, landslide and more' },
          { step: 'Per site', detail: 'about 8 seconds each' },
          { step: 'Climate', detail: '2030 to 2100 under SSP1-2.6, SSP2-4.5, SSP5-8.5' },
          { step: 'Export', detail: 'CSV for a risk register or an insurance submission' },
        ],
      },
      {
        title: 'Watching places',
        steps: [
          { step: 'Regions', detail: '247 watched' },
          { step: 'Cadence', detail: 'every 6, 24 or 72 hours' },
          { step: 'Rules', detail: '19 deterministic anomaly rules' },
          { step: 'Corroborate', detail: 'USGS, NASA EONET, NASA FIRMS' },
          { step: 'Alert card', detail: 'printable, in about 70 s' },
          { step: 'Review', detail: 'a person confirms or rejects' },
        ],
      },
      {
        title: 'Climate disclosure draft',
        steps: [
          { step: 'Framework', detail: 'TCFD, CSRD/ESRS E1, BRSR or SFDR' },
          { step: 'Section by section', detail: 'drafted from the client’s documents' },
          { step: 'Cite', detail: 'every passage to a source document and page' },
          { step: 'Label', detail: 'drafting input, not a filed or audited disclosure' },
        ],
      },
      {
        title: 'How long an answer takes',
        steps: [
          { step: 'Look-up', detail: 'pre-loaded data, under a second' },
          { step: 'One scene', detail: 'fetch and analyse imagery, about 3–35 s' },
          { step: 'Generated work', detail: 'a compliance draft or 12-month projection, 1–3 min' },
          { step: 'Area sweep', detail: '576 tiles in 22 min 55 s, every tile accounted for' },
        ],
      },
      {
        title: 'Connecting to other systems',
        steps: [
          { step: 'One gateway', detail: '143 documented HTTP/JSON endpoints' },
          { step: 'Formats', detail: 'GeoJSON, GeoTIFF, NetCDF, CSV, PNG' },
          { step: 'Alerts', detail: 'webhook, e-mail or chat' },
          { step: 'Your copilot', detail: 'can call 27 platform tools' },
        ],
      },
      {
        title: 'Flood solver (built; live runs switched off on the public deployment)',
        steps: [
          { step: 'Domain', detail: 'HydroMT builds the model from terrain' },
          { step: 'Solver', detail: 'SFINCS or Delft3D FM, run in isolation' },
          { step: 'Depths', detail: 'P10 / P50 / P90 flood-depth maps' },
          { step: 'Loss', detail: 'catastrophe loss and a confidence score' },
        ],
      },
    ],
    data: {
      caption: 'Five data stores inside the client’s perimeter, plus embedded ledgers. Two TCP ports exposed.',
      items: [
        { name: 'Places, records & time series', tech: 'PostgreSQL · PostGIS · TimescaleDB', note: 'Geometries, answer records and observations over time' },
        { name: 'Vector index', tech: 'Qdrant', note: 'Search over documents and earlier findings' },
        { name: 'Relationship graph', tech: 'ArangoDB', note: 'Links between places, findings and sources' },
        { name: 'Cache', tech: 'Valkey', note: 'Short-lived state and rate limits' },
        { name: 'Imagery & rasters', tech: 'MinIO', note: 'Object store for scenes and result maps' },
      ],
    },
    tools: {
      caption: 'About forty external data providers, almost all free and open. No bundled or synthetic data.',
      items: [
        { name: 'Copernicus', tech: 'Sentinel-1 · Sentinel-2 · DEM 30 m', note: 'Radar and optical imagery, terrain, ESA WorldCover' },
        { name: 'NASA', tech: 'FIRMS · EONET · GIBS', note: 'Fires, natural events, VIIRS and MODIS imagery' },
        { name: 'Imagery', tech: 'Landsat · NAIP · Esri World Imagery', note: 'Longer records and a sub-metre display mosaic' },
        { name: 'Weather & climate', tech: 'Open-Meteo · CMIP6 · TerraClimate', note: 'ERA5, GloFAS and climate projections' },
        { name: 'Hazard catalogues', tech: 'USGS · GDACS · IBTrACS', note: 'Earthquakes, disasters, cyclone tracks, GSHAP, COAST-RP' },
        { name: 'Movement & context', tech: 'ADS-B · AIS · OpenStreetMap', note: 'Aircraft, ships, building footprints, WorldPop, CelesTrak' },
      ],
    },
    models: {
      caption: 'Each model has a measured skill or a stated limit.',
      items: [
        { name: 'Reasoning', tech: 'Local model on vLLM', note: 'Plans and writes; never the source of a figure' },
        { name: 'Object detector', tech: 'Trained detector', note: 'Refuses imagery coarser than 1.5 m per pixel; findings stay candidates' },
        { name: 'Landslide model', tech: 'Rainfall-triggered susceptibility', note: 'Held-out AUC 0.725 (95% CI 0.70–0.75)' },
        { name: 'Forecasting', tech: '24-hour neural wind forecast', note: 'About 66 s on the GPU' },
        { name: 'Flood physics', tech: 'SFINCS · Delft3D FM', note: 'Built; live runs switched off on the public deployment' },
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
        '107 agents in nine hubs, on PydanticAI with typed output. Each has its own tools, data scopes, approval gate and highest autonomy: 63 always draft for a person, 35 may run fully automatically where an admin allows, 7 only suggest. 43 research through the platform’s MCP tools before they write.',
      orchestrator: { name: 'Autopilot', role: 'Thinks, gates and acts within the autonomy level an admin sets per item type; a sample always goes to a person, and one switch pauses all sending' },
      groups: [
        { name: 'Catalogue · 13', role: 'What do we sell, and with what proof?', members: ['Sales-kit builder', 'Claims curator', 'Solution composer', 'Competitor watcher'] },
        { name: 'Company data · 15', role: 'Who are they, and who decides?', members: ['Enrichment orchestrator', 'Dossier writer', 'Warm-intro finder', 'Email verifier'] },
        { name: 'Creators & media · 10', role: 'Who can speak for the product?', members: ['Creator discovery', 'Safety, age and audience checker', 'Press finder', 'Mentions monitor'] },
        { name: 'Signal radar · 7', role: 'Who needs it now?', members: ['Signal triage', 'Need matcher', 'Tender reader', 'Partner finder'] },
        { name: 'Tenders · 13', role: 'Can we bid, and with what?', members: ['Requirement extractor', 'Eligibility assessor', 'Bid document drafter', 'Bid claim checker'] },
        { name: 'Outreach · 17', role: 'Say something specific', members: ['Lead-offer arbiter', 'Pitch strategist', 'Compliance guard', 'Reply writer'] },
        { name: 'Deals & partners · 16', role: 'Move it to a decision', members: ['Call coach', 'Demo prep', 'Proposal writer', 'Contract drafter'] },
        { name: 'Autopilot & insights · 10', role: 'Learn from every outcome', members: ['Nurture agent', 'Learning-loop agent', 'Research planner', 'Weekly analyst'] },
        { name: 'Control · 6', role: 'Stay in control', members: ['Approval desk', 'Privacy agent', 'Access request handler', 'Change explainer'] },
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
        { name: 'Records, vectors & jobs', tech: 'PostgreSQL + pgvector', note: '177 tables, LangGraph checkpoints and the Procrastinate job queue' },
        { name: 'Embeddings', tech: 'bge-m3', note: 'Runs locally for search and matching' },
        { name: 'Signatures & booking', tech: 'DocuSeal · Cal.com', note: 'Self-hosted e-signatures and meeting booking' },
        { name: 'Backups', tech: 'pgBackRest · restic', note: 'Nightly backup, weekly restore test' },
      ],
    },
    tools: {
      caption: 'Self-hosted services around the platform; nothing depends on an outside AI service.',
      items: [
        { name: 'Platform MCP server', tech: 'FastMCP', note: '58 read-only research tools for 43 agents and outside MCP clients' },
        { name: 'Translation', tech: 'OPUS-MT', note: 'Local English to Finnish, Swedish and Polish' },
        { name: 'Safety', tech: 'ClamAV · DMARC reports · injection guard', note: 'Attachments, email authentication, prompt injection' },
        { name: 'Operations', tech: 'Caddy · ntfy · Beszel · Umami', note: 'HTTPS, phone alerts, monitoring, analytics' },
      ],
    },
    models: {
      caption: 'A cost-capped router chooses the model for each agent call.',
      items: [
        { name: 'Default', tech: 'Qwen3.5-9B on vLLM', note: 'Local, on the company’s own GPU server. Agents ask for a slot (triage, reasoning, writing, tender, matching…) and the router picks the model' },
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
    'If a tool is missing it answers an honest error, never a fake “safe”, and an agent error fails closed to “needs review”. Blocking, isolation and account actions wait for a person.',
  'mop-agent-llm-evaluation':
    'Calls run at temperature 0 with retries, so one flaky model call does not fail the suite. A failing test posts its input, answer, verdict and reason to the merge request.',
  'a-mem-vehicle-climate-agents':
    'A deterministic check keeps the cabin inside 18–32 °C whatever the agents propose. The on-device model falls back to a cloud LLM when needed.',
  'genai-unit-test-generation':
    'Compile errors, failing tests and retrieved fixes go back to the LLM. The loop repeats until the tests compile, pass and reach coverage.',
  'persona-prediction-dynamic-qos': 'Drift in the live signals triggers retraining through MLflow instead of quiet degradation.',
  'agentic-hrms': 'No recommendation takes effect until HR has reviewed it.',
  'bioai-multi-agent-bioinformatics': 'A claim that its evidence does not carry is rejected, and a question about one person’s care is refused before any model runs.',
  'gsa-sip-climate-geo-intelligence': 'When it cannot see (cloud, no satellite pass, a weak signal) it says so with the measurement. When busy it queues, then refuses with a retry time, never an empty result that looks like a finding.',
  'vita-medical-simulation-platform': 'Every AI output passes a policy check and a qualified person’s sign-off, with a full trace, before use.',
  'praxis-industrial-ai-xr': 'Every AI output passes a policy check and a qualified person’s sign-off, with a full trace, before use.',
  'motus-vehicle-operator-simulation': 'The AI layer stays outside the real-time loop. Its outputs pass a policy check and a human gate, with a full trace.',
};
