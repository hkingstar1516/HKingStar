---
title: "Automated LLM Evaluation & Testing in GitLab CI/CD with Promptfoo"
codename: "MOP Agent"
summary: The agent's behaviour lives in prompt and skill files, so I built a test suite for it. 672 Promptfoo tests run on every push, graded by an LLM judge. Each verdict and its reason lands in the merge request.
category: LLMOps & Eval
tags: [Agentic AI]
status: ci
context: Capgemini
client: Telecom client
role: Test framework and CI pipeline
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
problem: The MOP Agent drafts Methods of Procedure for telecom network upgrades. Its behaviour lives in prompt and skill files that pytest cannot check. A small wording change could break it silently. Developers only found such problems after deployment, by testing by hand.
constraints:
  - Enterprise Azure LLM gateway behind MSAL authentication
  - Shared Kubernetes CI runners with tight memory limits
  - Gateway rate limits (HTTP 429)
  - Results must show up in the merge request, where developers already work
built:
  - "I took Promptfoo from proof of concept to a regression framework of 672 tests in 20 suites. It covers content generation, summarisation, system-prompt rules, role-based access (Practitioner, Global SME, Project SME) and data-leak security checks."
  - I wrote a custom provider for the enterprise Azure LLM gateway, with MSAL auth. An LLM-as-a-judge grader handles rubric checks. JUnit XML reports show up in GitLab merge requests.
  - A config validator makes sure every test loads its intended prompt. Correct loading went from about 40% to 100%.
  - Node.js bridges feed one shared Python process, which runs 16 calls at once. This replaces a new Python worker pool for every judge call.
  - Two parallel shards with controlled concurrency and 429 back-off. A response cache that never stores failed or cut-off answers. Change-aware runs that skip unaffected suites.
  - I root-caused 276 failures and sorted them into six categories. I applied 181 verified fixes and raised 21 genuine prompt and skill bugs with their owners.
flow:
  caption: What happens on every push, with no manual steps.
  steps:
    - step: Push
      detail: A developer changes a prompt, a skill or a code file
    - step: Select
      detail: Only affected suites run. Code-only pushes skip the AI tests.
    - step: Run
      detail: 2 shards, 16 concurrent calls, temperature 0, with retries
    - step: Judge
      detail: Rubrics go to an LLM judge. Deterministic asserts run too.
    - step: Report
      detail: The merge request shows the input, answer, verdict and reason
decisions:
  - title: One shared Python process, not a pool per call
    body: Promptfoo started a new pool of Python workers for every judge call. That meant 528 processes and 3.7 GB for 32 tests, and it crashed Kubernetes CI nodes. Node.js bridges into one long-lived process instead. Pod memory dropped by about 83%, with no crashes.
  - title: Never cache a failure
    body: Caching makes reruns fast. But a cached timeout or truncated answer would hide a real regression, so the cache stores only complete, successful responses.
  - title: Run only what changed
    body: Code-only pushes skip the AI tests. Prompt changes run only the affected suites. That keeps the full suite affordable on every push.
boundary: Tests run at temperature 0, with retries and a 2% error tolerance. Every verdict comes with its reason in the merge request.
next: I presented the proof of concept to leadership for adoption.
story:
  who: The developers of an AI assistant that writes network-upgrade procedures for a telecom company.
  situation: The assistant's behaviour lives in prompt and instruction files, and those files change often.
  problem: Normal code tests cannot check prompts, so a small wording change could quietly change what the assistant writes. Problems only showed up after release, when someone tested by hand.
  how:
  - Every push runs 672 test cases against the assistant automatically.
  - A second AI acts as a judge and grades each answer against a written rubric.
  - A checker makes sure each test really loads the prompt it is meant to test.
  - The results, with the judge's reasons, appear in the merge request, so reviewers see what broke and why.
  example: For example, a developer rewords one instruction about formatting. On the next push two summary tests fail, and the merge request shows the judge's reason before anything reaches users.
  result: The suite grew from 83 to 672 tests, a full run fell from 45 to 6 minutes with 83% less memory, and the share of tests loading their intended prompt went from about 40% to 100%.
---
