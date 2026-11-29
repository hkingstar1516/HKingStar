---
title: "Agentic AI-Based Automated Vehicle Climate Control"
codename: "A-MEM"
summary: The driver says “I’m feeling cold”. Four cooperating LLM agents set blower, vents and windows together, backed by a persistent agentic memory that learns each driver’s comfort over time.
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
    note: on-device model, with cloud fallback
problem: Drivers keep adjusting temperature, fan speed, vents and windows by hand while driving. That is distracting. Standard auto-climate ignores each person’s health and habits.
constraints:
  - Runs on a Qualcomm Snapdragon SA8255P automotive platform
  - Safety limits must hold whatever the model says
built:
  - Four LLM agents (Memory, Blower, Ventilation and Window) coordinate to choose one cabin action for the driver and the conditions.
  - A-MEM is the reasoning backbone. Each interaction is stored as a structured note, linked to related notes and updated over time (Zettelkasten-style). Agents recall connected context, such as health profile, comfort preferences, and weather and time patterns, instead of isolated records.
  - Retrieval-grounded prompting to suppress hallucinated actions.
  - A post-action verification hook checks every agent’s output against safety limits, such as 18–32 °C. Failed actions go back to the agent, with reasons.
  - Python orchestrates a Rust (Tokio) embedded layer. Memory runs on Qdrant and ChromaDB, and a router chooses between local and cloud LLMs.
flow:
  caption: From one spoken sentence to a verified cabin change.
  steps:
    - step: Speak
      detail: “I’m feeling cold”
    - step: Recall
      detail: A-MEM returns the linked profile, preferences, weather and time
    - step: Decide
      detail: Four agents agree on one cabin action
    - step: Verify
      detail: A deterministic hook enforces the safety limits
    - step: Act & learn
      detail: The Rust layer applies it. The outcome is written back to memory.
boundary: Agents propose. Deterministic limits decide what reaches the vehicle.
---
