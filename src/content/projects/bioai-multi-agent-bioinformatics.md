---
title: "Multi-Agent Bioinformatics & Personalized Health Platform"
codename: "BioAI"
summary: Turns a person’s genetic and protein data into research insights backed by evidence. It covers variant interpretation, pharmacogenomic alerts and cited literature synthesis. It runs as a team of LangGraph agents that share an agentic memory.
category: Bio & Health
tags: [Agentic AI]
status: core
context: Independent
role: Solo — architecture, pipelines and agents
order: 6
featured: false
stack: [LangGraph, MCP, ESM-2, ProtT5, Biopython, PyTorch, Neo4j, ChromaDB, FastAPI, 3Dmol.js]
metrics:
  - value: "8"
    label: specialist agents in the research swarm
    note: intake → verdict → structure → evidence → report → audit
  - value: "4-type"
    label: agentic memory
    note: episodic, semantic, procedural and working
  - value: "3"
    label: engines
    note: analysis, agentic research and recommendation
problem: Genetic test results are hard for people and clinicians to interpret. Checking a variant or a drug–gene interaction against the research by hand takes days. Smaller labs often have neither bioinformaticians nor compute.
constraints:
  - Research use only, with no clinical or diagnostic claims
  - Every finding must cite its evidence
  - Model and database licences must allow the intended use
built:
  - I built a multi-modal analysis engine. It runs protein language models (ESM-2, ProtT5) with a fallback chain. It also has an embedding service, a model registry and a router.
  - I built a genomic variant pipeline. It parses 23andMe, Ancestry and VCF 4.2 data, runs QC (call rate, Ti/Tv, heterozygosity), and does GRCh38 normalisation and annotation.
  - I built an agentic research engine. It runs RAG over PubMed and bioRxiv with citations. It keeps a Neo4j knowledge graph of genes, variants, diseases, drugs and pathways, plus A-MEM four-type memory.
  - I built an 8-agent LangGraph swarm over MCP (GATEKEEPER, VERDICT, FOLD, WEAVE, SCHOLAR, COMPASS, SCRIBE and AUDITOR). It takes a case from intake to an audited report.
  - The engine produces genetic risk scores and pharmacogenomic drug-response alerts (for example CYP2C19 status). It surfaces both as research findings.
  - I built a 3Dmol.js structure viewer. It marks a variant residue in 3D and colours it by pLDDT confidence.
flow:
  caption: In the disease-identification swarm, each agent hands a richer case to the next.
  steps:
    - step: GATEKEEPER
      detail: Validates files, detects personal data, applies scope policy
    - step: VERDICT
      detail: Classifies variants with ACMG / AMP evidence
    - step: FOLD
      detail: Structure, confidence and binding-site context
    - step: WEAVE · SCHOLAR · COMPASS
      detail: Pathways, knowledge graph, cited literature, recommendations
    - step: SCRIBE · AUDITOR
      detail: Writes the report, then checks every claim against its evidence
decisions:
  - title: Agentic memory instead of plain RAG
    body: Research runs build on each other. A-MEM’s linked notes let agents recall a previous case’s evidence chain, not just similar text. Memory is scoped per project, so it can never cross users.
  - title: Tools measure, models explain
    body: Variant calls, QC metrics and structure scores come from validated tools; the LLM interprets and cites them. Outputs stay reproducible and every number is checkable.
  - title: Licences shape the model router
    body: Some structure-prediction weights are non-commercial. The router can swap in permissively licensed alternatives (ESMFold, ColabFold / OpenFold, Boltz-2) without changing the agents.
boundary: Research use only. Patient-level outputs are labelled as research findings, not medical advice or diagnosis. A clinical product would be a separate, regulated track.
next: "Next (design target): a multi-tenant research workspace. It would add plan approval, a live view of every agent hand-off and tool call, validated nf-core pipelines on Kubernetes and a sandboxed notebook. It would also expand from rare disease and structure analysis to more research domains."
---
