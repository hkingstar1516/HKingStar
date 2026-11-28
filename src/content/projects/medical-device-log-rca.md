---
title: Medical-device log intelligence & root-cause analysis
summary: A 5-agent LangGraph pipeline reads 10,000-line surgical-device logs, finds the root cause and writes an FDA-compliant report — diagnosis cut from 3–4 days to about 10 minutes. Published at RASSE 2025.
category: Agentic AI
tags: [Bio & Health]
status: published
context: Capgemini
client: Surgical-device maker
role: Pipeline design, model fine-tuning and retrieval
period: Capgemini Engineering
order: 3
featured: true
stack: [LangGraph, LangChain, Qwen 3 (8B), Llama 3, ChromaDB, spaCy, PyTorch, FastAPI, PostgreSQL, Redis, LangSmith]
metrics:
  - value: "3–4 days → ~10 min"
    label: fault diagnosis time
    note: per incident
  - value: "10,000+"
    label: log lines per case
    note: XML · JSON · binary
  - value: "5"
    label: agents in a stateful chain
    note: parser → compliance
  - value: "RASSE 2025"
    label: peer-reviewed publication
problem: When a surgical device fails, engineers read logs of 10,000+ lines to find small faults such as network errors, wiring issues or power cuts. The manual review took 3–4 days and delayed surgeries.
constraints:
  - Reports must follow FDA 21 CFR Part 820 and ISO 13485
  - Mixed XML, JSON and binary log formats
  - Few labelled incidents to learn from
built:
  - A Log Parser agent that normalises XML, JSON and binary logs.
  - An Issue Detection agent that isolates abnormal events.
  - An Error Analysis agent that matches error signatures to past incidents.
  - A Root Cause agent that applies Bayesian reasoning over the chained context to pinpoint the fault and its fix.
  - A Compliance agent that writes reports to FDA 21 CFR Part 820 and ISO 13485.
  - Fine-tuned Qwen 3 (8B) on device documentation and the FDA MAUDE database, and built a ChromaDB knowledge base (~230 curated logs, 20 unique incidents) with hybrid retrieval (dense + BM25) and cross-encoder re-ranking.
flow:
  caption: A stateful chain — each agent passes its findings to the next.
  steps:
    - step: Parse
      detail: Normalise XML, JSON and binary logs
    - step: Detect
      detail: Isolate abnormal events
    - step: Match
      detail: Error signatures against past incidents
    - step: Reason
      detail: Bayesian root cause over the chained context
    - step: Report
      detail: FDA 21 CFR 820 / ISO 13485 write-up
decisions:
  - title: A stateful chain instead of one big prompt
    body: Each agent passes accumulated, pruned state forward, so later agents reason over what earlier agents established rather than re-reading 10,000 lines — the idea behind the RASSE 2025 paper.
  - title: Fine-tune a small model on the domain
    body: Device vocabulary and failure modes are specific. An 8B model tuned on device documentation and MAUDE reports understands them and runs on local infrastructure.
  - title: Hybrid retrieval with re-ranking
    body: Error codes match lexically (BM25) while symptoms match semantically (dense vectors). A cross-encoder re-ranks the merged list before the agents see it.
boundary: Engineers review every root-cause report before acting on it. The system shortens diagnosis; it does not sign off a device.
---
