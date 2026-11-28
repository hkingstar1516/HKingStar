---
title: LLM evaluation & testing in CI/CD
codename: MOP Agent
summary: Brought unit-test discipline to an agentic assistant whose behaviour lives in prompt and skill files — 672 Promptfoo tests run on every push, graded by an LLM judge, with each verdict and its reason posted in the merge request.
category: LLMOps & Eval
tags: [Agentic AI]
status: ci
context: Capgemini
client: Tier-1 telecom client
role: Owner of the test framework and CI pipeline
period: Capgemini Engineering
order: 2
featured: true
stack: [Promptfoo, Python, Node.js, GitLab CI/CD, Kubernetes, Azure LLM gateway, MSAL, LLM-as-a-judge, JUnit XML]
metrics:
  - value: "83 → 672"
    label: regression tests
    note: 13 → 20 suites
  - value: "−83%"
    label: peak CI memory
    note: 3.7 GB → ~650 MB per pod
  - value: "45 → 6 min"
    label: full-run time
    note: per shard · 0 infrastructure errors
  - value: "40% → 100%"
    label: tests loading their intended prompt
    note: after a config validator
problem: The MOP Agent drafts Methods of Procedure for telecom network upgrades. Its behaviour lives in prompt and skill files that pytest cannot check, so a small wording change could silently break it — and developers found such problems only after deployment, by testing by hand.
constraints:
  - Enterprise Azure LLM gateway behind MSAL authentication
  - Shared Kubernetes CI runners with tight memory limits
  - Gateway rate limits (HTTP 429)
  - Results must appear where developers already work — the merge request
built:
  - "Took Promptfoo from proof of concept to a 672-test, 20-suite regression framework covering content generation, summarisation, system-prompt rules, role-based access (Practitioner, Global SME, Project SME) and data-leak security checks."
  - A custom provider for the enterprise Azure LLM gateway with MSAL auth, an LLM-as-a-judge grader for rubric checks, and JUnit XML reports surfaced in GitLab merge requests.
  - A config validator that guarantees every test loads its intended prompt — correct loading went from about 40% to 100%.
  - Node.js bridges feeding one shared Python process that runs 16 calls concurrently, replacing a new Python worker pool per judge call.
  - Two parallel shards with controlled concurrency and 429 back-off, a response cache that never stores failed or cut-off answers, and change-aware runs that skip unaffected suites.
  - Root-caused 276 failures into six categories, applied 181 verified fixes and surfaced 21 genuine prompt and skill bugs to their owners.
flow:
  caption: What happens on every push — zero manual steps.
  steps:
    - step: Push
      detail: A developer changes a prompt, skill or code file
    - step: Select
      detail: Change-aware — only affected suites run; code-only pushes skip AI tests
    - step: Run
      detail: 2 shards · 16 concurrent calls · temperature 0 · retries
    - step: Judge
      detail: LLM-as-a-judge rubrics plus deterministic asserts
    - step: Report
      detail: Input, answer, verdict and reason in the merge request
decisions:
  - title: One shared Python process instead of a pool per call
    body: Promptfoo started a new pool of Python workers for every judge call — 528 processes and 3.7 GB for 32 tests — which crashed Kubernetes CI nodes. Node.js bridges into one long-lived process cut pod memory by about 83% with no crashes.
  - title: Never cache a failure
    body: Caching makes reruns fast, but a cached timeout or truncated answer would hide a real regression. The cache stores only complete, successful responses.
  - title: Change-aware runs
    body: Code-only pushes skip AI tests and prompt changes run only the affected suites, so the full suite stays affordable on every push.
boundary: Tests run at temperature 0 with retries and a 2% error tolerance, and the judge’s reason is always shown beside its verdict so a person can overrule it.
next: Presented to leadership as the pattern for testing other agentic assistants the same way.
---
