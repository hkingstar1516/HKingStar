---
title: "Evidence-First Biomedical Research Platform"
codename: "BioAI"
summary: A research platform for scientists. You ask a biomedical question in plain English, a team of AI agents searches the literature and curated databases, and every claim it makes is checked against the evidence it actually found. The answer goes to a scientist for review. It refuses any question about one person's care.
category: Bio & Health
tags: [Agentic AI]
status: measured
context: Independent
role: Lead engineer — architecture, workflow, tool gateway and evidence system (211 of 287 commits, team of 10)
period: Nov 2025 – Nov 2026
order: 6
featured: false
stack: [LangGraph, MCP (FastMCP), FastAPI, PostgreSQL, Neo4j, Qdrant, Valkey, Keycloak, Qwen (local or hosted), React]
metrics:
  - value: "0"
    label: invented citations got through, end to end
    note: trap benchmark; 100% of real citations kept
  - value: "0.98"
    label: retrieval recall@10
    note: hybrid vector + full-text, RRF k=60, reranked; MRR 1.0
  - value: "130+"
    label: tools across 26 MCP servers
    note: every call through one gateway, with provenance
  - value: "1,756"
    label: tests passing, 0 failing
    note: plus a release gate that blocks any regression
problem: Answering a biomedical research question properly means reading papers, checking variant, protein and pathway databases, looking at clinical trials and keeping track of where every fact came from. That takes a scientist days. General AI chatbots are fast, but they invent citations and drift into medical advice, which a research team cannot accept.
constraints:
  - Research only. No diagnosis, prescribing, dosing or treatment choice for any individual, and this is enforced in code, not just in a prompt
  - A claim may only cite something an agent actually retrieved
  - Sources must be licensed for the use. KEGG, OMIM, COSMIC, DrugBank, AlphaFold 3 weights and ESM3 stay out unless the client holds a licence
  - It must be able to run entirely on a local model, with nothing sent to an outside AI provider
built:
  - I designed and built the research workflow in LangGraph. A planner splits the question into parallel lanes, specialist agents do the work (literature, genomics, protein, pathway and disease, chemistry and drug, clinical trials), and then an evidence validator, a scientific critic, a hypothesis-and-gap agent and a report writer finish it. Runs are checkpointed in PostgreSQL and resume after a crash.
  - I put every tool behind one MCP gateway. 26 MCP servers with 130+ tools reach PubMed and Europe PMC, Ensembl VEP, ClinVar, GWAS Catalog, UniProt, RCSB PDB, AlphaFold DB, STRING, Reactome, Open Targets, PubChem, ChEMBL, ClinicalTrials.gov and openFDA. The gateway enforces each agent's tool list, quotas and rate limits, scans results for prompt injection and wraps every result with where and when it came from.
  - I built the anti-fabrication checks. A claim may only cite IDs its own agent retrieved, the quoted passage must exist in the tool output, and every citation is fetched again and checked for retraction.
  - I built evidence grading from E1 to E6 with confidence you can read, for example “best level E4 (w=0.55); 2 independent sources; abstract-only ×0.9”, so a reviewer can argue with the weighting.
  - I built hybrid retrieval (Qdrant vectors plus PostgreSQL full-text, fused with RRF and reranked) and a Neo4j knowledge graph in which every assertion carries its provenance.
  - I built three human gates. A costly plan waits for approval (H1), every result waits for scientific review (H2) and nothing is released without sign-off (H3). No gate is ever approved automatically, and rejecting needs a reason.
  - I built a model gateway. Agents ask for a tier (route, reason or extract), configuration maps it to hosted Qwen with a local Qwen fallback, and every answer is checked against a JSON schema and asked again if it is invalid.
flow:
  caption: How one research question moves through the platform.
  steps:
    - step: Intake & safety gate
      detail: refuses questions about an individual's care before any model runs
    - step: Planner
      detail: splits the question into parallel agent lanes
    - step: Specialist agents
      detail: call tools only through the MCP gateway, with provenance
    - step: Evidence validator
      detail: re-checks every citation and passage, grades the evidence
    - step: Critic & hypothesis
      detail: objections by severity, the research gap, a suggested experiment
    - step: Scientist review (H2)
      detail: approve or reject with a reason; nothing is auto-approved
    - step: Report (H3)
      detail: released only after sign-off
decisions:
  - title: Refuse at the door, not at the end
    body: The safety gate sits in front of the agents. In the run log, 10 of 50 questions were refused before any model was called, so no tokens were spent. The refusal suggests a research phrasing instead, so scientists work with it rather than around it.
  - title: Show the arithmetic behind every confidence
    body: Confidence is calculated from evidence level, number of independent sources, recency and contradictions, and the calculation is shown. A reviewer can disagree with a weight because they can see it.
  - title: One gateway for every tool and every model
    body: Agents hold no database drivers or web clients of their own, and model names live only in configuration. That gives one place to enforce access and one place to audit it.
  - title: Rejected claims mean it is working
    body: On “What is known about LRRK2 G2019S in Parkinson disease?” the platform made six claims, validated three, kept one as a candidate and rejected two because the evidence it found did not carry them. A tool that only agrees with itself is not doing research.
boundary: Research use only. It does not diagnose, prescribe, choose treatment for an individual or calculate a dose, and a qualified scientist reviews every output. The current pilot runs on a trusted internal network.
next: "Before any wider deployment: TLS in front of the platform. A larger model would improve the wording of hypotheses; the evidence, provenance and validation machinery around it stays the same."
story:
  who: Biomedical researchers and scientists, for example in pharma, biotech or university labs.
  situation: They need to know what the evidence says about a gene variant, a protein, a drug or a disease, and exactly where each fact comes from.
  problem: Doing that properly takes days of reading papers and checking databases. General chatbots are quick, but they invent references and sometimes slip into medical advice, which is unsafe.
  how:
  - The scientist types a question in plain English.
  - A safety gate turns away anything about one person's care, such as dosing or treatment.
  - A planner splits the question into parts, and specialist agents work in parallel on papers, genes, proteins, pathways, drugs and clinical trials.
  - Each agent can only use its approved tools, and every result is stamped with where and when it came from.
  - A validator re-checks every citation and grades the evidence, and a critic lists what could be wrong.
  - The scientist reviews the claims and approves or rejects them. Nothing is released without that.
  example: Asked what is known about the LRRK2 G2019S variant in Parkinson's disease, it made six claims, validated three, kept one as uncertain and rejected two because the papers it found did not support them, and it showed the evidence for each.
  result: In testing, invented citations got through zero times and real ones were always kept, and the right paper appeared in the top ten results 98% of the time.
---
