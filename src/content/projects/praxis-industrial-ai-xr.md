---
title: "Practical Reality & AI for eXtended Inspection & Servicing"
codename: "PRAXIS"
summary: AI and XR for maintenance, repair and overhaul (MRO). It trains technicians, guides live work in AR and verifies it with on-device vision, on Unity 6. I designed the architecture, with step-by-step AR work instructions on tablets teams already own, remote expert assist, AI visual inspection and a RAG technician copilot.
category: Simulation & XR
tags: [Agentic AI]
status: design
context: Independent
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
  - Tablet first, with near-zero hardware cost and headsets optional
  - On-prem option for sensitive plants
  - AI never clears a safety step on its own
  - Audit trails that support ISO 9001 / AS9100
built:
  - I designed one Unity 6 runtime that renders every reality mode (tablet AR, passthrough MR, VR, desktop and web) from one build. It hosts a signed procedure state machine.
  - CAD, mesh and point-cloud import with automatic part trees and disassembly, AI drafting of procedures from manuals, and photo-to-twin capture with Gaussian splats.
  - Vision inspection with RT-DETR / D-FINE detectors, SAM 2 masks and OCR. It runs on-device via Unity Sentis or on an edge GPU, acting as a second reader against manual limits.
  - A technician copilot that runs an on-prem LLM with RAG over manuals and procedures, with LangGraph agents traced in Langfuse.
  - Connected tools such as Bluetooth digital torque wrenches capture measured values, never typed, and check each one against the step’s tolerance.
layers:
  caption: Six layers. Every asset and sector is a content pack on the same core.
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
next: "Architecture and specification are complete. The first build phase is authoring and tablet AR work instructions."
story:
  who: MRO directors and heads of maintenance training in aviation, energy, rail and heavy industry.
  situation: Experienced workers are retiring, new hires take a long time to get up to speed, and paper instructions lead to mistakes and rework.
  problem: Several enterprise AR headsets were discontinued, which left many teams without a supported way to give step-by-step visual guidance.
  how:
  - One app runs on the tablets workers already have, and also in VR or on a desktop.
  - Procedures come from CAD models and manuals, with AI drafting the steps.
  - AR shows each step on the real machine, and a remote expert can join.
  - AI vision checks the work for defects as a second pair of eyes.
  - A technician copilot answers questions from the manuals.
  example: For example, a new technician replacing a pump follows the AR steps on a tablet. The camera checks each part, and if they are unsure they ask the copilot or call a remote expert.
  result: 'This is a design: one workflow from classroom training to the live job, with a defect-detection target of mAP@0.5 of 0.85 or better.'
---
