---
title: "Autonomous Agentic-AI Cyber-Defence Platform"
codename: "ARGUS"
summary: An agentic-AI web application firewall and security-operations platform for banks and government, on the client's own server. Every request is held at the edge while 4 to 8 specialist AI agents, drawn from 27, investigate it with real security tools and vote. A threat vote only counts if the agent quotes the attack from the request itself.
category: AI Security
tags: [Agentic AI]
status: measured
context: Independent
role: Lead engineer — architecture, agents, detection engine and SOC console
order: 1
featured: true
stack: [LangGraph, vLLM, MCP, OpenSearch, Kafka, Neo4j, Qdrant, OpenCTI, Zeek, Falco]
metrics:
  - value: "91.0%"
    label: of 3,551 known attacks blocked live
    note: 1 Jul 2026, earlier test estate; none of 12 genuine requests blocked
  - value: "5 in 29,251"
    label: false positives against confirmed detections
    note: lifetime counter, 4 Oct 2026
  - value: "280"
    label: security tools on 19 MCP servers
    note: 4 to 8 of 27 active agents investigate each request
  - value: "1,690"
    label: compliance controls across 38 frameworks
    note: coverage mapping, not a certified audit
problem: Rule-based firewalls miss new attack patterns, and a block that rests on a score nobody can read is hard to trust. Many banks and government bodies cannot send their traffic or telemetry to a cloud AI service at all. They need AI-grade detection that runs on their own hardware, explains every decision and lets genuine customers through.
constraints:
  - No request data goes to any AI service, and it can run fully air-gapped with every outside call blocked
  - The whole reasoning team runs on one server with one mid-range GPU (NVIDIA A2, 16 GB)
  - Block a genuine customer as rarely as possible, because a blocked customer is an outage
  - The protected application does not change; it simply accepts traffic only from ARGUS
built:
  - I built the verify-before-serve edge. Each request is held while the agents investigate; a confirmed attack gets a 403 and its address goes on that application's block list, a genuine request is served. With no verdict a request is not served (the client retries), and a background reconciler gives every request a full verdict.
  - I built the agent panel on LangGraph. 4 to 8 specialists, drawn from 27 active agents, investigate each request with real tools and vote, and a threat vote counts only if the agent quotes the part of the request that is the attack and the quote is really there. Beyond the edge the same agents work as a SOC, with cases, threat hunting, forensics and response playbooks.
  - I built a deterministic detection engine of about 76 attack classes that gives the agents evidence and never decides on its own; alone it matched none of 580,402 benign requests (June 2026), so it adds no false positives of its own. When the agents catch an attack it missed, they draft a signature that goes live only if it matches no genuine traffic in the test set, passes a speed check and catches the attack. 154 signatures are learned so far, 152 of them drafted by the agents.
  - "I built the tool grid: 280 security tools on 19 MCP servers, from threat intelligence (MISP, OpenCTI) and network sensors (Zeek, Suricata) to endpoint telemetry (osquery, Velociraptor, Falco), malware sandboxing, vulnerability scanning and AI-attack testing."
  - I built the SOC console. Every verdict is stored with each agent's vote, the evidence it cited, the tools it ran and the MITRE ATT&CK technique; evidence bundles are sealed with SHA-256 and an RFC 3161 timestamp, and the compliance view maps incidents to 1,690 controls in 38 frameworks.
  - "In the reference deployment it protects five bank and government applications, from retail internet banking and a PSD2 open-banking API to a GenAI support assistant. On 4 October 2026 it had judged 239 requests there: 135 attacks blocked, 93 served and 11 held for review."
layers:
  caption: Requests move from top to bottom. Every layer runs on the operator’s own hardware.
  bands:
    - name: Edge proxy
      note: Every request passes here; the protected app has no public port
      items: [Token bucket, Reflex patterns, Enforce 403 or serve]
    - name: Triage gate
      note: Fast gates, engine evidence and an agent panel whose threat votes must quote the attack
      items: [Detection engine, MCP evidence, 4–8 agents vote]
    - name: Agent swarm
      note: Deep investigation in the background, plus a session behaviour analyst
      items: [LangGraph router, 27 active agents, Risk aggregator]
    - name: Learning
      note: Missed attacks become signatures only after strict gates
      items: [Genuine-traffic check, Speed check, Recall check]
    - name: Tool grid
      note: Real security tools exposed to agents over MCP
      items: [19 MCP servers, 280 tools, Response playbooks]
    - name: Data & models
      note: Search, memory and threat intelligence all run on the box
      items: [Local model on vLLM, OpenSearch, Neo4j, Qdrant]
decisions:
  - title: Agents decide, and deterministic code can veto
    body: LLM verdicts vary with sampling, so a threat vote counts only if the agent quotes the attack from the request and the quote is really there. Signatures are evidence, never the decision. Over its lifetime the platform has had 5 false positives against 29,251 confirmed detections, and a blocked visitor can be unblocked with one click.
  - title: A request cannot give the agents orders
    body: Request content is fenced off as untrusted input, so text inside a request cannot instruct the agents, and a vote without evidence found in the request does not count. The platform also attacks its own model layer with adversarial prompts to check this holds.
  - title: One local model instead of seventy-five
    body: The roadmap named 75 specialist models. One local open-weight model on vLLM, with deterministic code and tools around it, delivers those capabilities on a single 16 GB GPU, which keeps the system small enough to run air-gapped.
  - title: Hold and verify, rather than block or pass inline
    body: Requests wait at the edge, which gives the agents the time they need on one GPU; a verified genuine visitor's clean follow-ups are served at once and judged in the background. Overload turns into retries, never into serving unchecked traffic. Each application can run in monitor mode first, judged and recorded with nothing blocked.
boundary: Defensive only. The agents suggest and a person acts on irreversible containment such as host isolation, account disablement or holding funds. About 20 of the 90 security domains need a feed or hardware before they can detect, and they say so instead of returning a clean result.
next: "Next: shorter first decisions with more GPUs (on one A2 a new request takes minutes in the fully agentic posture), a second inference node for high availability, a fresh full blind run on the current applications, and the feeds for the feed-bound domains."
story:
  who: Security teams at sensitive or regulated organisations, such as banks, hospitals, government sites and factories, that are not allowed to send their web traffic to a cloud AI service.
  situation: Their websites and APIs face a steady stream of attacks, and new kinds keep appearing.
  problem: An ordinary firewall works from fixed rules, so it only catches what it has seen before. Asking a cloud AI for a second opinion would send private traffic outside, which these organisations cannot do.
  how:
  - Every visitor's request goes to ARGUS first. The real website has no public door of its own.
  - A visitor already verified as genuine has their clean follow-up requests served at once and checked in the background.
  - Each request is held for a moment while 4 to 8 AI security analysts, chosen from 27 by speciality (web attacks, identity, threat intelligence and more), look at it.
  - The analysts gather evidence with real security tools. Fixed signatures add their findings too, but they never block anything on their own.
  - A request is blocked only when an analyst quotes the attack from the request itself. Otherwise it is served.
  - Every decision becomes an incident report for the security team, tagged with the attack technique.
  example: For example, a login request hides an SQL-injection payload, encoded so that a simple rule would not recognise it. ARGUS holds it, the analysts decode it, find the injection and point to the exact text that proves it, so the request is blocked and the team can see why.
  result: Through the live edge it blocked 91.0% of 3,551 known attacks and none of 12 genuine requests (1 July 2026, earlier test estate), on one 16 GB GPU with nothing leaving the building. Over its lifetime it has had 5 false positives against 29,251 confirmed detections, all on one GPU.
---
