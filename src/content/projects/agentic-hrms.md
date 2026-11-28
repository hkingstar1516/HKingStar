---
title: Agentic AI HR management platform
summary: HR staff type a plain-language request — “hire a senior backend developer” — and a team of AI agents runs the workflow end to end, with HR approving every recommendation.
category: Agentic AI
tags: []
status: built
context: Independent
role: Solo — architecture and build
order: 9
featured: false
stack: [LangGraph, LangChain, A-MEM, Qdrant, Neo4j, Redis, PostgreSQL, FastAPI, MCP, Ollama]
metrics:
  - value: "7"
    label: specialist agents
    note: recruitment → HR chatbot
  - value: "100%"
    label: of recommendations reviewed by HR
    note: human-in-the-loop by design
problem: HR teams spend hours on repetitive work — writing job descriptions, screening resumes, scheduling interviews and answering the same policy questions.
constraints:
  - People decisions stay with people
  - Policy answers must be grounded in the organisation’s own documents
  - Runs on a local model when data must stay in-house
built:
  - A LangGraph coordinator that routes each request to specialist agents — Recruitment, Resume Parser, Candidate Matcher, Interview Scheduler, Onboarding, Performance and an HR Chatbot.
  - Shared A-MEM knowledge memory, so agents build on each other’s context across a whole hiring cycle.
  - Self-correcting agentic RAG over HR policies and records.
  - Human-in-the-loop review on every recommendation, and MCP tools for the systems the agents act on.
flow:
  caption: One plain-language request, end to end.
  steps:
    - step: Request
      detail: HR asks in plain language
    - step: Coordinator
      detail: Plans the workflow and routes it
    - step: Specialists
      detail: Parse, match, schedule, onboard
    - step: Memory + RAG
      detail: Policies, records, earlier decisions
    - step: HR approval
      detail: Every recommendation is reviewed
decisions:
  - title: A coordinator with narrow specialists
    body: Small agents with their own tools are easier to test, trace and replace than one large prompt that tries to do everything.
  - title: Self-correcting retrieval
    body: When the retrieved policy text does not support an answer, the agent re-queries instead of guessing — policy answers must be grounded.
  - title: HR approves, agents recommend
    body: Hiring decisions affect people. Agents draft, rank and schedule; HR makes every decision.
boundary: Agents recommend; HR decides. No candidate decision is made without a person.
---
