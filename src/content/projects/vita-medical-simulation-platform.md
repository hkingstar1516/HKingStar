---
title: Medical simulation & healthcare-AI training platform
codename: VITA
summary: Architecture for one Unreal Engine 5 platform where medical and nursing students practise on AI virtual patients, run OSCE scenarios, train procedures in VR and learn from imaging AI — designed as education software, not a clinical device.
category: Simulation & XR
tags: [Bio & Health, Agentic AI]
status: design
context: Independent
role: Platform architect
order: 10
featured: false
stack: [Unreal Engine 5, Pulse Physiology Engine, OpenXR / WebXR, Pixel Streaming, LangGraph, Langfuse, vLLM, FHIR / DICOM, OpenUSD]
metrics:
  - value: "6"
    label: architecture layers
    note: experience → data, interop & trust
  - value: "28"
    label: components specified build-ready
  - value: "750+"
    label: physiology parameters per virtual patient
    note: Pulse engine · 6 organ systems
problem: Medical and nursing colleges must run skills labs, but high-fidelity manikins are expensive and VR tools each cover one slice — patients, or surgery, or imaging. Diagnostic AI on real patients is a regulated medical device, so most tools either overreach or stay narrow.
constraints:
  - Training only — imaging and pathology AI labelled “for education, not diagnosis”
  - AI stays outside the safety-critical simulation loop
  - Deterministic, replayable sessions so assessment is fair
  - Cloud or on-prem delivery
built:
  - A deterministic fixed-step core that advances Pulse physiology (750+ parameters across six organ systems) and records inputs for bit-exact replay.
  - An Unreal Engine 5 image generator with OpenXR, WebXR and Pixel Streaming, so the same scenario runs in VR, AR or a browser.
  - An AI spine — on-prem LLM hub with clinical RAG, LangGraph agents and copilots traced in Langfuse, perception models for imaging and pathology, and adaptive scoring — always outside the safety-critical loop.
  - AI virtual patients for OSCE and clinical-reasoning practice; surgical and procedural VR modules with scoring and feedback.
  - Competency tracking across cohorts, with FHIR, DICOM and OMOP interoperability and a provenance and licence gate.
layers:
  caption: Six layers — every module is content on the same core and AI spine.
  bands:
    - name: Experience
      note: Where learners and instructors work
      items: [VR / AR / MR clients, WebXR browser, Instructor console]
    - name: Applications
      note: What the platform is used for
      items: [Train, Assess & OSCE, Discover, Validate]
    - name: Domains
      note: Replaceable clinical content
      items: [Clinical skills, Surgical & haptic, Imaging & pathology, Patient twin]
    - name: AI spine
      note: Sovereign, traced, outside the safety loop
      items: [LLM hub + RAG, Agent fabric, Perception models, Adaptive scoring, Guardrails]
    - name: Core & physiology
      note: Deterministic, replayable simulation
      items: [UE5 image generator, Pulse physiology, Scenario engine, Deterministic host]
    - name: Data, interop & trust
      note: Standards and provenance
      items: [FHIR / DICOM / OMOP, Identity & consent, Provenance & licence gate]
decisions:
  - title: AI lives outside the physiology loop
    body: Simulation must be deterministic and replayable for fair assessment. LLM calls are slow and non-deterministic, so they advise, narrate and score from outside the loop.
  - title: Training software, not a medical device
    body: Drawing the line explicitly keeps the platform fast to deploy and honest about what it does; a regulated clinical product would be a separate decision.
  - title: One core for every module
    body: Virtual patients, surgery and imaging share physiology, assets and scoring, so each new module is content on the same engine rather than a new product.
boundary: Education software only. Imaging and pathology AI are labelled for teaching and are never used for real-patient diagnosis.
next: "Status: architecture and specification complete. The first build phase is the immersive clinical-simulation foundation — virtual patients, OSCE and core VR."
---
