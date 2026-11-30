---
title: "Medical Device Log Intelligence & Root Cause Analysis"
summary: A 5-agent LangGraph pipeline reads 10,000-line surgical-device logs, finds the root cause and writes an FDA-compliant report. Diagnosis dropped from 3–4 days to about 10 minutes. Published at RASSE 2025.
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
problem: When a surgical device fails, engineers read logs of 10,000+ lines. The faults themselves are small, such as network errors, wiring issues or power cuts. The manual review took 3–4 days and delayed surgeries.
constraints:
  - Reports must follow FDA 21 CFR Part 820 and ISO 13485
  - Logs come in mixed XML, JSON and binary formats
  - Few labelled incidents to learn from
built:
  - A Log Parser agent that normalises XML, JSON and binary logs.
  - An Issue Detection agent that isolates abnormal events.
  - An Error Analysis agent that matches error signatures to past incidents.
  - A Root Cause agent that applies Bayesian reasoning over the chained context to pinpoint the fault and its fix.
  - A Compliance agent that writes reports to FDA 21 CFR Part 820 and ISO 13485.
  - I fine-tuned Qwen 3 (8B) on device documentation and the FDA MAUDE database. I also built a ChromaDB knowledge base (~230 curated logs, 20 unique incidents) with hybrid retrieval (dense + BM25) and cross-encoder re-ranking.
flow:
  caption: A stateful chain. Each agent passes its findings to the next.
  steps:
    - step: Log Parser
      detail: Normalises XML, JSON and binary logs
    - step: Issue Detection
      detail: Isolates abnormal events
    - step: Error Analysis
      detail: Matches error signatures against past incidents
    - step: Root Cause Identification
      detail: Bayesian reasoning over the chained context finds the root cause
    - step: Compliance
      detail: Writes the report to FDA 21 CFR 820 and ISO 13485
decisions:
  - title: A stateful chain, not one big prompt
    body: Each agent passes its findings to the next. The chain carries state forward, with redundancy pruning. That is the method published at RASSE 2025.
story:
  who: Service engineers at a company that makes surgical devices.
  situation: When a surgical device stops, engineers must find out why before it can be used again.
  problem: The answer is buried in logs of more than 10,000 lines. Reading them by hand took 3 to 4 days, and surgeries had to wait.
  how:
  - A parser agent reads the logs, whatever their format, and puts them into one shape.
  - A detection agent picks out the unusual events.
  - An analysis agent compares the error patterns with past incidents.
  - A root-cause agent reasons over everything found so far to name the fault and the fix.
  - The finding is written up in the report format regulators expect.
  example: For example, a fault that turns out to be a brief power cut shows up as a handful of lines among thousands. The agents find those lines, link them to similar past cases and name the cause.
  result: Diagnosis went from 3 to 4 days to about 10 minutes, and the method was peer-reviewed and published at RASSE 2025.
---
