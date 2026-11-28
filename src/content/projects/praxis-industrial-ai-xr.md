---
title: Industrial AI + XR platform for inspection, maintenance & repair
codename: PRAXIS
summary: Architecture for a Unity 6 platform that trains frontline technicians and guides live jobs — step-by-step AR work instructions on tablets they already own, remote expert assist, AI visual inspection and a RAG technician copilot.
category: Simulation & XR
tags: [Agentic AI]
status: design
context: Independent
role: Platform architect
order: 11
featured: false
stack: [Unity 6, Unity Sentis, RT-DETR / D-FINE, SAM 2, LangGraph, Langfuse, OPC UA / MQTT, Gaussian splats]
metrics:
  - value: "1 build"
    label: for every reality mode
    note: tablet AR · MR · VR · desktop · web
  - value: "mAP@0.5 ≥ 0.85"
    label: defect-detection design target
    note: 14 visible-defect classes
  - value: "Train → Assist → Verify"
    label: one workflow from classroom to live job
problem: Skilled-worker retirements and slow new-hire ramp-up leave plants short-handed, paper SOPs cause errors and rework, and recent exits of enterprise AR headsets left many teams without a supported path.
constraints:
  - Tablet-first — near-zero hardware cost, headsets optional
  - On-prem option for sensitive plants
  - AI never clears a safety step on its own
  - Audit trails that support ISO 9001 / AS9100
built:
  - One Unity 6 runtime that renders every reality mode — tablet AR, passthrough MR, VR, desktop and web — from one build, hosting a signed procedure state machine.
  - CAD, mesh and point-cloud import with automatic part trees and disassembly, AI drafting of procedures from manuals, and photo-to-twin capture with Gaussian splats.
  - Vision inspection — RT-DETR / D-FINE detectors, SAM 2 masks and OCR — on-device via Unity Sentis or on an edge GPU, acting as a second reader against manual limits.
  - A technician copilot — on-prem LLM with RAG over manuals and procedures, LangGraph agents traced in Langfuse.
  - Connected tools — Bluetooth digital torque wrenches — so measured values are captured, never typed, and checked against each step’s tolerance.
layers:
  caption: Six layers — every asset and sector is a content pack on the same core.
  bands:
    - name: Experience
      note: Device-flexible, tablet first
      items: [Tablet / phone AR, Passthrough MR, VR, Desktop & web]
    - name: Applications
      note: Learn it, practise it, perform it, prove it
      items: [Learn, Practise, Perform, Assess & certify, Remote expert]
    - name: Domains
      note: Asset and sector packs
      items: [Asset packs, Fault engine, Inspection, Advanced repair]
    - name: AI agent fabric
      note: On-prem, traced, behind a human-approval gate
      items: [Import & vision, Technician copilot, Adaptive skill, Guardrails & approval]
    - name: Core & content
      note: One Unity 6 runtime
      items: [Unity 6 runtime, Part-tree import, Authoring studio, Photo-to-twin & IoT]
    - name: Data & trust
      note: Digital thread and sovereignty
      items: [Knowledge graph, Digital thread, Identity, Sovereign deployment]
decisions:
  - title: Tablet-first, headset-optional
    body: Plants already own tablets. Leading with them makes a pilot almost zero capex and avoids lock-in to any one headset vendor.
  - title: Human approval for AI-drafted procedures
    body: A wrong step on real equipment is a safety incident. AI drafts procedures from manuals; a qualified person approves them before use.
  - title: Inspection AI as a second reader
    body: The model finds and sizes defects; a person clears the part. It supports inspection rather than replacing metrology.
boundary: AI-generated procedures always need qualified human approval before use on real equipment, and AI inspection never clears an item on its own.
next: "Status: architecture and specification complete. The first build phase is authoring plus tablet AR work instructions."
---
