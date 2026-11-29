---
title: "Autonomous Agentic-AI Cyber-Defence Platform"
codename: "ARGUS"
summary: A web and API firewall. A local swarm of AI security-analyst agents checks every request before it reaches the origin. It reaches 91.0% recall at 0.00% false positives on one GPU, and no data leaves the premises.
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
    note: 3,551 attack requests, 1× NVIDIA A2
  - value: "0.00%"
    label: false-positive rate
    note: 638,682 legitimate requests
  - value: "~799 req/s"
    label: fast-lane throughput
    note: measured on 1× NVIDIA A2
  - value: "98.6%"
    label: prompt-injection detection
    note: jailbreak 100%, tool injection 100%
problem: Rule-based firewalls miss new attack patterns. Many regulated or classified sites cannot send their traffic or telemetry to a cloud AI service at all. Those sites need AI-grade detection that runs entirely on their own hardware and never blocks a legitimate user.
constraints:
  - Fully air-gapped, with no external model or API at run time
  - The whole reasoning mesh runs on one mid-range GPU (NVIDIA A2)
  - Zero tolerance for false positives, because a blocked customer is an outage
  - Strictly defensive scope
built:
  - I built a verify-before-serve edge gateway. It holds each request until the request is proven safe, and it fails closed. Under load it queues and retries. It never serves unverified traffic and never drops a request.
  - I built a 26-agent LangGraph mesh of specialist analyst roles (web app, API, identity, threat intel, forensics and more). The agents run on a local Qwen3-8B-AWQ served by vLLM. Hand-offs can run between any two agents, within bounds, and end in one corroborated verdict.
  - I built a deterministic detection engine with signatures, recursive decoding and behavioural baselines. The agents treat its output as evidence. The engines never block on their own.
  - I built 15 MCP tool servers that expose real security tooling to the agents. Copyleft forensics tools run as isolated, evidence-only services.
  - I built zero-false-positive guards. A block must rest on a request-derived indicator and be corroborated. If not, it is downgraded to benign.
  - I built a self-learning loop that turns confirmed incidents into new detections. Those detections still pass the same zero-false-positive gate. I also built a live SOC console with MITRE-tagged incident reports.
layers:
  caption: Requests move from top to bottom. Every layer runs on the operator’s own hardware.
  bands:
    - name: Edge gateway
      note: Holds each request and checks it before the origin sees it
      items: [Verify-before-serve proxy, Fail-closed queue, Valkey rate limits]
    - name: Agent mesh
      note: Specialist analysts reason, call tools and hand off to one verdict
      items: [LangGraph, 26 analyst agents, Structured decoding, Human approval for irreversible actions]
    - name: Zero-FP guardrails
      note: A block needs an indicator that is grounded and corroborated
      items: [Deterministic guard functions, Grammar-constrained output, Risk fusion]
    - name: Detection engines
      note: They supply evidence, never verdicts
      items: [Signatures + recursive decode, Behavioural baselines, YARA / Sigma]
    - name: Tool grid
      note: Real security tools exposed to agents over MCP
      items: [15 MCP tool servers, Isolated forensics services]
    - name: Data & models
      note: The threat graph, search and memory all run on the box
      items: [Qwen3-8B-AWQ on vLLM, OpenSearch, Qdrant, Neo4j, Kafka]
    - name: Deployment & trust
      note: Air-gapped by default
      items: [Kubernetes, Air-gap Helm, CycloneDX SBOM + model-BOM]
decisions:
  - title: Agents decide, and deterministic code can veto
    body: LLM verdicts vary with sampling. I required a request-derived, corroborated indicator before any block. That makes the 0.00% false-positive rate a property of the system, not of a lucky model run. It held when stronger local models were swapped in.
  - title: Hold and verify, rather than block or pass inline
    body: I hold novel requests at the edge. That gives the mesh the time it needs on a single GPU. Known-benign traffic stays on a fast lane. Failing closed means overload turns into retries, never into serving unverified traffic.
  - title: A licence-clean build gate
    body: Shipping on-prem means shipping every dependency. A CI gate with a CycloneDX SBOM and model-BOM blocks SSPL, BSL and linked-AGPL components. MinIO, Redis 7.4+, Vault and Kong were swapped for SeaweedFS, Valkey, OpenBao and Envoy.
boundary: Defensive only. The system detects, verifies, contains and reports. Adversary emulation is limited to authorised breach-and-attack simulation on the operator’s own estate. Every irreversible containment action needs human approval.
next: "Next phase (design target): high-availability inference to remove the single-GPU availability bottleneck, and an inline behavioural lane that would block multi-request attacks (credential stuffing, C2 beaconing, enumeration) at the first probe, not contain them afterwards."
---
