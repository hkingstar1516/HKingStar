---
title: Real-time user-persona prediction & dynamic QoS
summary: A 3-layer LSTM classifies each user as Learning, Productivity or Entertainment from 15+ live signals and re-prioritises bandwidth across 120+ business apps — replacing static, hand-set network rules.
category: ML Systems
tags: []
status: built
context: Capgemini
client: Enterprise networking client
role: Model, QoS layer and MLOps
period: Capgemini Engineering
order: 8
featured: false
stack: [PyTorch, LSTM, Streaming features, DSCP, Dynamic queue management, MLflow, Python]
metrics:
  - value: "120+"
    label: business apps prioritised
    note: DSCP + dynamic queues
  - value: "15+"
    label: live signals per user
    note: active app · throughput · foreground use · time of day
  - value: "50+"
    label: client scenarios validated
problem: On shared business networks, fixed bandwidth rules let entertainment and background traffic slow down work-critical apps, and network teams tune those rules by hand.
constraints:
  - Decisions in real time, on live traffic
  - No manual rule maintenance
  - Models must stay accurate as the app mix changes
built:
  - A 3-layer LSTM that classifies each user as Learning, Productivity or Entertainment from 15+ live signals.
  - Streaming feature computation, with features ready within milliseconds.
  - A QoS layer that maps each persona to a bandwidth allocation using DSCP prioritisation and dynamic queue management.
  - MLflow-based MLOps for model versioning and automated retraining on drift.
flow:
  caption: From live signals to a bandwidth decision, with drift-driven retraining.
  steps:
    - step: Signals
      detail: 15+ live per-user signals
    - step: Features
      detail: Streaming windows, ready in milliseconds
    - step: Classify
      detail: LSTM persona — Learning, Productivity, Entertainment
    - step: Allocate
      detail: DSCP marks and dynamic queues
    - step: Monitor
      detail: Drift triggers retraining via MLflow
decisions:
  - title: A sequence model, not per-packet rules
    body: A persona is a pattern over time — which apps are in the foreground and how traffic flows — so a recurrent model over short windows fits better than static thresholds.
  - title: Retrain on drift
    body: The app mix on a network changes constantly. Versioned models and drift-triggered retraining keep predictions accurate without manual tuning.
boundary: Critical apps keep priority without manual network tuning; validated against 50+ client-defined scenarios before rollout.
---
