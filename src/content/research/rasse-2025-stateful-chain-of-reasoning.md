---
title: "Stateful Chain-of-Reasoning: Agentic LLMs Pipeline for State Transition Analysis and Redundancy Pruning in Surgical Robotics"
kind: Paper
venue: RASSE 2025
year: "2025"
summary: Peer-reviewed paper on the method behind the medical-device root-cause system — LLM agents that analyse state transitions in surgical-robot logs and prune redundant context as findings pass along a stateful chain.
points:
  - Agents pass accumulated, pruned state forward instead of re-reading raw logs
  - State-transition analysis to localise faults in long device logs
  - Applied in production to cut diagnosis from 3–4 days to about 10 minutes
stack: [LangGraph, Qwen 3, Hybrid retrieval, Bayesian reasoning]
related: medical-device-log-rca
order: 1
---
