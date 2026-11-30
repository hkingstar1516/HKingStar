---
title: "Autonomous Agentic-AI Cyber-Defence Platform"
codename: "ARGUS"
summary: A web and API firewall where a local team of AI security-analyst agents examines requests before they reach the website it protects. It caught 91.0% of 3,551 unseen attacks sent through the live edge, runs on one GPU and sends no data off the premises.
category: AI Security
tags: [Agentic AI]
status: measured
context: Independent
role: Lead engineer — architecture, agents, detection engine and SOC console
order: 1
featured: true
stack: [LangGraph, Qwen3-8B-AWQ, vLLM, MCP, OpenSearch, Kafka, Neo4j, Qdrant, OpenCTI, Zeek, Falco]
metrics:
  - value: "91.0%"
    label: of unseen attacks caught
    note: 3,551 blind attack requests through the live edge, one 16 GB GPU
  - value: "26"
    label: specialist agents live
    note: producing tool-backed findings inline
  - value: "1,227"
    label: compliance controls across 26 frameworks
    note: per-incident mapping agreed 43 of 43 times
  - value: "120 / 141"
    label: roadmap controls delivered
    note: 50 exactly as specified, the rest through working alternatives
problem: Rule-based firewalls miss new attack patterns. Many regulated or classified sites cannot send their traffic or telemetry to a cloud AI service at all. Those sites need AI-grade detection that runs entirely on their own hardware and does not block their real users.
constraints:
  - Fully air-gapped, with no external model or API at run time
  - The whole reasoning team runs on one mid-range GPU (NVIDIA A2, 16 GB)
  - Aim for zero false positives, because a blocked customer is an outage
  - Strictly defensive scope
built:
  - I built a verify-before-serve edge gateway. The protected website has no public port, so every request must pass the edge first. Novel requests are held until they are judged, and overload turns into queuing and retries rather than unchecked traffic.
  - I built a 26-agent LangGraph mesh of specialist analyst roles (web app, API, identity, threat intel, forensics, cloud, OT and more). They run on one local Qwen3-8B-AWQ served by vLLM, hand work to each other within bounds and end in one verdict.
  - I built a deterministic detection engine with 78 signature classes, recursive decoding and behavioural baselines, plus a closed loop that adds learned signatures (102 so far) only after they pass ReDoS, zero-false-positive and recall gates. The agents use its output as evidence; it never blocks on its own. On the benign test set the signatures block nothing.
  - I built 20 MCP tool servers with 265 tool endpoints that give the agents real security tooling, from threat intel (MISP, OpenCTI) and network sensors (Zeek, Suricata) to endpoint telemetry (osquery, Velociraptor, Falco), malware sandboxing, vulnerability scanning and AI-attack defence.
  - I built AI self-defence. A dedicated MCP server scans prompts, outputs and model files for injection and poisoning, and in testing it flagged the attacks while passing the clean inputs.
  - I built the SOC console and 13 dashboards on live data, with MITRE-tagged incident reports, and a compliance engine that maps each incident to 1,227 controls across 26 frameworks.
layers:
  caption: Requests move from top to bottom. Every layer runs on the operator’s own hardware.
  bands:
    - name: Edge proxy
      note: Every request passes here; the protected app has no public port
      items: [Token bucket, Reflex patterns, Enforce 403 or serve]
    - name: Triage gate
      note: Seven stages per request, ending in a zero-false-positive veto
      items: [Signature sensor, MCP evidence, 7 specialist personas]
    - name: Agent swarm
      note: Deep investigation in the background, plus a session behaviour analyst
      items: [LangGraph router, 27 specialists, Risk aggregator]
    - name: Learning
      note: Missed attacks become signatures only after strict gates
      items: [ReDoS check, Zero-FP gate, Hot reload]
    - name: Tool grid
      note: Real security tools exposed to agents over MCP
      items: [20 MCP servers, 265 tools, Airflow playbooks]
    - name: Data & models
      note: Search, memory and threat intelligence all run on the box
      items: [Qwen3-8B on vLLM, OpenSearch, Neo4j, Qdrant]
decisions:
  - title: Agents decide, and deterministic code can veto
    body: LLM verdicts vary with sampling, so a block must rest on an indicator taken from the request itself and corroborated by the evidence. The signatures alone block nothing on the benign test set. Keeping legitimate traffic unblocked on the live path is the main open work.
  - title: One local model instead of seventy-five
    body: The roadmap named 75 specialist models. One Qwen3-8B-AWQ, with deterministic code and retrieval around it, delivers those capabilities on a single 16 GB GPU, which keeps the system small enough to run air-gapped.
  - title: Hold and verify, rather than block or pass inline
    body: Novel requests wait at the edge, which gives the agents the time they need on one GPU. Known-benign traffic stays on a fast lane, and overload turns into retries, never into serving unchecked traffic.
boundary: Defensive only. The system detects, verifies, contains and reports, and every irreversible containment action needs human approval. Some integrations wait on outside feeds or credentials, and the internal audit lists them openly.
next: "Next: cut false positives on the live path toward zero, add high-availability inference so one GPU is not a single point of failure, and wire the feeds that some Phase 2 agents (email, SaaS posture, digital risk) are still waiting for."
story:
  who: Security teams at sensitive or regulated organisations, such as banks, hospitals, government sites and factories, that are not allowed to send their web traffic to a cloud AI service.
  situation: Their websites and APIs face a steady stream of attacks, and new kinds keep appearing.
  problem: An ordinary firewall works from fixed rules, so it only catches what it has seen before. Asking a cloud AI for a second opinion would send private traffic outside, which these organisations cannot do.
  how:
  - Every visitor's request goes to ARGUS first. The real website has no public door of its own.
  - Familiar, harmless requests go straight through on a fast lane.
  - Anything new is held for a moment while a team of 26 AI security analysts looks at it, each with its own speciality, such as web attacks, identity or threat intelligence.
  - The analysts gather evidence with real security tools. Fixed signatures add their findings too, but they never block anything on their own.
  - A request is blocked only when there is concrete evidence taken from the request itself. Otherwise it goes through.
  - Every decision becomes an incident report for the security team, tagged with the attack technique.
  example: For example, a login request hides an SQL-injection payload, encoded so that a simple rule would not recognise it. ARGUS holds it, the analysts decode it, find the injection and point to the exact text that proves it, so the request is blocked and the team can see why.
  result: In a blind test through the live system it caught 91.0% of 3,551 attacks it had never seen, on one 16 GB GPU, with nothing leaving the building. Making sure every genuine visitor always gets through is the part still being tightened.
---
