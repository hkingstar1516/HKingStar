---
title: "AI-Based User Persona Prediction & Dynamic QoS Management"
summary: A 3-layer LSTM classifies each user as Learning, Productivity or Entertainment from 15+ live signals. It re-prioritises bandwidth across 120+ business apps, in place of static, hand-set network rules.
category: ML Systems
tags: []
status: built
context: Capgemini
client: Networking client
role: Model, QoS layer and MLOps
period: Capgemini Engineering
order: 8
featured: false
stack: [PyTorch, LSTM, Streaming features, DSCP, Dynamic queue management, MLflow, Python]
metrics:
  - value: "120+"
    label: business apps prioritised
    note: DSCP and dynamic queues
  - value: "15+"
    label: live signals per user
    note: active app · throughput · foreground use · time of day
  - value: "50+"
    label: client scenarios validated
problem: On shared business networks, fixed bandwidth rules let entertainment and background traffic slow down work-critical apps. Network teams tune those rules by hand.
constraints:
  - Decisions in real time, on live traffic
  - No manual rule maintenance
  - Models must stay accurate as the app mix changes
built:
  - I built a 3-layer LSTM that classifies each user as Learning, Productivity or Entertainment from 15+ live signals.
  - Streaming feature computation, with features ready within milliseconds.
  - A QoS layer that maps each persona to a bandwidth allocation using DSCP prioritisation and dynamic queue management.
  - MLflow-based MLOps for model versioning and automated retraining on drift.
flow:
  caption: From live signals to a bandwidth decision, with retraining that drift triggers.
  steps:
    - step: Signals
      detail: 15+ live signals per user
    - step: Features
      detail: Streaming windows, ready in milliseconds
    - step: Classify
      detail: The LSTM assigns Learning, Productivity or Entertainment
    - step: Allocate
      detail: DSCP marks and dynamic queues allocate bandwidth
    - step: Monitor
      detail: Drift triggers retraining through MLflow
story:
  who: Network teams running shared business networks.
  situation: Work apps, learning tools and entertainment all share the same bandwidth.
  problem: Fixed rules let entertainment and background traffic slow down work-critical apps, and network teams have to tune those rules by hand.
  how:
  - A model watches more than 15 live signals per user and decides whether they are learning, working or being entertained.
  - The network then gives priority to the apps that matter for that mode.
  - The model is retrained automatically when behaviour drifts.
  example: For example, during a video meeting the call and the work apps get priority over a video stream playing in the background on the same network.
  result: More than 120 business apps are prioritised automatically, validated across more than 50 client scenarios.
---
