---
title: "Agentic Sales & Outreach Platform"
codename: "Sales Engine"
summary: A self-hosted sales platform for an AI services company. It watches public tenders, funding calls, job adverts and news, matches them to what the company sells, researches each company, finds real contacts and drafts emails, replies, briefs, proposals and contracts. AI agents prepare the work and a person approves anything that leaves. Every model runs on the company's own server.
category: Agentic AI
tags: []
status: built
context: Independent
role: Solo — product design, build and operations (all 1,425 commits)
period: Oct 2026 – Nov 2026
order: 2.5
featured: false
stack: [PydanticAI, LangGraph, FastMCP, FastAPI, PostgreSQL + pgvector, Procrastinate, Next.js, Refine, vLLM (Qwen3.5-9B), bge-m3, Playwright]
metrics:
  - value: "107"
    label: AI agents in 9 hubs
    note: each with its own tools, data scopes, approval gate and highest autonomy level
  - value: "58"
    label: read-only tools on the platform's own MCP server
    note: 43 agents research through them before they write; outside MCP clients can use them with a personal token
  - value: "40"
    label: screens, on 177 database tables
    note: catalogue, signals and tenders through to deals, autopilot and control
problem: Selling specialised AI services means spotting the right moment, such as a tender, a funding round or a new hire, at the right company, understanding what that company needs and reaching the right person with something specific. Done by hand that takes hours per account. Generic AI tools are faster, but they write generic emails and make claims nobody approved.
constraints:
  - No outside AI service by default. The agents run on a local model on the company's own server
  - Every email, reply, brief, price, proposal and contract is approved by a person before it leaves
  - No mock data. Anything that lacks a model or credential says "not configured" instead of inventing output
  - Email stays blocked until the legal settings (representative, address, privacy page) are complete
built:
  - I designed and built the whole platform on my own. It has 9 hubs (catalogue, company data, creators and media, signal radar, tenders, outreach, deals and partners, autopilot and insights, and control), 40 screens and 177 database tables.
  - I built 107 AI agents on PydanticAI with typed output and versioned prompts. They go through a cost-capped model router that uses a local Qwen3.5-9B on vLLM by default, with Claude or Mistral only if switched on and under a monthly spend limit.
  - I built the platform's own MCP server with FastMCP. Its 58 read-only tools are what 43 agents use to research before they write anything.
  - I built approval gates in LangGraph with a Postgres checkpointer. Routine items are approved automatically only up to the autonomy level an admin sets, and a sample still goes to a person.
  - I made client documents evidence-bound. Every sentence in a brief or proposal must rest on the client's own request, an approved claim or the product's own documents. Code removes anything else, checks the brief for gaps and sends it back to the writer once with the gaps named.
  - I built self-repair. Every five minutes an ops job restarts frozen services and silent workers, checks the model server and renews the public link, then tells the admins what it fixed.
  - It runs entirely self-hosted, with booking, e-signatures, attachment virus scanning, email-authentication reports, push alerts and analytics, and it translates emails locally with OPUS-MT models.
flow:
  caption: How one opportunity moves from a public signal to a deal.
  steps:
    - step: Catalogue
      detail: each product with its sales kit and client-ready documents
    - step: Signals
      detail: tenders, funding calls, job adverts and news matched to products
    - step: Account research
      detail: agents build a dossier from the platform's MCP tools
    - step: Draft
      detail: one lead offer per account, a pitch, a client brief
    - step: Approve
      detail: a person approves, edits, asks for a rewrite or rejects
    - step: Outreach & replies
      detail: sent in the recipient's working hours; replies drafted for approval
    - step: Deal
      detail: demo, proposal and contract; lessons go back into the sales kit
decisions:
  - title: Agents prepare, people send
    body: Anything that reaches an outside person waits for a person, and one switch pauses all sending at once. Autonomy grows only where an admin raises it, item type by item type.
  - title: A sentence needs a source
    body: A brief can only say what the client asked for, what has been approved as a claim, or what the product's own documents state. That keeps invented promises out of first emails and proposals.
  - title: Local model first, with a spending cap
    body: Client and company data stays on the company's own server. Outside models are optional, routed through the same gateway and capped by a monthly budget.
  - title: Say "not configured" instead of faking it
    body: When a model, credential or data source is missing, the screen and the agent log say so. A sales team can trust that every result on screen came from something real.
boundary: Agents prepare and people decide. Every email to an outside person, every price, proposal, contract and discount needs a person's approval, and contact details are only revealed with approval.
next: "Next: client-ready documents for the remaining products, so the agents can research and pitch them as fully as the rest."
story:
  who: The sales team of a small AI services company.
  situation: They sell specialised AI products and need to find companies that need them right now, then reach the right person with something relevant.
  problem: Spotting the right moment and researching each company by hand takes hours, and generic AI tools write generic emails full of claims nobody approved.
  how:
  - The platform watches public tenders, funding calls, job adverts and news, and matches them to the company's products.
  - Agents research each company and find real contacts.
  - They draft a specific first email and a short client brief, where every sentence comes from the client's own request, an approved claim or the product's documents.
  - A salesperson reviews the drafts in a short daily routine and approves, edits or rejects them.
  - 'Replies, meetings, proposals and contracts follow the same rule: agents prepare, a person decides.'
  example: For example, a public tender for AI-based cyber defence appears. The platform matches it to the security product, researches the buyer, drafts a brief built from that product's own documents and puts it in the morning's approval list.
  result: A salesperson's day comes down to 30 to 45 minutes of reviewing and deciding, while the research and drafting happen in the background on the company's own server.
---
