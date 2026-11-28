---
title: Agentic in-vehicle climate control
codename: A-MEM
summary: The driver just says “I’m feeling cold”. Four cooperating LLM agents set blower, vents and windows together, using a persistent agentic memory that learns each driver’s comfort over time.
category: Agentic AI
tags: [ML Systems]
status: built
context: Capgemini
client: Automotive client
role: Multi-agent and memory design; led the Rust implementation
period: Capgemini Engineering
order: 5
featured: false
stack: [Python, Rust, Tokio, LangGraph, Qdrant, ChromaDB, Ollama, LangSmith, NeMo Guardrails, Qualcomm SA8255P]
metrics:
  - value: "4"
    label: cooperating LLM agents
    note: Memory · Blower · Ventilation · Window
  - value: "18–32 °C"
    label: safe cabin range, always enforced
    note: post-action verification hook
  - value: "Local + cloud"
    label: LLM routing
    note: on-device model with cloud fallback
problem: Drivers keep adjusting temperature, fan speed, vents and windows by hand while driving, which is distracting — and standard auto-climate ignores each person’s health and habits.
constraints:
  - Runs on a Qualcomm Snapdragon SA8255P automotive platform
  - Safety limits must hold no matter what a model says
  - Must keep working with a local model when the car is offline
built:
  - Four LLM agents — Memory, Blower, Ventilation and Window — that coordinate to choose one cabin action for the driver and the conditions.
  - A-MEM as the reasoning backbone — each interaction is stored as a structured note, linked to related notes and updated over time (Zettelkasten-style), so agents recall connected context such as health profile, comfort preferences and weather and time patterns instead of isolated records.
  - Retrieval-grounded prompting to suppress hallucinated actions.
  - A post-action verification hook that checks every agent’s output against safety limits (for example 18–32 °C) and sends failed actions back to the agent with reasons.
  - Python orchestration over a Rust (Tokio) embedded layer, with Qdrant and ChromaDB memory and a local / cloud LLM router.
flow:
  caption: From a spoken sentence to a verified cabin change.
  steps:
    - step: Speak
      detail: “I’m feeling cold”
    - step: Recall
      detail: A-MEM returns linked profile, preferences, weather and time
    - step: Decide
      detail: Four agents agree on one cabin action
    - step: Verify
      detail: Deterministic hook enforces safety limits
    - step: Act & learn
      detail: Rust layer applies it; the outcome is written back to memory
decisions:
  - title: Linked memory, not a preference table
    body: Comfort depends on context — time, weather, health. Linked notes let agents recall what worked last time in similar conditions, and memories evolve instead of being overwritten.
  - title: A deterministic last line of defence
    body: An LLM is never the final check on a cabin setting. The verification hook is plain code and rejects out-of-range actions before they reach the vehicle.
  - title: Rust at the edge, Python for orchestration
    body: Rust gives predictable latency and memory safety on the automotive SoC; Python keeps agent orchestration fast to iterate.
boundary: Agents propose; deterministic limits decide what reaches the vehicle.
---
