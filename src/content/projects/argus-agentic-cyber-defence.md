---
title: "Autonomous Agentic-AI Cyber-Defence Platform"
codename: "ARGUS"
summary: A web and API firewall where a local swarm of AI security-analyst agents verifies every request before it reaches the origin — 91.0% recall at 0.00% false positives on one GPU, with no data leaving the premises.
category: AI Security
tags: [Agentic AI]
status: measured
context: Independent
role: Solo — architecture, agents, detection engine and SOC console
order: 1
featured: true
stack: [LangGraph, Qwen3-8B-AWQ, vLLM, MCP, OpenSearch, Qdrant, Neo4j, Valkey, Kafka, Kubernetes]
metrics:
  - value: "91.0%"
    label: recall on blind attacks
    note: 3,551 attack requests · 1× NVIDIA A2
  - value: "0.00%"
    label: false-positive rate
    note: 638,682 legitimate requests
  - value: "~799 req/s"
    label: fast-lane throughput
    note: measured on 1× NVIDIA A2
  - value: "98.6%"
    label: prompt-injection detection
    note: jailbreak 100% · tool injection 100%
problem: Rule-based firewalls miss new attack patterns, and many regulated or classified sites cannot send their traffic or telemetry to a cloud AI service at all. They need AI-grade detection that runs entirely on their own hardware — and that never blocks a legitimate user.
constraints:
  - Fully air-gapped — no external model or API at run time
  - One mid-range GPU (NVIDIA A2) for the whole reasoning mesh
  - Zero tolerance for false positives — a blocked customer is an outage
  - Strictly defensive scope
built:
  - A verify-before-serve edge gateway that holds each request until it is proven safe and fails closed — under load it queues and retries; it never serves unverified traffic and never drops a request.
  - A 26-agent LangGraph mesh of specialist analyst roles (web app, API, identity, threat intel, forensics and more) on a local Qwen3-8B-AWQ served by vLLM, with bounded any-to-any hand-offs that end in one corroborated verdict.
  - A deterministic detection engine — signatures, recursive decoding and behavioural baselines — whose output the agents treat as evidence. Engines never block on their own.
  - 15 MCP tool servers that expose real security tooling to the agents; copyleft forensics tools run as isolated, evidence-only services.
  - Zero-false-positive guards — a block must be grounded in a request-derived indicator and corroborated, or it is downgraded to benign.
  - A self-learning loop that turns confirmed incidents into new detections behind the same zero-false-positive gate, and a live SOC console with MITRE-tagged incident reports.
layers:
  caption: The request path, top to bottom. Every layer runs on the operator’s own hardware.
  bands:
    - name: Edge gateway
      note: Holds every request and verifies it before the origin sees it
      items: [Verify-before-serve proxy, Fail-closed queue, Valkey rate limits]
    - name: Agent mesh
      note: Specialist analysts reason, call tools and hand off to one verdict
      items: [LangGraph, 26 analyst agents, Structured decoding, Human approval for irreversible actions]
    - name: Zero-FP guardrails
      note: A block needs a grounded, corroborated indicator
      items: [Deterministic guard functions, Grammar-constrained output, Risk fusion]
    - name: Detection engines
      note: Supply evidence, never verdicts
      items: [Signatures + recursive decode, Behavioural baselines, YARA / Sigma]
    - name: Tool grid
      note: Real security tools exposed to agents over MCP
      items: [15 MCP tool servers, Isolated forensics services]
    - name: Data & models
      note: Threat graph, search and memory on the box
      items: [Qwen3-8B-AWQ on vLLM, OpenSearch, Qdrant, Neo4j, Kafka]
    - name: Deployment & trust
      note: Air-gapped by default
      items: [Kubernetes, Air-gap Helm, CycloneDX SBOM + model-BOM]
decisions:
  - title: Agents decide — deterministic code can veto
    body: LLM verdicts vary with sampling. Requiring a request-derived, corroborated indicator before any block makes the 0.00% false-positive rate a property of the system rather than of a lucky model run, and it held when stronger local models were swapped in.
  - title: Hold and verify instead of block-or-pass inline
    body: Holding novel requests at the edge gives the mesh the time it needs on a single GPU while known-benign traffic stays on a fast lane. Failing closed means overload degrades into retries, never into serving unverified traffic.
  - title: A licence-clean build gate
    body: Shipping on-prem means shipping every dependency. A CI gate with a CycloneDX SBOM and model-BOM blocks SSPL, BSL and linked-AGPL components — MinIO, Redis 7.4+, Vault and Kong were replaced with SeaweedFS, Valkey, OpenBao and Envoy.
boundary: Defensive only. The system detects, verifies, contains and reports. Adversary emulation is limited to authorised breach-and-attack simulation of the operator’s own estate, and every irreversible containment action needs human approval.
next: "Next phase (design target): high-availability inference to remove the single-GPU availability bottleneck, and an inline behavioural lane that blocks multi-request attacks — credential stuffing, C2 beaconing, enumeration — at the first probe instead of containing them afterwards."
---
