---
title: "AI-Powered HR Management Platform"
codename: "Agentic AI HRMS"
summary: HR staff type a request in plain language, such as “hire a senior backend developer”. A team of AI agents runs the workflow, and HR approves every recommendation.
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
problem: HR teams spend hours on repetitive work. That includes writing job descriptions, screening resumes, scheduling interviews and answering the same policy questions.
constraints:
  - People decisions stay with people
  - Policy answers must be grounded in the organisation’s own documents
built:
  - I built a LangGraph coordinator that routes each request to specialist agents. They are Recruitment, Resume Parser, Candidate Matcher, Interview Scheduler, Onboarding, Performance and an HR Chatbot.
  - I built shared A-MEM knowledge memory. The agents build on each other’s context across a whole hiring cycle.
  - I built self-correcting agentic RAG over HR policies and records.
  - I built human-in-the-loop review for every recommendation. I also built MCP tools for the systems the agents act on.
flow:
  caption: One plain-language request, from start to finish.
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
boundary: Agents recommend; HR decides. No candidate decision is made without a person.
story:
  who: HR teams.
  situation: They spend hours writing job descriptions, screening CVs, scheduling interviews and answering the same policy questions.
  problem: This repetitive work slows hiring down and takes time away from the people side of HR.
  how:
  - HR types a request in plain language, such as “hire a senior backend developer”.
  - 'A coordinator sends it to the right specialist agents: recruitment, CV parsing, candidate matching, interview scheduling, onboarding, performance and an HR chatbot.'
  - The agents share a memory, so context carries across the whole hiring cycle.
  - Every recommendation goes to HR for review before anything happens.
  example: For example, from one request the agents draft the job description, rank the applicants against it and propose interview slots, and HR approves each step.
  result: Seven agents take on the repetitive steps, and HR still reviews every recommendation.
---
